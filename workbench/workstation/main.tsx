import { stream, observeStream, streamCount } from './runtime'
import { desktop } from './desktop'
import { capture, changes } from './capture'
import { source } from '../os/host'
let sources: Promise<any> | undefined
import { filter } from '../os/score'
import { summarize } from './workflow'
import { archive, unpack } from './archive'
import { installed, persist, record, records, durable } from './files'
function preference() {
  try {
    return localStorage.getItem('patchos.theme') === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}
function remember(theme) {
  try {
    localStorage.setItem('patchos.theme', theme)
  } catch {}
}
import { Scope } from './Scope'
import { unlock, instruments, releaseAudio } from './instrument'
import { attachCanvas } from './graphics'
import { Home, Icon } from './Home'
import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { configureStore, createSlice } from '@reduxjs/toolkit'
import { Provider, useSelector } from 'react-redux'
import { catalog } from './catalog'
import { snapshot, mount, mode, scope } from './files'
import {
  service,
  connect,
  author,
  checkPackage,
  verify,
  broker,
  delegate,
} from './runtime'
import { View } from './View'
import { examples } from './apps/examples'

const slice = createSlice({
  name: 'desktop',
  initialState: { wins: [] as any[], theme: preference() },
  reducers: {
    open(s, a) {
      s.wins.push(a.payload)
    },
    focus(s, a) {
      const i = s.wins.findIndex((w) => w.id === a.payload)
      if (i < 0) return
      const [w] = s.wins.splice(i, 1)
      w.hidden = false
      s.wins.push(w)
    },
    change(s, a) {
      Object.assign(
        s.wins.find((w) => w.id === a.payload.id),
        a.payload,
      )
    },
    remove(s, a) {
      s.wins = s.wins.filter((w) => w.id !== a.payload)
    },
    theme(s) {
      s.theme = s.theme === 'light' ? 'dark' : 'light'
    },
  },
})
const store = configureStore({ reducer: slice.reducer })
const dispatch = (name, payload?) =>
  store.dispatch(slice.actions[name](payload))
let lastTheme = store.getState().theme
store.subscribe(() => {
  const theme = store.getState().theme
  if (theme !== lastTheme) remember((lastTheme = theme))
})
const active = new Map<number, any>()
const bundles = new Map<string, any>()
const generations = new WeakMap<object, number>()
const shipped = new WeakSet<object>()
let generation = 0
function executable(b) {
  return b?.programs.some((p) => p.dialect === 'ctk-js/1')
}
function requiresApproval(b) {
  return b && (b.manifest.requires.length || (executable(b) && !shipped.has(b)))
}
let serial = 0
function windows() {
  return store.getState().wins.map(({ id, title, hidden }) => {
    const w = active.get(id)
    return {
      id,
      title,
      hidden: !!hidden,
      owner: w.api.owner.id,
      mountRequest: w.mountRequest,
      app: w.app.bundle?.manifest.id,
      program: w.model?.view,
      realm: w.renderer === 'view/1' ? 'Worker' : 'Host',
      subscriptions: streamCount(w.api.owner.id),
      renderer: w.renderer,
      calls: w.session?.count?.(),
      asyncRevision: w.session?.version?.(),
      revision: w.revision ?? 0,
    }
  })
}
// Inspector rights are reserved for trusted desktop tools. UI snapshots contain local model data.
function apps() {
  return [
    ...catalog,
    ...Array.from(bundles.values(), (bundle) => ({
      title: bundle.manifest.title,
      bundle,
      description: bundle.manifest.id,
      generation: generations.get(bundle),
    })),
  ]
}
service('workspace', {
  export: () => archive(store.getState().theme),
  async restore({ file }) {
    if ([...active.values()].some((x) => x.ctx.canClose?.() === false))
      throw Error('Restore cancelled')
    const { theme } = await unpack(file)
    return { theme }
  },
  theme: () => {
    dispatch('theme')
    return { theme: store.getState().theme }
  },
})
service('builder', {
  build: ({ code }) => author(code),
  verify: ({ bundle }) => checkPackage(bundle),
})
service('journal', {
  bookmarks: ({ items }) =>
    items
      ? record('bookmarks', { items })
      : (records().find((r) => r.key === 'bookmarks')?.items ?? []),
  draft: ({ key, value }) => {
    if (!key.startsWith('draft/')) throw Error('Invalid draft')
    return record(key, value)
  },
})
service('telemetry', {
  sources: () => (sources ??= source('sources').then(JSON.parse)),
  watch: stream('telemetry', 'watch', (_, notify) => {
    const sample = () =>
      notify({
        enabled: capture.enabled,
        windows: windows(),
        messages: capture.items(),
        events: broker.events.slice(),
        instruments: instruments(),
        grants: broker.grants.map((g) => ({
          owner: g.owner.id,
          from: g.from,
          to: g.to,
          methods: g.methods,
          valid: broker.valid(g),
          id: g.id,
        })),
        programs: [...bundles.values()].flatMap((x) => x.programs),
        packages: [...bundles.values()],
      })
    sample()
    const timer = setInterval(sample, 500) // Inspector's existing refresh cadence
    return () => clearInterval(timer)
  }),
  clear: () => {
    capture.clear()
    return {}
  },
  toggle: () => {
    capture.toggle()
    return { enabled: capture.enabled }
  },
})
service('hypertext', {
  async open({ path, base }, c) {
    const call = delegate(c)
    if (path === 'patch://help/start')
      return {
        text: '# PatchOS field guide\n\n[Welcome](patch://workspace/Documents/Welcome.md) · [Applications](patch://apps) · [Programs](patch://programs)\n\n## Create a visual note\n\nDraw in Paint and save Study.png. Open Markdown and insert the picture. Save your note and enter its address here.\n\n    patch://workspace/Documents/Note.md\n\n## Make an instrument\n\nOpen App Studio to edit the example packages. Build and review permissions before playing.',
      }
    if (path === 'patch://apps' || path === 'patch://programs')
      return {
        plain: true,
        text:
          path === 'patch://apps'
            ? (await call('registry', 'list', {}))
                .map((a) => a.title)
                .join('\n')
            : [...bundles.values()]
                .flatMap((b) => b.programs)
                .map((p) => p.name + ' · ' + p.dialect)
                .join('\n'),
      }
    if (/^https?:\/\//i.test(path)) return { external: new URL(path).href }
    const file = await call('files', 'resolve', {
      base,
      path: decodeURIComponent(path.replace(/^patch:\/\/workspace\//, '/')),
    })
    if (file.mime.startsWith('image/')) return { image: file }
    const n = await call('files', 'readText', { id: file.id })
    return { text: n.text, plain: !n.name.endsWith('.md'), base: n.parent }
  },
})
service('process', {
  terminate: ({ owner }, c) => {
    const targets = [...active].filter(([, w]) => w.api.owner.id === owner)
    if (!targets.length || owner === c.owner.id)
      throw Error('Select another running process')
    for (const [id] of targets) release(id, true)
    return { owner, closed: targets.length }
  },
  revoke: ({ id }) => {
    const g = broker.grants.find((g) => g.id === id)
    if (!g) throw Error('Grant unavailable')
    broker.revoke(g)
    if (g.to === 'synth' || g.to === 'player') releaseAudio(g.owner.id)
    return { revoked: id }
  },
})
const manager = desktop({
  install: savePackage,
  active,
  allocate,
  apps,
  release,
  dispatch,
  windows,
  resolve: (id) => apps().find((a) => manager.key(a) === id),
  focusId: () =>
    store
      .getState()
      .wins.filter((w) => !w.hidden)
      .at(-1)?.id,
  inspect: ({ id }) => {
    const w = active.get(id)
    if (!w) throw Error('Window closed')
    const summary = windows().find((r) => r.id === id)
    if (!w.model) return summary
    const b = w.app.bundle
    const program = (name) => b.programs.find((p) => p.name === name)
    return structuredClone({
      ...summary,
      app: b.manifest.id,
      version: b.manifest.version,
      source: b.source,
      view: program(w.model.view),
      analysis: w.session.analysis,
      actions: w.model.handlers?.map((h) => program(h.program)),
      ...w.session.inspect?.(),
      assets: b.programs.filter(
        (p) => !['view/1', 'action/1', 'ctk-js/1'].includes(p.dialect),
      ),
      ...w.commit,
    })
  },
})
let warnUser: (message: string) => void = console.error
function problem(e) {
  warnUser(String(e))
}
function open(app, input?, directory?) {
  return manager.open(app, input, directory).catch(problem)
}
function close(id) {
  return manager.control('close', id).catch(problem)
}
function download(name, data) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 0)
}
async function release(id, force = false) {
  const entry = active.get(id)
  if (!entry || (!force && entry.ctx.canClose?.() === false)) return
  if (!force && entry.ctx.discard) await entry.ctx.discard()
  if (!active.has(id)) return
  entry.session?.close()
  if (entry.event) broker.revoke(entry.event)
  active.delete(id)
  dispatch('remove', id)
  if (![...active.values()].some((x) => x.api === entry.api)) entry.api.close()
}
function allocate(app, input, directory) {
  const bundle = app.bundle,
    m = bundle?.manifest
  const imports =
    m?.requires ??
    Object.entries(app.rights).map(([key, methods]) => ({
      name: key,
      source: 'builtin:' + key,
      rights: methods,
    }))
  const api = connect(m?.id ?? app.title, imports)
  api.fault = (message) => {
    problem(message)
    for (const [id, w] of active) if (w.api === api) release(id, true)
  }
  if (directory) {
    try {
      scope(api.owner.id, directory)
    } catch (e) {
      api.close()
      throw e
    }
  }
  return {
    app,
    api,
    create(model) {
      const id = ++serial,
        win = m?.windows.find((x) => x.name === model.window),
        offset = active.size % 6
      const ctx: any = {
        watch: (notify) =>
          observeStream(api.owner.id, 'files', 'watch', notify, problem),
        ...(app.mode
          ? {
              record: (key, value) =>
                api.send('journal', 'draft', { key, value }),
            }
          : {}),
        ...(app.rights?.hypertext
          ? {
              bookmarks: () => api.send('journal', 'bookmarks', {}),
              bookmark: (items) => api.send('journal', 'bookmarks', { items }),
            }
          : {}),
        filter,
        summarize,
        ...(app.rights?.workspace
          ? {
              theme: () => api.send('workspace', 'theme', {}).catch(problem),
              archive: () => api.send('workspace', 'export', {}),
              restore: async (file) => {
                const m = await api.send('workspace', 'restore', { file })
                remember(m.theme)
                for (const x of active.values()) x.api.close()
                if (durable()) location.reload()
                else {
                  for (const id of active.keys()) dispatch('remove', id)
                  active.clear()
                  bundles.clear()
                  await loadPackages()
                  if (store.getState().theme !== m.theme) dispatch('theme')
                  else dispatch('focus', -1)
                }
              },
            }
          : {}),
        ...(app.rights?.graphics
          ? { attachCanvas: (canvas) => attachCanvas(api.owner.id, canvas) }
          : {}),
        Scope,
        unlock,
        changes,
        ...(app.rights?.telemetry
          ? { sources: () => api.send('telemetry', 'sources', {}) }
          : {}),
        compile: (wire, signal, trial) =>
          api.send('compiler', 'compile', { wire, trial }),
        mode: app.mode,
        error: console.error,
        id,
        owner: api.owner.id,
        call: api.send,

        build: (code) => api.send('builder', 'build', { code }),
        verify: (bundle) => api.send('builder', 'verify', { bundle }),
        download,
        close: () => close(id),
        input,
        open: (title, input?) => {
          const target = catalog.find((x) => x.title === title)
          if (target) open(target, input)
        },
        telemetry: (notify) =>
          observeStream(api.owner.id, 'telemetry', 'watch', notify, problem),

        ...(app.rights?.builder
          ? {
              install: (b) => {
                if (requiresApproval(b)) {
                  request({ bundle: b, title: b.manifest.title }, true)
                } else {
                  manager
                    .install(b)
                    .then(({ generation }) =>
                      open({ bundle: b, title: b.manifest.title, generation }),
                    )
                    .catch(problem)
                }
              },
            }
          : {}),
      }
      const renderer = model
        ? bundle.programs.find((p) => p.name === model.view).dialect
        : 'React'
      active.set(id, { app, model, api, ctx, renderer })
      const width = Math.min(win?.width ?? app.width ?? 830, innerWidth - 32),
        height = Math.min(win?.height ?? app.height ?? 570, innerHeight - 132)
      return {
        id,
        title: win?.title ?? app.title,
        x: Math.max(
          0,
          Math.min(
            innerWidth - width,
            Math.max(190, (innerWidth - width) / 2) + offset * 22,
          ),
        ),
        y: Math.min(Math.max(0, innerHeight - height - 102), 38 + offset * 28),
        width,
        height,
      }
    },
  }
}
async function savePackage(b) {
  const token = register(await checkPackage(b))
  try {
    await persist(b)
  } catch (e) {
    alert('Session only · ' + e)
  }
  return token
}
function register(b) {
  verify(b)
  if (b.manifest.id.startsWith('native:'))
    throw Error('Reserved application ID')
  bundles.set(b.manifest.id, b)
  generations.set(b, ++generation)
  return generation
}
let request: (app, install?: boolean) => void
function Permission({ app, finish }) {
  const folders = snapshot().filter((x) => !x.deleted && x.kind === 'directory')
  const need = app.bundle.manifest.requires.some(
    (r) => r.source === 'builtin:files',
  )
  const [dir, select] = useState('Documents')
  const ref = React.useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current!.showModal(), [])
  return (
    <dialog className="permission" ref={ref} onCancel={() => finish(false)}>
      <small>PATCHOS / ACCESS REQUEST</small>
      <h2>{app.title}</h2>
      {executable(app.bundle) && (
        <p>
          <b>Trusted JavaScript · CTK React</b>
          <br />
          Runs on the desktop thread with access to the browser page. Only
          launch code you trust.
        </p>
      )}
      {app.bundle.manifest.requires.map((r) => (
        <p key={r.name}>
          <b>{r.source}</b>
          <br />
          {r.rights.join(' · ')}
        </p>
      ))}
      {need && (
        <label>
          Allow access inside
          <select value={dir} onChange={(e) => select(e.target.value)}>
            {folders.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name} {n.id === 'root' ? '(whole workspace)' : ''}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="line">
        <i />
        <button onClick={() => finish(false)}>Cancel</button>
        <button
          className="primary"
          onClick={() => finish(true, need ? dir : undefined)}
        >
          Allow and launch
        </button>
      </div>
    </dialog>
  )
}
class Boundary extends React.Component<any, any> {
  state = { error: '' }
  static getDerivedStateFromError(e) {
    return { error: String(e) }
  }
  render() {
    return this.state.error ? (
      <output>{this.state.error}</output>
    ) : (
      this.props.children
    )
  }
}
function Window({ w, z }) {
  const { ctx, app, api, model, session } = active.get(w.id)
  const Component = app.component
  const change = (x) => dispatch('change', { id: w.id, ...x })
  const zoom = () =>
    manager.control('maximize', w.id, { max: !w.max }).catch(problem)
  return (
    <section
      className="window"
      aria-label={w.title}
      style={{
        display: w.hidden ? 'none' : 'flex',
        zIndex: z + 1,
        ...(w.max
          ? { inset: 0 }
          : { left: w.x, top: w.y, width: w.width, height: w.height }),
      }}
      onPointerDownCapture={() => manager.focus(w.id)?.catch(problem)}
    >
      <div
        className="title"
        onDoubleClick={zoom}
        onPointerDown={(e) => {
          if (w.max || e.target instanceof HTMLButtonElement) return
          const x = e.clientX - w.x,
            y = e.clientY - w.y,
            bar = e.currentTarget
          bar.setPointerCapture(e.pointerId)
          bar.onpointermove = (ev) =>
            change({
              x: Math.max(
                0,
                Math.min(innerWidth - bar.offsetWidth, ev.clientX - x),
              ),
              y: Math.max(0, Math.min(innerHeight - 140, ev.clientY - y)),
            })
          bar.onlostpointercapture = () => {
            bar.onpointermove = null
            const latest = store.getState().wins.find((x) => x.id === w.id)
            if (latest && (latest.x !== w.x || latest.y !== w.y))
              manager
                .control('setBounds', w.id, { x: latest.x, y: latest.y })
                .catch(problem)
          }
        }}
      >
        <span className="dot" />
        <strong>{w.title}</strong>
        <small>#{w.id}</small>
        <i />
        {app.title !== 'System Inspector' && (
          <button
            className="source"
            title="View source and IR"
            onClick={() =>
              ctx.open('System Inspector', {
                window: w.id,
                component: !!session?.element,
                title: app.title,
                id: app.bundle?.manifest.id,
              })
            }
          >
            &lt;/&gt;
          </button>
        )}
        <button
          title="Minimize"
          onClick={() => manager.control('minimize', w.id).catch(problem)}
        >
          −
        </button>
        <button title="Maximize" onClick={zoom}>
          □
        </button>
        <button title="Close" onClick={() => close(w.id)}>
          ×
        </button>
      </div>
      <div className="content">
        <Boundary>
          {session?.element ??
            (model ? (
              <View
                snapshot={active.get(w.id).commit}
                send={(data) => manager.event(w.id, data)}
                owner={api.owner.id}
              />
            ) : (
              <Component ctx={ctx} />
            ))}
        </Boundary>
      </div>
    </section>
  )
}
function Desktop() {
  const { wins, theme } = useSelector((s: any) => s)
  const [pending, ask] = useState<any>()
  request = (app, install = false) => ask({ app, install })
  const [error, warn] = useState('')
  const [time, clock] = useState(new Date())
  const [menu, show] = useState(false)
  warnUser = warn
  const listed = apps()
  const launch = (a, input?) => {
    try {
      if (requiresApproval(a.bundle)) request(a)
      else open(a, input)
      show(false)
      warn('')
    } catch (e) {
      warn(String(e))
    }
  }
  useEffect(() => {
    const timer = setInterval(() => clock(new Date()), 1000)
    const key = (e) => {
      const list = store.getState().wins.filter((w) => !w.hidden)
      if (e.key === 'Escape') show(false)
      if (e.altKey && e.key === 'w' && list.length) close(list.at(-1).id)
      if (e.altKey && e.key === 'Tab' && list.length)
        manager.focus(list[0].id)?.catch(problem)
    }
    window.addEventListener('keydown', key)
    return () => {
      clearInterval(timer)
      window.removeEventListener('keydown', key)
    }
  }, [])
  return (
    <div className="shell" data-theme={theme}>
      <header>
        <b>
          Patch<span>OS</span>
        </b>
        <button onClick={() => show(!menu)}>Applications ▾</button>
        <small>WORKSTATION / 03</small>
        <i />
        {capture.enabled && (
          <button
            className="recording"
            onClick={() => {
              capture.toggle()
              clock(new Date())
            }}
          >
            ● Stop capture
          </button>
        )}
        <small id="storage">{mode()}</small>
        <button onClick={() => dispatch('theme')}>◐ Theme</button>
        <time>{time.toLocaleTimeString()}</time>
      </header>
      {pending && (
        <Permission
          app={pending.app}
          finish={(allow, dir) => {
            ask(null)
            if (allow)
              try {
                if (
                  pending.app.bundle.manifest.requires.some(
                    (r) => r.source === 'builtin:synth',
                  )
                )
                  void unlock()
                const launch = ({ generation } = pending.app) =>
                  open({ ...pending.app, generation }, undefined, dir)
                if (pending.install)
                  manager
                    .install(pending.app.bundle)
                    .then(launch)
                    .catch(problem)
                else void launch()
              } catch (e) {
                warn(String(e))
              }
          }}
        />
      )}
      <main>
        <aside className={menu ? 'launcher floating' : 'launcher'}>
          <small>APPLICATIONS</small>
          {listed.map((a, i) => (
            <button key={i} onClick={() => launch(a)} title={a.description}>
              <Icon name={a.title} />
              {a.title}
            </button>
          ))}
        </aside>
        {!wins.some((w) => !w.hidden) && <Home apps={listed} launch={launch} />}
        {wins.map((w, i) => (
          <Window key={w.id} w={w} z={i} />
        ))}
        {error && (
          <button className="alert" onClick={() => warn('')}>
            {error}
          </button>
        )}
      </main>
      <footer>
        <small>TASKS / {wins.length}</small>
        {wins.map((w) => (
          <button
            key={w.id}
            className={!w.hidden && wins.at(-1) === w ? 'primary' : ''}
            onClick={() => manager.focus(w.id)?.catch(problem)}
          >
            {w.title}
          </button>
        ))}
        <i />
        <small>{broker.outstanding} pending</small>
      </footer>
    </div>
  )
}
function start() {
  createRoot(document.getElementById('desktop')!).render(
    <Provider store={store}>
      <Desktop />
    </Provider>,
  )
}
async function loadPackages() {
  const list = await Promise.allSettled(
    Object.values(examples).map((code) => author(code)),
  )
  for (const r of list)
    if (r.status === 'fulfilled') {
      shipped.add(r.value)
      register(r.value)
    } else console.error(r.reason)
  for (const b of installed()) {
    try {
      register(await checkPackage(b))
    } catch (e) {
      console.error(e)
    }
  }
}
mount().then(loadPackages).catch(console.error).finally(start)
