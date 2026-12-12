import { movingAverage, batchAverage } from '../examples/programs.mjs';
const $ = id => document.getElementById(id), wire = $('wire'), report = $('report'), status = $('status'), play = $('play'), stop = $('stop');
const useCTK = new URLSearchParams(location.search).has('ctk');
const worker = new Worker(useCTK ? './compiler-ctk.bundle.mjs' : './compiler.worker.mjs', { type: 'module' });
let seq = 0, compiled = null, context = null;
function load() { seq++; wire.value = JSON.stringify($('example').value === 'moving' ? movingAverage() : batchAverage(), null, 2); compiled = null; play.disabled = true; status.textContent = 'Compile the selected program.'; }
$('example').onchange = load;
wire.oninput = () => { seq++; compiled = null; play.disabled = true; status.textContent = 'Edited; compile again.'; };
load();
$('compile').onclick = () => { compiled = null; play.disabled = true; status.textContent = 'Validating…'; worker.postMessage({ type: 'install', id: ++seq, wire: wire.value }); };
worker.onmessage = ({ data }) => { if (data.id !== seq)
    return; if (data.type === 'rejected') {
    status.textContent = 'Rejected';
    report.textContent = data.error;
    return;
} compiled = data.module; report.textContent = JSON.stringify(data.report, null, 2); status.textContent = 'Accepted — ready to install'; play.disabled = !!context; };
worker.onerror = e => { status.textContent = `Compiler worker failed: ${e.message}`; };
async function close() { const ctx = context; context = null; if (ctx)
    await ctx.close(); stop.disabled = true; play.disabled = !compiled; }
stop.onclick = close;
play.onclick = async () => {
    if (!compiled || context)
        return;
    play.disabled = true;
    try {
        context = new AudioContext();
        const ctx = context;
        await ctx.audioWorklet.addModule('./processor.worklet.mjs');
        const node = new AudioWorkletNode(ctx, 'pulse', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { module: compiled } });
        const ready = new Promise((resolve, reject) => { const timer = setTimeout(() => reject(Error('worklet initialization timed out')), 5000); node.port.onmessage = ({ data }) => { clearTimeout(timer); data.type === 'ready' ? resolve() : reject(Error(data.error)); }; });
        await ctx.resume();
        await ready;
        const oscillator = ctx.createOscillator(), gain = ctx.createGain();
        oscillator.type = 'sawtooth';
        oscillator.frequency.value = 220;
        gain.gain.value = .08;
        oscillator.connect(node).connect(gain).connect(ctx.destination);
        oscillator.start();
        await ctx.resume();
        stop.disabled = false;
        status.textContent = 'Rendering verified Pulse program';
    }
    catch (e) {
        status.textContent = String(e);
        await close();
    }
};
