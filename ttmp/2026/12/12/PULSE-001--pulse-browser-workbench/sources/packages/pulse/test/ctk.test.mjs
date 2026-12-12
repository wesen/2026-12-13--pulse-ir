// These are the actual CTK integration tests. Run inside the upstream checkout.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tk } from '@go-go-golems/compiler-toolkit';
import { verify, interpret, instantiate } from '../src/index.mjs';
import { Pulse, buildPulse, lowerToMid, compileCTK, installCTK } from '../src/ctk.mjs';
import { movingAverage, batchAverage, wire } from '../examples/programs.mjs';
for (const [name, make] of [['moving average', movingAverage], ['batch average', batchAverage]]) {
    test(`CTK lowering + Wasm: ${name}`, () => {
        const v = verify(wire(make())), source = buildPulse(v);
        assert.equal(source.ir, Pulse);
        source.apply(tk.std.verifySSA);
        const { ir } = lowerToMid(v);
        assert.equal(ir.ir.name, 'mid');
        assert.ok(ir.fns.some(f => f.values().some(x => x.kind === 'call')));
        const compiled = compileCTK(v);
        assert.ok(WebAssembly.validate(compiled.bytes));
        assert.deepEqual(WebAssembly.Module.imports(compiled.module), []);
        const a = interpret(v), b = instantiate(v, compiled.module);
        for (let k = 0; k < 64; k++) {
            const x = Float32Array.from({ length: 128 }, (_, i) => Math.fround(Math.sin((i + k * 128) * .1)));
            assert.deepEqual(b.process(x), a.process(x));
            assert.deepEqual(b.snapshot(), a.snapshot());
        }
    });
}
test('untrusted wire is verified before CTK construction', () => { const p = movingAverage(); p.functions[1].blocks[0].ops.find(x => x.id === 'old').index = 'cursor'; assert.throws(() => installCTK(wire(p)), /bounds/); });
