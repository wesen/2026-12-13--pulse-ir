import { paintFrame, waveform } from './frame'
import { useEffect, useRef } from 'react'
import { observe } from './instrument'
import { policy } from '../os/kernel'
export function Scope({ owner, program = waveform }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!,
      g = c.getContext('2d')!
    const samples = new Float32Array(c.width)
    const draw = () => {
      const v = observe(owner),
        p = v?.active
      g.fillStyle = '#17222b'
      g.fillRect(0, 0, c.width, c.height)
      g.fillStyle = '#30404b'
      for (let x = 0; x < c.width; x += c.width / 16)
        g.fillRect(x, 0, 1, c.height)
      g.fillRect(0, c.height / 2, c.width, 1)
      samples.fill(0)
      p?.output.getFloatTimeDomainData(samples)
      const peak = samples.reduce((n, x) => Math.max(n, Math.abs(x)), 0)
      try {
        paintFrame(g, program, {
          samples: Array.from(
            { length: 128 },
            (_, i) => samples[Math.floor((i * (samples.length - 1)) / 127)],
          ),
        })
      } catch (e) {
        g.fillStyle = '#fff'
        g.fillText(String(e), 10, 22)
        return
      }
      g.fillStyle = '#e1ebf0'
      g.font = '12px monospace'
      g.fillText(
        v?.error ||
          (p
            ? 'OUT   ' +
              p.ctx.sampleRate +
              ' Hz    PEAK ' +
              peak.toFixed(3) +
              '    ' +
              v?.artifact.bytes.length +
              ' B WASM    BLOCKS ' +
              (v?.stats?.blocks ?? 0)
            : 'OUT   /   IDLE'),
        12,
        18,
      )
    }
    draw()
    const timer = setInterval(draw, 1000 / policy.frames)
    const stats = setInterval(
      () =>
        observe(owner)?.active?.node?.port.postMessage({
          type: 'stats',
          id: observe(owner)?.active?.revision,
        }),
      1000 / policy.telemetry,
    )
    return () => {
      clearInterval(timer)
      clearInterval(stats)
    }
  }, [owner, program])
  return <canvas className="scope" ref={ref} width={800} height={126} />
}
