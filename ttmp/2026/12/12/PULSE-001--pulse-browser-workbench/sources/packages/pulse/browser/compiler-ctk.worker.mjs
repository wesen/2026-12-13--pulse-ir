// Bundle this entry with CTK workspace dependencies; see README.
import { installCTK } from '../src/ctk.mjs';
self.onmessage = ({ data }) => {
    if (data?.type !== 'install' || typeof data.wire !== 'string')
        return;
    try {
        const { verified: v, module, bytes, source, mid } = installCTK(data.wire);
        self.postMessage({ type: 'installed', id: data.id, module, report: { work: v.work, stateBytes: v.stateBytes, analysisSteps: v.analysisSteps, accesses: v.accesses, wasmBytes: bytes.length, backend: 'CTK mid → Wasm', pulse: source.toString(), mid: mid.toString() } });
    }
    catch (e) {
        self.postMessage({ type: 'rejected', id: data.id, error: String(e) });
    }
};
