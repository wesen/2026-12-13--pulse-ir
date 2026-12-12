import { brush, t } from './sdk'
import { functions } from './runtime'
const presets = ['Ink', 'Mist', 'Ring'].map((name) =>
  brush
    .program(name)
    .param('radius', t.f32, 12, { min: 1, max: 64 })
    .footprint({ maxRadius: 64 })
    .pixel(({ dx, dy, params, math }) => {
      const r = dx.mul(dx).add(dy.mul(dy)).div(params.radius.mul(params.radius))
      const a =
        name === 'Ink'
          ? r.lte(1)
          : name === 'Mist'
            ? math.max(0, math.sub(1, r)).mul(0.18)
            : r.lte(1).and(r.gt(0.72))
      return math.rgba(...['r', 'g', 'b'].map((k) => params.color.field(k)), a)
    })
    .build(),
)
function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d', { willReadFrequently: true })!
}
function stamp(p, radius, hex) {
  const start = performance.now()
  const size = radius * 2 + 1,
    g = canvas(size, size),
    pixels = g.createImageData(size, size)
  const [r, b1, b] = hex
    .slice(1)
    .match(/../g)
    .map((s) => parseInt(s, 16) / 255)
  const params = {
    dx: 0,
    dy: 0,
    radius,
    color: { r, g: b1, b, a: 1 },
    pressure: 1,
    opacity: 1,
  }
  // Bind the closed numerical tree once. Avoid allocating expression arrays per pixel.
  function bind(node): () => number {
    if (typeof node !== 'object') return () => node
    if (node.$ === 'param') return () => params[node.args[0]]
    const [a, b] = node.args.map(bind),
      op = functions[node.$]
    return () => op(a(), b())
  }
  const channels = p.wire.pixel.map(bind)
  for (let i = 0; i < size * size; i++) {
    params.dx = (i % size) - radius
    params.dy = Math.floor(i / size) - radius
    for (let j = 0; j < 4; j++) pixels.data[4 * i + j] = channels[j]() * 255
  }
  g.putImageData(pixels, 0, 0)
  return { bitmap: g.canvas, ms: performance.now() - start }
}
export function surface(target: HTMLCanvasElement) {
  const { width: w, height: h } = target,
    g = target.getContext('2d')!
  const layers = [canvas(w, h), canvas(w, h)]
  const undo: any[] = [],
    redo: any[] = []
  let gesture: any,
    key = '',
    cached: any
  function present() {
    g.clearRect(0, 0, w, h)
    for (const l of layers) g.drawImage(l.canvas, 0, 0)
  }
  const snapshot = (i) => ({ i, data: layers[i].getImageData(0, 0, w, h) })
  function swap(from, to) {
    if (!from.length || gesture) return
    const { i, data } = from.pop()
    to.push(snapshot(i))
    layers[i].putImageData(data, 0, 0)
    present()
  }
  function point({ x, y, pressure }) {
    if (!gesture) return
    const { last, layer, r, erase } = gesture
    const n = Math.max(
      1,
      Math.ceil(Math.hypot(x - last.x, y - last.y) / Math.max(1, r / 3)),
    )
    layer.globalCompositeOperation = erase ? 'destination-out' : 'source-over'
    layer.globalAlpha = pressure || 1
    for (let i = 1; i <= n; i++)
      layer.drawImage(
        cached.bitmap,
        Math.round(last.x + ((x - last.x) * i) / n) - r,
        Math.round(last.y + ((y - last.y) * i) / n) - r,
      )
    gesture.last = { x, y }
    present()
  }
  return {
    brushes: presets.map((p) => p.name),
    undo: () => swap(undo, redo),
    redo: () => swap(redo, undo),
    load(img) {
      layers[0].drawImage(img, 0, 0, w, h)
      present()
    },
    start(pos, i, r, color, brush, erase) {
      const id = [brush, r, color].join('/')
      if (key !== id) {
        cached = stamp(presets[brush], r, color)
        key = id
      }
      gesture = { before: snapshot(i), last: pos, r, layer: layers[i], erase }
      point(pos)
      return cached.ms
    },
    point,
    finish(cancel) {
      if (!gesture) return
      const { before, layer } = gesture
      gesture = null
      if (cancel) {
        layer.putImageData(before.data, 0, 0)
        present()
        return
      }
      redo.length = 0
      undo.push(before)
      if (undo.length * w * h * 4 > 64 * 1024 * 1024) undo.shift()
    },
    png: () =>
      new Promise<Blob>((resolve, reject) =>
        target.toBlob((b) =>
          b ? resolve(b) : reject(Error('PNG encoding failed')),
        ),
      ),
  }
}
