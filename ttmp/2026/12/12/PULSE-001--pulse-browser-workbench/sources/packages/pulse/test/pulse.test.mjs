import test from 'node:test';
import assert from 'node:assert/strict';
import { verify, interpret, instantiate, compilePortable, emitPortable, PROFILE } from '../src/index.mjs';
import { movingAverage, batchAverage, wire, p, c, op, read, write, repeat, ret, block, fn, state, moduleOf } from '../examples/programs.mjs';
const checked = p => verify(wire(p));
const modify = f => { const x = movingAverage(); f(x, x.functions[0].blocks[0], x.functions[1].blocks[0]); return x; };
const rejects = (x, pattern) => assert.throws(() => checked(x), pattern);
const instances = v => [interpret(v), instantiate(v, compilePortable(v))];
const same = (a, b) => assert.deepEqual(a, b);
const signal = (n, k = 0) => Float32Array.from({ length: n }, (_, i) => Math.fround(Math.sin((i + k) * .037) * .7 + Math.cos((i + k) * .28) * .3));
test('moving average verifies its real work, state and all access ranges', () => {
    const v = checked(movingAverage());
    assert.equal(v.stateBytes, 1032);
    assert.equal(v.work, 2060);
    assert.equal(v.accesses.find(a => a.region === 'history').hi, 255);
    assert.equal(v.accesses.find(a => a.region === 'input').hi, 127);
    assert.equal(WebAssembly.validate(emitPortable(v)), true);
    assert.equal(Object.isFrozen(v.program.functions[0].blocks[0].ops), true);
});
test('reference interpreter and actual Wasm agree across 64 blocks; independent numeric oracle', () => {
    const v = checked(movingAverage()), [a, b] = instances(v), hist = new Float32Array(256);
    let cursor = 0, sum = 0;
    for (let k = 0; k < 64; k++) {
        const x = signal(128, k * 128), expected = new Float32Array(128);
        for (let i = 0; i < x.length; i++) {
            sum = Math.fround(sum + Math.fround(x[i] - hist[cursor]));
            hist[cursor] = x[i];
            cursor = (cursor + 1) & 255;
            expected[i] = Math.fround(sum / 256);
        }
        same(a.process(x), expected);
        same(b.process(x), expected);
        same(a.snapshot(), b.snapshot());
    }
});
test('batch average holds a result across four callback blocks; branches and joins', () => {
    const v = checked(batchAverage()), [a, b] = instances(v);
    for (let k = 1; k <= 8; k++) {
        const x = new Float32Array(128).fill(k), y = a.process(x), z = b.process(x);
        same(y, z);
        same(a.snapshot(), b.snapshot());
        if (k === 4) {
            assert.equal(z[126], 0);
            assert.equal(z[127], 2.5);
        }
        if (k === 5)
            assert.equal(z[0], 2.5);
        if (k === 8) {
            assert.equal(z[126], 2.5);
            assert.equal(z[127], 6.5);
        }
    }
});
test('separate instances have independent history', () => { const v = checked(movingAverage()), m = compilePortable(v), a = instantiate(v, m), b = instantiate(v, m); a.process(new Float32Array(128).fill(1)); same(b.process(new Float32Array(128)), new Float32Array(128)); assert.notDeepEqual(a.snapshot(), b.snapshot()); });
test('new callback clears unwritten output', () => { const v = checked(moduleOf([], fn('process', [], 'unit', block('entry', [], [], ret())))); same(instantiate(v, compilePortable(v)).process(new Float32Array(128).fill(1)), new Float32Array(128)); });
test('wire size, shape, version, non-finite numbers and forbidden op fail closed', () => {
    assert.throws(() => verify(' '.repeat(PROFILE.maxWireBytes + 1)), /wire size/);
    assert.throws(() => verify('{'), /invalid JSON/);
    rejects({ ...movingAverage(), version: 'mid/1' }, /version/);
    rejects({ ...movingAverage(), facts: {} }, /exactly/);
    rejects(modify((_, b) => b.ops[0].nontrap = true), /exactly/);
    rejects(modify((_, b) => b.ops[0] = { op: 'memory.grow' }), /forbidden operation/);
    assert.throws(() => verify(wire(movingAverage()).replace('0.00390625', '1e999')), /finite f32/);
    rejects(modify((_, b) => b.ops[0].value = -1), /expected integer/);
});
test('authority: no input writes, output reads, unknown or reserved regions', () => {
    rejects(modify((_, b) => b.ops.push(write('input', 'zero', 'sum0'))), /authority/);
    rejects(modify((_, b) => b.ops.push(read('leak', 'output', 'zero'))), /authority/);
    rejects(modify((_, b) => b.ops.push(read('leak', 'other', 'zero'))), /authority/);
    rejects(modify(x => x.state.push(state('input', 'f32'))), /reserved region/);
});
test('reject unbounded indices, incorrect mask and static off-by-one', () => {
    rejects(modify((_, b, s) => s.ops.find(x => x.id === 'old').index = 'cursor'), /bounds/);
    rejects(modify((_, b, s) => s.ops.find(x => x.id === 'mask').value = 511), /bounds/);
    rejects(modify((_, b) => b.ops.find(x => x.op === 'repeat').count = 129), /bounds/);
    rejects(modify((_, b) => b.ops[0].value = 1), /bounds/);
});
test('unsigned overflow is conservative; exact u32 wrapping is defined', () => {
    const program = idxOps => moduleOf([state('j', 'u32')], fn('process', [], 'unit', block('entry', [], [c('z', 'u32', 0), c('max', 'u32', 0xffffffff), c('one', 'u32', 1), ...idxOps, read('sample', 'input', 'idx'), write('output', 'z', 'sample')], ret())));
    const exact = checked(program([op('uadd', 'idx', 'max', 'one')]));
    same(instantiate(exact, compilePortable(exact)).process(new Float32Array(128).fill(1))[0], 1);
    rejects(program([read('unknown', 'j', 'z'), op('uadd', 'idx', 'unknown', 'one')]), /bounds/);
});
test('range refinement through a typed forward branch and block parameter', () => {
    const x = moduleOf([state('j', 'u32')], fn('process', [], 'unit', block('entry', [], [c('zero', 'u32', 0), read('i', 'j', 'zero'), c('limit', 'u32', 128), op('ult', 'ok', 'i', 'limit')], { op: 'br', cond: 'ok', yes: { to: 'inside', args: ['i'] }, no: { to: 'done', args: [] } }), block('inside', [p('j', 'u32')], [read('x', 'input', 'j'), write('output', 'j', 'x')], { op: 'jump', edge: { to: 'done', args: [] } }), block('done', [], [], ret())));
    const v = checked(x);
    assert.equal(v.accesses.find(a => a.region === 'input').hi, 127);
    same(instantiate(v, compilePortable(v)).process(new Float32Array(128).fill(1))[0], 1);
});
test('reject duplicate, undefined and cross-block non-local SSA values', () => {
    rejects(modify((_, b) => b.ops.push(c('zero', 'u32', 0))), /duplicate definition/);
    rejects(modify((_, b) => b.ops.push(op('uadd', 'bad', 'missing', 'zero'))), /undefined/);
    const x = batchAverage();
    x.functions[1].blocks[3].ops[0].index = 'z';
    rejects(x, /non-local/);
});
test('type errors and mismatched block signatures', () => {
    rejects(modify((_, b) => b.ops[0].type = 'f32'), /expected u32/);
    rejects(modify((_, b) => b.ops.find(x => x.op === 'repeat').init = 'cursor0'), /signature/);
    const x = batchAverage();
    x.functions[1].blocks[0].term.yes.args.pop();
    rejects(x, /edge arity/);
});
test('acyclic CFG and call graph are enforced, including unreachable code', () => {
    rejects(modify((_, b) => b.term = { op: 'jump', edge: { to: 'entry', args: [] } }), /cycle/);
    rejects(modify((x, b) => x.functions[0].blocks.push(block('dead', [], [], ret()))), /unreachable/);
    rejects(modify((_, b, s) => s.ops.push({ op: 'call', id: 'recurse', fn: 'step', args: ['i', 'sum', 'cursor'] })), /cycle/);
    rejects(modify(x => x.functions.push(fn('dead', [], 'unit', block('entry', [], [], ret())))), /unreachable/);
});
test('repeat accumulator is not assumed equal to initial value', () => {
    const x = moduleOf([], fn('process', [], 'unit', block('entry', [], [c('z', 'u32', 0), repeat('r', 2, 'z', 'step')], ret())), fn('step', [p('i', 'u32'), p('acc', 'u32')], 'u32', block('entry', [], [read('x', 'input', 'acc'), c('bad', 'u32', 128)], ret('bad'))));
    rejects(x, /bounds/);
});
test('nested repeat cost is multiplied, not just added; memory and count budgets', () => {
    const x = moduleOf([], fn('process', [], 'unit', block('entry', [], [c('z', 'u32', 0), repeat('r', 1024, 'z', 'outer')], ret())), fn('outer', [p('i', 'u32'), p('a', 'u32')], 'u32', block('entry', [], [repeat('r', 1024, 'a', 'inner')], ret('r'))), fn('inner', [p('i', 'u32'), p('a', 'u32')], 'u32', block('entry', [], [], ret('a'))));
    rejects(x, /worst-path/);
    rejects(modify(x => x.state.push(state('large', 'u32', 1024))), /state size/);
    rejects(modify((_, b) => b.ops.find(x => x.op === 'repeat').count = 1025), /expected integer/);
});
test('ordinary direct call is checked at every call site', () => {
    const x = moduleOf([], fn('process', [], 'unit', block('entry', [], [c('z', 'u32', 0), c('bad', 'u32', 128), { op: 'call', id: 'ok', fn: 'get', args: ['z'] }, { op: 'call', id: 'badResult', fn: 'get', args: ['bad'] }], ret())), fn('get', [p('i', 'u32')], 'f32', block('entry', [], [read('x', 'input', 'i')], ret('x'))));
    rejects(x, /bounds/);
    x.functions[0].blocks[0].ops.pop();
    const v = checked(x);
    assert.equal(WebAssembly.validate(emitPortable(v)), true);
});
test('no forged or mutable verified modules', () => {
    assert.throws(() => compilePortable({ program: movingAverage() }), /locally verified/);
    const v = checked(movingAverage());
    assert.throws(() => { v.program.functions[0].blocks[0].ops[0].value = 128; }, TypeError);
});
test('host cannot accidentally instantiate arbitrary or mismatched Wasm', () => {
    const v = checked(movingAverage()), other = checked(movingAverage());
    assert.throws(() => instantiate(v, new WebAssembly.Module(emitPortable(v))), /service-compiled/);
    assert.throws(() => instantiate(v, compilePortable(other)), /service-compiled/);
});
test('compiler worker protocol transfers a compiled module across a real worker boundary', async () => {
    const { Worker } = await import('node:worker_threads');
    const url = new URL('../browser/compiler.worker.mjs', import.meta.url).href;
    const script = `const {parentPort}=require('node:worker_threads');globalThis.self={postMessage:v=>parentPort.postMessage(v)};import(${JSON.stringify(url)}).then(()=>parentPort.on('message',data=>self.onmessage({data})));`;
    const w = new Worker(script, { eval: true });
    try {
        const call = (id, wire) => new Promise((resolve, reject) => { w.once('message', resolve); w.once('error', reject); w.postMessage({ type: 'install', id, wire }); });
        const bad = await call(1, '{}');
        assert.equal(bad.type, 'rejected');
        const good = await call(2, wire(movingAverage()));
        assert.equal(good.type, 'installed');
        assert.ok(good.module instanceof WebAssembly.Module);
        const { memory, process } = new WebAssembly.Instance(good.module, {}).exports;
        new Float32Array(memory.buffer, 0, 128).fill(1);
        process();
        assert.equal(new Float32Array(memory.buffer, 512, 128)[127], .5);
    }
    finally {
        await w.terminate();
    }
});
test('sampled unsigned abstract transfers contain concrete results, including wraparound', async()=>{
    const {u,transfer}=await import('../src/analysis.mjs');
    const {U32_EVAL,UMAX}=await import('../src/u32.mjs');
    let seed=0xbadcafe;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
    const range=()=>{const a=random(),b=random();return u(Math.min(a,b),Math.max(a,b));};
    const sample=a=>a.lo+(random()%(a.hi-a.lo+1));
    for(let n=0;n<1500;n++){
        const a=n%5===0?u(UMAX-3,UMAX):range(), b=n%3===0?u(n%32,n%32):n%7===0?u(0,255):range();
        for(const [op,evalConcrete] of Object.entries(U32_EVAL)){
            const r=transfer(op,a,b,op==='ult'||op==='ueq'?'bool':'u32');
            for(let i=0;i<4;i++){
                const x=evalConcrete(sample(a),sample(b));assert.ok(r.lo<=x&&x<=r.hi,`${op}: ${x} outside [${r.lo},${r.hi}]`);
            }
        }
    }
});
