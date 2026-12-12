import { useState, useEffect, useRef } from 'react'
import { useFiles } from './Files'
export function Paint({ ctx }) {
  const ref = useRef<HTMLCanvasElement>(null),
    dirty = useRef(false)
  const [s, bind] = useState<any>(),
    [color, pick] = useState('#285bcd'),
    [radius, size] = useState(12),
    [brush, choose] = useState(0),
    [erase, toggle] = useState(false),
    [layer, select] = useState(1)
  const [file, saved] = useState(ctx.input),
    [name, rename] = useState(ctx.input?.name ?? 'Study.png'),
    [status, say] = useState('Drag to draw · Esc cancels a stroke')
  useEffect(() => {
    let live = true
    const controller = new AbortController()
    ctx.canClose = () => !dirty.current || confirm('Discard unsaved strokes?')
    async function init() {
      const c = ref.current!
      const img = file
        ? await createImageBitmap(
            (await ctx.call('files', 'read', { id: file.id })).blob,
          )
        : null
      if (!live) {
        img?.close()
        return
      }
      if (img) {
        if (img.width * img.height > 4096 * 4096) {
          img.close()
          throw Error('Image exceeds undo budget')
        }
        c.width = img.width
        c.height = img.height
      }
      const surface = await ctx.surface(
        c,
        ctx.inspect().programs.filter((p) => p.dialect === 'brush/1'),
        controller.signal,
      )
      if (!live) {
        img?.close()
        return
      }
      say('CTK / Wasm · Drag to draw · Esc cancels a stroke')
      if (img) {
        surface.load(img)
        img.close()
      }
      bind(surface)
    }
    init().catch((e) => say(e.message))
    return () => {
      live = false
      controller.abort()
    }
  }, [])
  function pos(e) {
    const b = e.currentTarget.getBoundingClientRect(),
      c = ref.current!
    return {
      x: ((e.clientX - b.left) * c.width) / b.width,
      y: ((e.clientY - b.top) * c.height) / b.height,
      pressure: e.pointerType === 'pen' ? e.pressure : 1,
    }
  }
  async function save(download = false) {
    try {
      const blob = await s.png(),
        filename = name.endsWith('.png') ? name : name + '.png'
      if (download) return ctx.download(filename, blob)
      const n = await (file?.name === filename
        ? ctx.call('files', 'write', {
            id: file.id,
            expectedRev: file.contentRev,
            blob,
          })
        : ctx.call('files', 'createFile', {
            parent: 'Pictures',
            name: filename,
            blob,
          }))
      saved(n)
      dirty.current = false
      say('Saved · r' + n.contentRev + ' · ' + blob.size + ' B')
    } catch (e: any) {
      say(e.message)
    }
  }
  return (
    <div className="page">
      <div className="bar">
        <input
          aria-label="Picture name"
          value={name}
          onChange={(e) => rename(e.target.value)}
        />
        {['undo', 'redo'].map((k) => (
          <button
            key={k}
            disabled={!s}
            onClick={() => {
              s[k]()
              dirty.current = true
            }}
          >
            {k}
          </button>
        ))}
        <i />
        <button disabled={!s} onClick={() => save(true)}>
          Export
        </button>
        <button disabled={!s} className="primary" onClick={() => save()}>
          Save PNG
        </button>
      </div>
      <div className="drawing fill">
        <div className="tools">
          <small>BRUSH</small>
          {s?.brushes.map((n, i) => (
            <button
              key={n}
              className={!erase && brush === i ? 'primary' : ''}
              onClick={() => {
                choose(i)
                toggle(false)
              }}
            >
              {n}
            </button>
          ))}
          <button
            className={erase ? 'primary' : ''}
            onClick={() => toggle(!erase)}
          >
            Erase
          </button>
          <small>RADIUS · {radius}</small>
          <input
            aria-label="Radius"
            type="range"
            min="1"
            max="64"
            value={radius}
            onChange={(e) => size(+e.target.value)}
          />
          <small>COLOR</small>
          <input
            type="color"
            value={color}
            onChange={(e) => pick(e.target.value)}
          />
          <div className="palette">
            {[
              '#20242a',
              '#285bcd',
              '#de493c',
              '#f3b53c',
              '#368774',
              '#a584ce',
              '#dd7b99',
              '#ffffff',
            ].map((v) => (
              <button
                key={v}
                title={v}
                style={{ background: v }}
                onClick={() => pick(v)}
              />
            ))}
          </div>
          <small>LAYER</small>
          {['Base', 'Detail'].map((v, i) => (
            <button
              key={v}
              className={layer === i ? 'primary' : ''}
              onClick={() => select(i)}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="board">
          <canvas
            width="960"
            height="600"
            tabIndex={0}
            ref={ref}
            onKeyDown={(e) => {
              if (e.key === 'Escape') s?.finish(true)
            }}
            onPointerDown={(e) => {
              if (!s || !e.isPrimary) return
              e.currentTarget.focus()
              e.currentTarget.setPointerCapture(e.pointerId)
              say(
                'Stamp · ' +
                  s
                    .start(pos(e), layer, radius, color, brush, erase)
                    .toFixed(1) +
                  ' ms',
              )
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                s.point(pos(e))
            }}
            onPointerUp={(e) => {
              if (e.isPrimary && s) {
                s.finish(false)
                dirty.current = true
              }
            }}
            onLostPointerCapture={() => s?.finish(true)}
          />
        </div>
      </div>
      <output>{status}</output>
    </div>
  )
}
export function Viewer({ ctx }) {
  const nodes = useFiles(ctx).filter((n) => n.mime.startsWith('image/'))
  const [id, set] = useState(ctx.input?.id),
    [url, show] = useState(''),
    [zoom, scale] = useState(0)
  const file = nodes.find((x) => x.id === id) ?? nodes[0]
  useEffect(() => {
    let live = true
    let u = ''
    show('')
    if (file)
      ctx
        .call('files', 'read', { id: file.id })
        .then((n) => {
          if (live) show((u = URL.createObjectURL(n.blob)))
        })
        .catch(ctx.error)
    return () => {
      live = false
      URL.revokeObjectURL(u)
    }
  }, [file?.id, file?.contentRev])
  return (
    <div className="page">
      <div className="bar">
        <select value={file?.id} onChange={(e) => set(e.target.value)}>
          {nodes.map((n) => (
            <option key={n.id} value={n.id}>
              {n.name}
            </option>
          ))}
        </select>
        {[0, 1, 2].map((z) => (
          <button key={z} onClick={() => scale(z)}>
            {z ? z * 100 + '%' : 'Fit'}
          </button>
        ))}
        <i />
        <button disabled={!file} onClick={() => ctx.open('Paint', file)}>
          Edit in Paint
        </button>
      </div>
      <div className="fill board">
        {url ? (
          <img
            style={
              zoom ? { maxWidth: 'none', maxHeight: 'none', zoom } : undefined
            }
            src={url}
          />
        ) : (
          'Save a drawing in Paint or import an image in Files.'
        )}
      </div>
    </div>
  )
}
