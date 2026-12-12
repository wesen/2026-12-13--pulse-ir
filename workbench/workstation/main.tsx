import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { configureStore, createSlice } from '@reduxjs/toolkit'
import { Provider, useSelector } from 'react-redux'
import { catalog } from './catalog'
import { connect, author, verify, broker, services } from './runtime'
import { View } from './View'
import { examples } from './apps/examples'
import { PatchSDK } from './sdk'
const slice = createSlice({
  name: 'desktop',
  initialState: { wins: [] as any[], theme: 'light' },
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
const active = new Map<number, any>()
const bundles = new Map<string, any>()
let serial = 0
function download(name, data) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 0)
}
function close(id) {
  const entry = active.get(id)
  if (!entry || entry.ctx.canClose?.() === false) return
  active.delete(id)
  dispatch('remove', id)
  if (![...active.values()].some((x) => x.api === entry.api)) entry.api.close()
}
function open(app, input?) {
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
  for (const model of bundle?.models ?? [null]) {
    const id = ++serial,
      win = m?.windows.find((x) => x.name === model.window),
      offset = active.size % 6
    const ctx: any = {
      id,
      owner: api.owner.id,
      call: api.send,
      dispose: api.cleanup,
      build: author,
      verify,
      download,
      close: () => close(id),
      input,
      open: (title, input?) => {
        const target = catalog.find((x) => x.title === title)
        if (target) open(target, input)
      },
      inspect: () => ({
        events: broker.events,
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
      }),
      revoke: (id) => {
        const g = broker.grants.find((g) => g.id === id)
        if (g) broker.revoke(g)
      },
      install: (b) => {
        if (approve(b)) {
          register(b)
          open({ bundle: b, title: b.manifest.title })
        }
      },
    }
    active.set(id, { app, model, api, ctx })
    const width = Math.min(win?.width ?? app.width ?? 830, innerWidth - 32),
      height = Math.min(win?.height ?? app.height ?? 570, innerHeight - 132)
    dispatch('open', {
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
    })
  }
}
function register(b) {
  verify(b)
  bundles.set(b.manifest.id, b)
}
function approve(b) {
  return (
    !b.manifest.requires.length ||
    confirm(
      'Grant ' +
        b.manifest.title +
        ' access to ' +
        b.manifest.requires
          .map((r) => r.source + ' · ' + r.rights.join(', '))
          .join('\n') +
        '?',
    )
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
  const { ctx, app, api, model } = active.get(w.id)
  const Component = app.component
  const change = (x) => dispatch('change', { id: w.id, ...x })
  const zoom = () => change({ max: !w.max })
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
      onPointerDownCapture={() => dispatch('focus', w.id)}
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
          bar.onlostpointercapture = () => (bar.onpointermove = null)
        }}
      >
        <span className="dot" />
        <strong>{w.title}</strong>
        <small>#{w.id}</small>
        <i />
        <button title="Minimize" onClick={() => change({ hidden: true })}>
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
          {model ? (
            <View
              api={api}
              bundle={app.bundle}
              model={model}
              input={ctx.input}
            />
          ) : (
            <Component ctx={ctx} />
          )}
        </Boundary>
      </div>
    </section>
  )
}
function Desktop() {
  const { wins, theme } = useSelector((s: any) => s)
  const [error, warn] = useState('')
  const [time, clock] = useState(new Date())
  const [menu, show] = useState(false)
  const apps = [
    ...catalog,
    ...Array.from(bundles.values(), (bundle) => ({
      title: bundle.manifest.title,
      icon: '◇',
      bundle,
      description: bundle.manifest.id,
    })),
  ]
  const launch = (a) => {
    try {
      if (!a.bundle || approve(a.bundle)) open(a)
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
        dispatch('focus', list[0].id)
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
        <small id="storage">Local session</small>
        <button onClick={() => dispatch('theme')}>◐ Theme</button>
        <time>{time.toLocaleTimeString()}</time>
      </header>
      <main>
        <aside className={menu ? 'launcher floating' : 'launcher'}>
          <small>APPLICATIONS</small>
          {apps.map((a, i) => (
            <button key={i} onClick={() => launch(a)} title={a.description}>
              <b>{a.icon}</b>
              {a.title}
            </button>
          ))}
        </aside>
        {!wins.some((w) => !w.hidden) && (
          <div className="cover">
            <small>PATCHOS / WORKSTATION</small>
            <h1>Make something.</h1>
            <p>Open an application or write one in App Studio.</p>
          </div>
        )}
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
            onClick={() => dispatch('focus', w.id)}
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
Promise.all(Object.values(examples).map((code) => author(code)))
  .then((list) => list.forEach(register))
  .catch(console.error)
  .finally(start)
