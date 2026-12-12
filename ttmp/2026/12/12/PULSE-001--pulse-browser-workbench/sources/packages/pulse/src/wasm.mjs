// Small independent reference emitter, used for offline differential tests.
// The intended CTK path is in ctk.mjs, not this file.
import { PROFILE, OPS, MID_OP } from './model.mjs';
import { requireVerified } from './verify.mjs';
import { markCompiled } from './compiled.mjs';
const vt = t => t === 'f32' ? 0x7d : 0x7f;
const U = n => { const a = []; do {
    const b = n % 128;
    n = Math.floor(n / 128);
    a.push(b + (n ? 128 : 0));
} while (n); return a; };
const S = n => { n |= 0; const a = []; for (;;) {
    const b = n & 127;
    n >>= 7;
    const done = (n === 0 && !(b & 64)) || (n === -1 && !!(b & 64));
    a.push(b + (done ? 0 : 128));
    if (done)
        return a;
} };
const vec = a => [...U(a.length), ...a.flat()];
const section = (n, a) => [n, ...U(a.length), ...a];
const str = s => { const a = [...new TextEncoder().encode(s)]; return [...U(a.length), ...a]; };
const float = x => { const a = new Uint8Array(4); new DataView(a.buffer).setFloat32(0, x, true); return [...a]; };
const opc = Object.freeze({ 'i32.add': 0x6a, 'i32.sub': 0x6b, 'i32.mul': 0x6c, 'i32.and': 0x71, 'i32.or': 0x72, 'i32.xor': 0x73, 'i32.shl': 0x74, 'i32.shr_u': 0x76, 'i32.lt_u': 0x49, 'i32.eq': 0x46, 'f32.add': 0x92, 'f32.sub': 0x93, 'f32.mul': 0x94, 'f32.div': 0x95, 'f32.lt': 0x5d, 'f32.eq': 0x5b });
export function emitPortable(v) {
    requireVerified(v);
    const fs = v.program.functions, fi = new Map(fs.map((f, i) => [f.name, i])), rs = new Map(v.regions.map(r => [r.name, r]));
    const types = vec(fs.map(f => [0x60, ...vec(f.params.map(p => [vt(p.type)])), ...vec(f.result === 'unit' ? [] : [[vt(f.result)]])]));
    const funcs = vec(fs.map((_, i) => U(i)));
    const memory = vec([[1, ...U(1), ...U(1)]]);
    const exports = vec([[...str('process'), 0, ...U(fi.get('process'))], [...str('memory'), 2, 0]]);
    const codes = vec(fs.map(f => {
        const blocks = new Map(f.blocks.map(b => [b.name, b])), order = v.orders[f.name], locals = new Map(), localTypes = [];
        f.params.forEach((p, i) => locals.set(p.id, i));
        function local(id, type) { locals.set(id, f.params.length + localTypes.length); localTypes.push(type); }
        const typesOf = new Map(f.params.map(p => [p.id, p.type]));
        for (const b of f.blocks) {
            for (const p of b.params) {
                local(p.id, p.type);
                typesOf.set(p.id, p.type);
            }
            for (const x of b.ops) {
                if (!x.id)
                    continue;
                let t;
                if (Object.hasOwn(OPS, x.op))
                    t = OPS[x.op][2];
                else if (x.op === 'const')
                    t = x.type;
                else if (x.op === 'read')
                    t = rs.get(x.region).type;
                else if (x.op === 'call' || x.op === 'repeat')
                    t = fs[fi.get(x.fn)].result;
                local(x.id, t);
                typesOf.set(x.id, t);
            }
        }
        const idx = f.params.length + localTypes.length;
        localTypes.push('u32');
        const bytes = [];
        const add = (...a) => bytes.push(...a);
        const get = id => add(0x20, ...U(locals.get(id)));
        const set = id => add(0x21, ...U(locals.get(id)));
        const iconst = n => add(0x41, ...S(n));
        const addr = (r, id) => { iconst(r.base); get(id); iconst(4); add(0x6c, 0x6a); };
        function op(x) {
            if (Object.hasOwn(OPS, x.op)) {
                x.args.forEach(get);
                add(opc[MID_OP[x.op]]);
                set(x.id);
            }
            else if (x.op === 'const') {
                if (x.type === 'f32')
                    add(0x43, ...float(x.value));
                else
                    iconst(x.value);
                set(x.id);
            }
            else if (x.op === 'read' || x.op === 'write') {
                const r = rs.get(x.region);
                addr(r, x.index);
                if (x.op === 'read') {
                    add(r.type === 'f32' ? 0x2a : 0x28, 2, 0);
                    set(x.id);
                }
                else {
                    get(x.value);
                    add(r.type === 'f32' ? 0x38 : 0x36, 2, 0);
                }
            }
            else if (x.op === 'call') {
                x.args.forEach(get);
                add(0x10, ...U(fi.get(x.fn)));
                set(x.id);
            }
            else if (x.op === 'repeat') {
                iconst(0);
                add(0x21, ...U(idx));
                get(x.init);
                set(x.id);
                add(0x03, 0x40); // loop; positive count guaranteed by decoder
                add(0x20, ...U(idx));
                get(x.id);
                x.captures.forEach(get);
                add(0x10, ...U(fi.get(x.fn)));
                set(x.id);
                add(0x20, ...U(idx));
                iconst(1);
                add(0x6a, 0x22, ...U(idx));
                iconst(x.count);
                add(0x49, 0x0d, 0, 0x0b);
            }
        }
        function jump(e, at, extra = 0) { const target = blocks.get(e.to); e.args.forEach((id, i) => { get(id); set(target.params[i].id); }); const depth = order.indexOf(e.to) - at - 1 + extra; if (depth < 0)
            throw Error('internal non-forward branch'); add(0x0c, ...U(depth)); }
        for (let i = 1; i < order.length; i++)
            add(0x02, 0x40); // nested forward labels
        for (let i = 0; i < order.length; i++) {
            const b = blocks.get(order[i]);
            if (i > 0)
                add(0x0b);
            b.ops.forEach(op);
            const t = b.term;
            if (t.op === 'ret') {
                t.args.forEach(get);
                add(0x0f);
            }
            else if (t.op === 'jump')
                jump(t.edge, i);
            else {
                get(t.cond);
                add(0x04, 0x40);
                jump(t.yes, i, 1);
                add(0x05);
                jump(t.no, i, 1);
                add(0x0b);
            }
        }
        add(0x0b);
        const code = [...vec(localTypes.map(t => [1, vt(t)])), ...bytes];
        return [...U(code.length), ...code];
    }));
    return Uint8Array.from([0, 97, 115, 109, 1, 0, 0, 0, ...section(1, types), ...section(3, funcs), ...section(5, memory), ...section(7, exports), ...section(10, codes)]);
}
export function compilePortable(v) { return markCompiled(v, new WebAssembly.Module(emitPortable(v))); }
