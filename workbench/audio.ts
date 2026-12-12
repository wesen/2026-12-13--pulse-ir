// One phrase rendered to a buffer so files and synth use the same loop transport.
export const notes = [
  45, 52, 57, 60, 64, 60, 55, 52, 41, 48, 53, 57, 60, 55, 53, 48,
]
export function phrase(ctx: AudioContext, bpm: number) {
  const step = Math.round((ctx.sampleRate * 30) / bpm) // eighth notes
  const buffer = ctx.createBuffer(1, step * notes.length, ctx.sampleRate)
  const out = buffer.getChannelData(0)
  notes.forEach((midi, n) => {
    const hz = 440 * 2 ** ((midi - 69) / 12)
    for (let i = 0; i < step; i++) {
      const t = i / step,
        phase = (2 * Math.PI * hz * i) / ctx.sampleRate
      const env = Math.min(1, t * 40) * (1 - t) ** 2
      const tone =
        0.5 * Math.sin(phase) +
        0.24 * Math.sin(2 * phase) +
        0.16 * Math.sin(5 * phase)
      out[n * step + i] = tone * env
    }
  })
  return buffer
}

export class Player {
  ctx = new AudioContext()
  dry = this.ctx.createGain()
  wet = this.ctx.createGain()
  master = this.ctx.createGain()
  input = this.ctx.createAnalyser()
  output = this.ctx.createAnalyser()
  started = 0
  duration = 0
  stopped = false

  bypass(on: boolean) {
    const now = this.ctx.currentTime
    // Ramp over a render quantum to soften switching edges.
    for (const [gain, target] of [
      [this.dry.gain, +on],
      [this.wet.gain, +!on],
    ] as const) {
      gain.cancelAndHoldAtTime(now)
      gain.linearRampToValueAtTime(target, now + 128 / this.ctx.sampleRate)
    }
  }
  stop() {
    this.stopped = true
    void this.ctx.close()
  }
  async start(
    url: string,
    module: WebAssembly.Module,
    file: File | null,
    bpm: number,
    volume: number,
    dry: boolean,
    fail: (message: string) => void,
  ) {
    const ctx = this.ctx
    await ctx.resume()
    await ctx.audioWorklet.addModule(url)
    if (this.stopped) return
    const buffer = file
      ? await ctx.decodeAudioData(await file.arrayBuffer())
      : phrase(ctx, bpm)
    if (this.stopped) return
    const node = new AudioWorkletNode(ctx, 'pulse', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
      channelCount: 1,
      channelCountMode: 'explicit',
      processorOptions: { module },
    })
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    this.duration = buffer.duration
    this.master.gain.value = volume
    this.dry.gain.value = +dry
    this.wet.gain.value = +!dry
    this.input.channelCountMode = 'explicit'
    this.input.channelCount = 1
    src.connect(this.input)
    this.input.connect(this.dry).connect(this.master)
    this.input
      .connect(node)
      .connect(this.output)
      .connect(this.wet)
      .connect(this.master)
    this.master.connect(ctx.destination)
    node.onprocessorerror = () => fail('Audio processor failed')
    await new Promise<void>((resolve, reject) => {
      node.port.onmessage = ({ data }) => {
        if (data.type === 'ready') resolve()
        else {
          reject(Error(data.error))
          fail(data.error)
        }
      }
    })
    if (this.stopped) return
    this.started = ctx.currentTime
    src.start(this.started)
  }
}
