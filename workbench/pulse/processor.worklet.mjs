// This worklet's port is owned by the trusted service broker, not the client.
class PulseProcessor extends AudioWorkletProcessor {
    constructor(options) {
        super();
        this.kernel = null;
        const install = module => {
            if (this.kernel)
                return;
            try {
                if (!(module instanceof WebAssembly.Module) || WebAssembly.Module.imports(module).length)
                    throw Error('unexpected module');
                const instance = new WebAssembly.Instance(module, {}), { memory, process } = instance.exports;
                if (!(memory instanceof WebAssembly.Memory) || memory.buffer.byteLength !== 65536 || typeof process !== 'function')
                    throw Error('invalid ABI');
                this.kernel = { run: process, input: new Float32Array(memory.buffer, 0, 128), output: new Float32Array(memory.buffer, 512, 128) };
                this.port.postMessage({ type: 'ready' });
            }
            catch (e) {
                this.port.postMessage({ type: 'error', error: String(e) });
            }
        };
        this.port.onmessage = ({ data }) => { if (data?.type === 'install-compiled')
            install(data.module); };
        if (options?.processorOptions?.module)
            install(options.processorOptions.module);
    }
    process(inputs, outputs) {
        const src = inputs[0]?.[0], dst = outputs[0]?.[0], k = this.kernel;
        if (!dst)
            return true;
        if (!k || dst.length !== 128 || (src && src.length !== 128)) {
            dst.fill(0);
            return true;
        }
        if (src)
            k.input.set(src);
        else
            k.input.fill(0);
        k.output.fill(0);
        try {
            k.run();
            for (let i = 0; i < 128; i++) {
                const v = k.output[i];
                dst[i] = Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0;
            }
        }
        catch {
            this.kernel = null;
            dst.fill(0);
            this.port.postMessage({ type: 'error', error: 'processor trapped' });
        }
        return true;
    }
}
registerProcessor('pulse', PulseProcessor);
