function decoded(raw) {
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}
import { useEffect, useRef, useState } from 'react'
import { EditorView, basicSetup } from 'codemirror'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import MarkdownIt from 'markdown-it'

export function useFiles(ctx) {
  const [entries, set] = useState<any[]>([])
  useEffect(() => {
    let live = true
    const update = () =>
      ctx
        .call('files', 'list', { all: true })
        .then(({ rows }) => {
          if (live) set(rows)
        })
        .catch((e) => { if (live) console.error(e) })
    update()
    const stop = ctx.watch('files','watch',update)
    return () => {
      live = false
      stop()
    }
  }, [ctx])
  return entries
}
export const association = (n) =>
  n.kind === 'directory'
    ? 'Files'
    : n.mime.startsWith('image/')
      ? 'Image Viewer'
      : n.mime.startsWith('audio/')
        ? 'Music Player'
        : n.name.endsWith('.md')
          ? 'Markdown'
          : 'Code Editor'
export function Files({ ctx }) {
  const nodes = useFiles(ctx)
  const [parent, go] = useState(ctx.input?.id ?? 'root'),
    [selected, select] = useState(''),
    [search, filter] = useState(''),
    [message, note] = useState('Double-click to open'),
    [trash, removed] = useState<any[]>([])
  const [action, setAction] = useState(''),
    [name, rename] = useState('')
  const folders = [
    { id: 'root', name: 'Home', parent: '' },
    ...nodes.filter((n) => n.kind === 'directory'),
  ]
  const current = folders.find((n) => n.id === parent)
  const rows = (
    parent === 'trash'
      ? trash
      : search
        ? nodes
        : nodes.filter((n) => n.parent === parent)
  )
    .filter((n) => n.name.toLowerCase().includes(search.toLowerCase()))
    .sort(
      (a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name),
    )
  const item = rows.find((n) => n.id === selected)
  const visit = (id) => {
    go(id)
    select('')
    filter('')
    setAction('')
    if (id === 'trash')
      ctx.call('files', 'list', { trash: true }).then((x) => removed(x.rows))
  }
  const open = (n) =>
    n.kind === 'directory' ? visit(n.id) : ctx.open(association(n), n)
  async function perform(method, x = {} as any) {
    try {
      const n = await ctx.call('files', method, {
        parent,
        id: item?.id,
        expectedMetaRev: item?.metaRev,
        name,
        ...x,
      })
      if (method === 'read') ctx.download(n.name, n.blob)
      else {
        note(method + ' · ' + n.name)
        setAction('')
        select(n.id)
        if (parent === 'trash') visit('trash')
      }
    } catch (e) {
      note(String(e))
    }
  }
  const edit = (a, value = '') => {
    setAction(a)
    rename(value)
  }
  return (
    <div className="page">
      <div className="bar">
        <button
          disabled={!current?.parent}
          onClick={() => visit(current.parent)}
        >
          ↑
        </button>
        <strong>{current?.name ?? 'Trash'}</strong>
        <i />
        {current && (
          <>
            <button
              className="primary"
              onClick={() => edit('createFile', 'Untitled.md')}
            >
              + File
            </button>
            <button onClick={() => edit('mkdir')}>+ Folder</button>
            <label className="button">
              Import
              <input
                type="file"
                hidden
                multiple
                onChange={async (e) => {
                  for (const blob of Array.from(e.target.files ?? []))
                    await perform('createFile', { blob, name: blob.name })
                }}
              />
            </label>
          </>
        )}
        <input
          type="search"
          placeholder="Search workspace"
          value={search}
          onChange={(e) => filter(e.target.value)}
        />
      </div>
      {action && (
        <form
          className="bar"
          onSubmit={(e) => {
            e.preventDefault()
            perform(action)
          }}
        >
          <input
            aria-label="Name"
            autoFocus
            onFocus={(e) => e.target.select()}
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
          <button className="primary">Confirm</button>
          <button type="button" onClick={() => setAction('')}>
            Cancel
          </button>
        </form>
      )}
      <div className="splitter fill">
        <nav className="places">
          <small>LOCATIONS</small>
          {[...folders, { id: 'trash', name: 'Trash' }].map((n) => (
            <button
              key={n.id}
              aria-pressed={n.id === parent}
              onClick={() => visit(n.id)}
            >
              {n.name}
            </button>
          ))}
        </nav>
        <div className="fill">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Size</th>
                <th>Rev</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((n) => (
                <tr
                  key={n.id}
                  className={n === item ? 'selected' : ''}
                  onClick={() => select(n.id)}
                  onDoubleClick={() => current && open(n)}
                >
                  <td>
                    <button
                      className="plain"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && current) open(n)
                      }}
                    >
                      <b>{n.kind === 'file' ? '▧' : '▰'}</b> {n.name}
                    </button>
                  </td>
                  <td>{n.mime || 'Folder'}</td>
                  <td>{n.kind === 'file' ? n.size + ' B' : '—'}</td>
                  <td>{n.contentRev}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className="empty">No files here</p>}
        </div>
      </div>
      {item && (
        <div className="bar">
          {current ? (
            <>
              <button onClick={() => open(item)}>Open</button>
              {item.kind === 'file' && (
                <>
                  <select
                    aria-label="Open with"
                    value=""
                    onChange={(e) => ctx.open(e.target.value, item)}
                  >
                    <option value="" disabled>
                      Open with
                    </option>
                    {[
                      'Markdown',
                      'Code Editor',
                      'Image Viewer',
                      'Paint',
                      'Browser',
                      'Music Player',
                    ].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                  <button onClick={() => perform('read')}>Export</button>
                </>
              )}
              <button onClick={() => edit('rename', item.name)}>Rename</button>
              <select
                value=""
                aria-label="Move to"
                onChange={(e) => perform('move', { to: e.target.value })}
              >
                <option value="" disabled>
                  Move to…
                </option>
                {folders
                  .filter((n) => n.id !== item.parent)
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name}
                    </option>
                  ))}
              </select>
              <button onClick={() => perform('trash')}>Trash</button>
            </>
          ) : (
            <button onClick={() => perform('restore')}>Restore</button>
          )}
        </div>
      )}
      <output>
        {rows.length} entries · {message}
      </output>
    </div>
  )
}
const md = new MarkdownIt({ html: false, linkify: false })
// Strip resource URLs before creating DOM. No author-provided requests.
for (const [rule, attr] of [
  ['image', 'src'],
  ['link_open', 'href'],
]) {
  const render =
    md.renderer.rules[rule] ??
    ((tokens, i, opts, env, self) => self.renderToken(tokens, i, opts))
  md.renderer.rules[rule] = (tokens, i, ...args) => {
    const t = tokens[i],
      k = t.attrIndex(attr)
    if (k >= 0) t.attrs![k][0] = 'data-link'
    return render(tokens, i, ...args)
  }
}
export function Preview({ text, base, ctx, navigate }) {
  const ref = useRef<HTMLDivElement>(null)
  const route = useRef(navigate)
  route.current = navigate
  useEffect(() => {
    const el = ref.current!
    let live = true
    const urls: string[] = []
    const draw = () => {
      el.innerHTML = md.render(text)
      for (const a of el.querySelectorAll('a')) {
        a.href = '#'
        a.onclick = (e) => {
          e.preventDefault()
          route.current(a.dataset.link)
        }
      }
      for (const img of el.querySelectorAll('img')) {
        const raw = img.dataset.link
        if (!raw || raw.includes(':') || raw.startsWith('//')) continue
        ctx
          .call('files', 'resolve', { base, path: decoded(raw) })
          .then((n) =>
            n.mime === 'image/png'
              ? ctx.call('files', 'read', { id: n.id })
              : null,
          )
          .then((n) => {
            if (live && n && el.contains(img)) {
              const url = URL.createObjectURL(n.blob)
              urls.push(url)
              img.src = url
            }
          })
          .catch(() => {
            img.alt = 'Image unavailable'
          })
      }
    }
    const refresh = () => {
      urls.splice(0).forEach((u) => URL.revokeObjectURL(u))
      draw()
    }
    draw()
    const off = ctx.watch('files','watch',refresh)
    return () => {
      live = false
      off()
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [text, base, ctx])
  return <article ref={ref} className="paper fill" />
}
function TextEditor({ initial, name, change, editor }) {
  const host = useRef<HTMLDivElement>(null),
    latest = useRef(change)
  latest.current = change
  useEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      doc: initial,
      extensions: [
        basicSetup,
        EditorView.lineWrapping,
        ...(name.endsWith('.js')
          ? [javascript()]
          : name.endsWith('.json')
            ? [json()]
            : []),
        EditorView.updateListener.of((t) => {
          if (t.docChanged) latest.current(t.state.doc.toString())
        }),
      ],
    })
    editor.current = view
    return () => view.destroy()
  }, [])
  return <div className="editor" ref={host} />
}
export function Document({ ctx }) {
  const entries = useFiles(ctx),
    markdown = ctx.mode === 'md'
  const [file, set] = useState<any>(null),
    [text, write] = useState(''),
    [name, rename] = useState(markdown ? 'Note.md' : 'Code.js'),
    [status, note] = useState('New document'),
    [preview, toggle] = useState(markdown),
    [ready, loaded] = useState(0)
  const [dirty, mark] = useState(false),
    [conflict, stale] = useState(false)
  const editor = useRef<EditorView | null>(null),
    busy = useRef(false),
    generation = useRef(0)
  const [key] = useState(
    () => ctx.input?.draft?.key ?? 'draft/' + crypto.randomUUID(),
  )
  const clear = () => ctx.record(key).catch(ctx.error)
  const [saving, setSaving] = useState(false)
  function change(s) {
    ctx
      .record(key, { name, text: s, mode: ctx.mode })
      .catch(() => note('Recovery unavailable · save now'))
    generation.current++
    mark(true)
    note('Edited')
    write(s)
  }
  async function read(id) {
    try {
      const n = await ctx.call('files', 'read', { id })
      if (n.blob.size > 2097152) throw Error('Text file exceeds editor budget')
      const content = await n.blob.text()
      set(n)
      rename(n.name)
      clear()
      write(content)
      mark(false)
      stale(false)
      loaded((x) => x + 1)
      note('Saved · r' + n.contentRev)
    } catch (e) {
      note(String(e))
    }
  }
  useEffect(() => {
    if (ctx.input?.draft) {
      const d = ctx.input.draft
      rename(d.name)
      write(d.text)
      loaded(1)
      mark(true)
      note('Recovered draft · save as a new file')
    } else if (ctx.input) read(ctx.input.id)
    else loaded(1)
  }, [])
  ctx.canClose = () => {
    if (saving || (dirty && !confirm('Discard unsaved edits?'))) return false
    return true
  }
  ctx.discard = clear
  async function save(copy = false) {
    if (busy.current) return
    const version = generation.current
    busy.current = true
    setSaving(true)
    try {
      const n = await ctx.call(
        'files',
        file && !copy ? 'write' : 'createFile',
        {
          id: file?.id,
          parent: file?.parent ?? 'Documents',
          expectedRev: file?.contentRev,
          text,
          name: copy ? 'Copy ' + Date.now() + ' ' + name : name,
        },
      )
      set(n)
      rename(n.name)
      stale(false)
      if (version === generation.current) {
        clear()
        mark(false)
        note('Saved · r' + n.contentRev)
      }
    } catch (e) {
      note(String(e))
      stale(true)
    } finally {
      busy.current = false
      setSaving(false)
    }
  }
  useEffect(() => {
    if (file && dirty && !saving && !conflict) {
      const timer = setTimeout(() => save(), 800)
      return () => clearTimeout(timer)
    }
  }, [text, dirty, saving, conflict, file])
  const insert = (s) =>
    editor.current?.dispatch(editor.current.state.replaceSelection(s))
  const transform = async () => {
    const next = await ctx.call('documents', 'transform', {
      text,
      program: { wire: { prefix: '> ' } },
    })
    if (text === editor.current?.state.doc.toString())
      editor.current.dispatch({
        changes: { from: 0, to: text.length, insert: next },
      })
  }
  return (
    <div
      className="page"
      onKeyDown={(e) => {
        if (e.key === 's' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault()
          save()
        }
      }}
    >
      <div className="bar">
        <input
          aria-label="Document name"
          readOnly={!!file}
          value={name}
          onChange={(e) => rename(e.target.value)}
        />
        <button
          disabled={saving || conflict || !ready}
          className="primary"
          onClick={() => save()}
        >
          Save
        </button>
        <button onClick={() => save(true)}>Save copy</button>
        {file && (
          <button
            disabled={saving}
            onClick={() => {
              if (!dirty || confirm('Reload saved revision?')) read(file.id)
            }}
          >
            Reload
          </button>
        )}
        <button onClick={transform}>Quote lines</button>
        <button
          title="Copy selection or document to the desktop clipboard"
          onClick={() => {
            const r = editor.current?.state.selection.main
            ctx
              .call('clipboard', 'writeText', {
                text: r && !r.empty ? text.slice(r.from, r.to) : text,
              })
              .then(() => note('Copied'))
              .catch((e) => note(String(e)))
          }}
        >
          Copy
        </button>
        <button
          onClick={() =>
            ctx
              .call('clipboard', 'readText', {})
              .then((r) => insert(r.text))
              .catch((e) => note(String(e)))
          }
        >
          Paste
        </button>
        <button aria-pressed={preview} onClick={() => toggle(!preview)}>
          Preview
        </button>
        {markdown && (
          <select
            value=""
            aria-label="Insert image"
            onChange={(e) =>
              insert(
                '![' +
                  e.target.value +
                  '](../Pictures/' +
                  encodeURIComponent(e.target.value) +
                  ')',
              )
            }
          >
            <option value="">Insert image</option>
            {entries
              .filter((n) => n.parent === 'Pictures' && n.mime === 'image/png')
              .map((n) => (
                <option key={n.id}>{n.name}</option>
              ))}
          </select>
        )}
      </div>
      <div className="splitter fill">
        {!!ready && (
          <TextEditor
            key={ready}
            initial={text}
            name={name}
            editor={editor}
            change={change}
          />
        )}
        {preview && (
          <Preview
            ctx={ctx}
            base={file?.parent ?? 'Documents'}
            text={text}
            navigate={(path) =>
              ctx.open('Browser', { path, base: file?.parent ?? 'Documents' })
            }
          />
        )}
      </div>
      <output>
        {saving ? 'Saving…' : status} · {text.length} characters{' '}
        {entries.find((n) => n.id === file?.id)?.contentRev > file?.contentRev
          ? ' · Newer revision on disk'
          : ''}
      </output>
    </div>
  )
}
