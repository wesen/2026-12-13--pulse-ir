import { verify, compilePortable, emitPortable } from '../src/index.mjs';
// Only wire JSON is accepted from the client. Never accept arbitrary Wasm.
self.onmessage = ({ data }) => {
    if (data?.type !== 'install' || typeof data.wire !== 'string')
        return;
    try {
        const v = verify(data.wire), module = compilePortable(v);
        self.postMessage({ type: 'installed', id: data.id, module, report: { work: v.work, stateBytes: v.stateBytes, analysisSteps: v.analysisSteps, accesses: v.accesses, wasmBytes: emitPortable(v).length, backend: 'reference Wasm' } });
    }
    catch (e) {
        self.postMessage({ type: 'rejected', id: data.id, error: String(e) });
    }
};
