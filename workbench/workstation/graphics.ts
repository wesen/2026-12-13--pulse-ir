import { service, expose, dispose } from './runtime'
import { requireThat as check, policy } from '../os/kernel'
import { brush, t } from './sdk'
import { spawn, call } from '../os/host'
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
  for (let i = 0; i < size * size; i++) {
    const rgba = p.pixel(
      (i % size) - radius,
      Math.floor(i / size) - radius,
      radius,
      1,
      1,
      r,
      b1,
      b,
      1,
    )
    for (let j = 0; j < 4; j++) pixels.data[i * 4 + j] = rgba[j] * 255
  }
  g.putImageData(pixels, 0, 0)
  return { bitmap: g.canvas, ms: performance.now() - start }
}
async function surface(target: HTMLCanvasElement, extra, signal) {
  const brushes = [...presets, ...extra]
  const worker = await spawn('compiler')
  const kernels: any[] = []
  try {
    const result = await call(worker, { brushes }, signal)
    for (const [i, { bytes, error }] of result.entries()) {
      if (error) {
        if (i < presets.length) throw Error(error)
        continue
      }
      const { pixel } = new WebAssembly.Instance(new WebAssembly.Module(bytes))
        .exports
      kernels.push({ ...brushes[i], pixel, bytes: bytes.length })
    }
  } finally {
    worker.terminate()
  }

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
    check(
      [x, y, pressure].every(Number.isFinite),
      'Expected a pointer position',
    )
    x = Math.max(0, Math.min(w, x))
    y = Math.max(0, Math.min(h, y))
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
    brushes: kernels.map((p) => p.name),
    undo: () => swap(undo, redo),
    redo: () => swap(redo, undo),
    load(img) {
      layers[0].drawImage(img, 0, 0, w, h)
      present()
    },
    start(pos, i, r, color, brush, erase) {
      check(
        Number.isInteger(i) &&
          layers[i] &&
          Number.isInteger(brush) &&
          kernels[brush],
        'Select a layer and brush',
      )
      check(
        Number.isInteger(r) && r >= 1 && /^#[a-f0-9]{6}$/i.test(color),
        'Invalid brush settings',
      )
      check(
        [pos.x, pos.y, pos.pressure].every(Number.isFinite) &&
          pos.x >= 0 &&
          pos.x <= w &&
          pos.y >= 0 &&
          pos.y <= h,
        'Start inside the canvas',
      )
      r = Math.min(r, kernels[brush].wire.footprint.maxRadius)
      const id = [brush, r, color].join('/')
      if (key !== id) {
        cached = stamp(kernels[brush], r, color)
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

// The DOM binding never crosses IPC. Paint has one declared canvas per owner.
const canvases = new Map<
  number,
  { canvas: HTMLCanvasElement; surface?: Awaited<ReturnType<typeof surface>> }
>()
export function attachCanvas(id, canvas) {
  const cleanup = dispose.get(id)
  check(cleanup, 'Process closed')
  check(!canvases.has(id), 'One canvas per graphics owner')
  canvases.set(id, { canvas })
  const detach = () => {
    if (canvases.get(id)?.canvas === canvas) canvases.delete(id)
    cleanup.delete(detach)
  }
  cleanup.add(detach)
  return detach
}
function drawing(c) {
  const s = canvases.get(c.owner.id)?.surface
  check(s, 'Open a surface first')
  return s
}
service('graphics', {
  async open({ image, extra }, c) {
    const slot = canvases.get(c.owner.id)
    check(slot && !slot.surface, 'Canvas unavailable')
    const bitmap = image ? await createImageBitmap(image) : null
    try {
      if (bitmap) {
        check(
          bitmap.width * bitmap.height <= 4096 * 4096,
          'Image exceeds undo budget',
        )
        slot.canvas.width = bitmap.width
        slot.canvas.height = bitmap.height
      }
      const s = await surface(slot.canvas, extra, c.signal)
      c.signal.throwIfAborted()
      if (bitmap) s.load(bitmap)
      slot.surface = s
      return { brushes: s.brushes }
    } finally {
      bitmap?.close()
    }
  },
  start: ({ pos, layer, radius, color, brush, erase }, c) =>
    drawing(c).start(pos, layer, radius, color, brush, erase),
  points: ({ points }, c) => {
    check(points.length <= policy.work, 'Pointer budget exceeded')
    const s = drawing(c)
    for (const p of points) s.point(p)
    return { count: points.length }
  },
  finish: ({ cancel }, c) => {
    drawing(c).finish(cancel)
    return {}
  },
  undo: (_, c) => {
    drawing(c).undo()
    return {}
  },
  redo: (_, c) => {
    drawing(c).redo()
    return {}
  },
  png: (_, c) => drawing(c).png(),
})
expose('graphics')
