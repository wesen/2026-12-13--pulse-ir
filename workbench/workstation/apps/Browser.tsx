import { useState, useEffect } from 'react'
import { Preview } from './Files'
const start = 'patch://help/start'
export function Browser({ ctx }) {
  const [stack, change] = useState([ctx.input ?? { path: start }]),
    [at, go] = useState(0),
    [address, set] = useState(''),
    [page, show] = useState<any>({}),
    [marks, bookmark] = useState<any[]>(
      () => ctx.records().find((r) => r.key === 'bookmarks')?.items ?? [],
    )
  const current = stack[at]
  function visit(path, base = 'root') {
    change([...stack.slice(0, at + 1), { path, base }])
    go(at + 1)
  }
  useEffect(() => {
    const { path, base = 'root' } = current
    set(path)
    let epoch = 0
    async function load() {
      if (path === start)
        return {
          text: '# PatchOS field guide\n\n[Welcome](patch://workspace/Documents/Welcome.md) · [Applications](patch://apps) · [Programs](patch://programs)\n\n## Create a visual note\n\nDraw in Paint and save Study.png. Open Markdown and insert the picture. Save your note and enter its address here.\n\n    patch://workspace/Documents/Note.md\n\n## Make an instrument\n\nOpen App Studio to edit the example packages. Build and review permissions before playing.',
        }
      if (path === 'patch://apps' || path === 'patch://programs')
        return {
          plain: true,
          text:
            path === 'patch://apps'
              ? ctx.apps().join('\n')
              : ctx
                  .inspect()
                  .programs.map((p) => p.name + ' · ' + p.dialect)
                  .join('\n'),
        }
      if (/^https?:\/\//i.test(path)) return { external: new URL(path).href }
      const file = await ctx.call('files', 'resolve', {
        base,
        path: decodeURIComponent(path.replace(/^patch:\/\/workspace\//, '/')),
      })
      if (file.mime.startsWith('image/')) return { image: file }
      const n = await ctx.call('files', 'readText', { id: file.id })
      return { text: n.text, plain: !n.name.endsWith('.md'), base: n.parent }
    }
    function update() {
      const i = ++epoch
      load()
        .then((v) => {
          if (epoch === i) show(v)
        })
        .catch((e) => {
          if (epoch === i) show({ text: e.message, plain: true })
        })
    }
    update()
    const off = ctx.watch(update)
    return () => {
      epoch++
      off()
    }
  }, [current])
  return (
    <div className="page">
      <form
        className="bar"
        onSubmit={(e) => {
          e.preventDefault()
          visit(address)
        }}
      >
        <button type="button" disabled={!at} onClick={() => go(at - 1)}>
          ←
        </button>
        <button
          type="button"
          disabled={at === stack.length - 1}
          onClick={() => go(at + 1)}
        >
          →
        </button>
        <input
          aria-label="Location"
          style={{ flex: 1 }}
          value={address}
          onChange={(e) => set(e.target.value)}
        />
        <button>Go</button>
        <button
          type="button"
          onClick={() => {
            const same = (m) =>
              m.path === current.path && m.base === current.base
            const items = marks.some(same)
              ? marks.filter((m) => !same(m))
              : [...marks, current]
            bookmark(items)
            ctx.record('bookmarks', { items }).catch(ctx.error)
          }}
        >
          ☆
        </button>
      </form>
      <div className="bar">
        <button onClick={() => visit(start)}>Home</button>
        {marks.map((m, i) => (
          <button key={i} onClick={() => visit(m.path, m.base)}>
            {m.path.split('/').pop()}
          </button>
        ))}
      </div>
      {page.external ? (
        <p>
          External site ·{' '}
          <a href={page.external} target="_blank" rel="noopener noreferrer">
            Open {page.external} ↗
          </a>
        </p>
      ) : page.image ? (
        <button onClick={() => ctx.open('Image Viewer', page.image)}>
          View {page.image.name}
        </button>
      ) : page.plain ? (
        <pre className="fill">{page.text}</pre>
      ) : (
        <Preview
          ctx={ctx}
          text={page.text ?? ''}
          base={page.base ?? 'root'}
          navigate={(p) => visit(p, page.base)}
        />
      )}
    </div>
  )
}
