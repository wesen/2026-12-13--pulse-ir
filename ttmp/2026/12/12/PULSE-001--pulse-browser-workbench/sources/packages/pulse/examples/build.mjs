import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { movingAverage, batchAverage, wire } from './programs.mjs';
import { verify, emitPortable } from '../src/index.mjs';
const useCTK = process.argv.includes('--ctk'), out = resolve(process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'examples/generated');
const compiler = useCTK ? (await import('../src/ctk.mjs')).compileCTK : null;
await mkdir(out, { recursive: true });
for (const [name, p] of [['moving-average', movingAverage()], ['batch-average', batchAverage()]]) {
    const v = verify(wire(p));
    const result = compiler ? compiler(v) : { bytes: emitPortable(v) };
    const report = { backend: useCTK ? 'CTK' : 'reference', work: v.work, stateBytes: v.stateBytes, analysisSteps: v.analysisSteps, accesses: v.accesses, wasmBytes: result.bytes.length };
    await writeFile(resolve(out, `${name}.pulse.json`), JSON.stringify(p, null, 2) + '\n');
    await writeFile(resolve(out, `${name}.wasm`), result.bytes);
    await writeFile(resolve(out, `${name}.report.json`), JSON.stringify(report, null, 2) + '\n');
    if (compiler) {
        await writeFile(resolve(out, `${name}.pulse.txt`), result.source.toString());
        await writeFile(resolve(out, `${name}.mid.txt`), result.mid.toString());
    }
    console.log(`${name}: ${report.work} work units, ${report.stateBytes} state bytes, ${report.wasmBytes} Wasm bytes`);
}
