import { installCTK } from './src/ctk.mjs'
import { inspect, measure } from '../inspection.ts'
let current
self.onmessage = ({ data }) => {
  const { id, wire, type } = data
  try {
    if (type === 'measure' && current?.id === id) {
      self.postMessage({
        type: 'measured',
        id,
        result: measure(current.artifact, current.report, data),
      })
    }
    if (type !== 'install' || typeof wire !== 'string') return
    const start = performance.now()
    const artifact = installCTK(wire)
    const report = inspect(artifact, data.controls ?? [], data)
    report.compileMs = performance.now() - start
    current = { id, artifact, report }
    self.postMessage({
      type: 'installed',
      id,
      module: artifact.module,
      report,
      bytes: artifact.bytes,
    })
  } catch (e) {
    self.postMessage({
      type: type === 'measure' ? 'measurementError' : 'rejected',
      id,
      error: String(e),
    })
  }
}
