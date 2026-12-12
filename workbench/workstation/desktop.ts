import { broker, service } from './runtime'
import { startProcess } from './process'
import { capture } from './capture'
import { requireThat as check } from '../os/kernel'

export function desktop({
  active,
  resolve,
  apps,
  install,
  allocate,
  dispatch,
  windows,
  release,
  inspect,
  focusId,
}) {
  const shell = broker.owner('Desktop')
  const pending = new Map<number, any>()
  let desktopGrant, uiGrant, registryGrant
  const entry = (id) => {
    const w = active.get(id)
    check(w, 'Window closed')
    return w
  }
  service('registry', {
    async install({ bundle }) {
      await install(bundle)
      return { id: bundle.manifest.id }
    },
    programs: ({ dialect }) =>
      apps().flatMap(
        (a) => a.bundle?.programs.filter((p) => p.dialect === dialect) ?? [],
      ),
    list: () => apps().map((a) => ({ id: key(a), title: a.title })),
    async launch({ appId, input, directory }, c) {
      const app = resolve(appId)
      check(app, 'Application unavailable')
      const proc = allocate(app, input, directory)
      const owner = proc.api.owner.id
      pending.set(owner, proc)
      const ids: number[] = []
      try {
        for (const model of app.bundle?.models ?? [null]) {
          const r = await broker.send(
            desktopGrant,
            'openWindow',
            { owner, window: model?.window ?? 'main' },
            c,
          )
          ids.push(r.id)
        }
        return { owner, windows: ids }
      } catch (e) {
        for (const id of ids) release(id, true)
        proc.api.close()
        throw e
      } finally {
        pending.delete(owner)
      }
    },
  })
  service('desktop', {
    async openWindow({ owner, window }, c) {
      const proc = pending.get(owner)
      check(proc, 'No launch in progress')
      const model = proc.app.bundle?.models.find((m) => m.window === window)
      check(!proc.app.bundle || model, 'Undeclared window')
      const spec = proc.create(model)
      const w = entry(spec.id)
      try {
        if (model) {
          w.event = broker.grant(
            proc.api.owner,
            proc.app.bundle.manifest.id,
            'ui',
            ['event'],
          )
          await broker.send(
            uiGrant,
            'mount',
            { id: spec.id, program: model.view },
            c,
          )
        }
        c.signal.throwIfAborted()
        dispatch('open', spec)
        w.visible = true
        return {
          id: spec.id,
          title: spec.title,
          renderer: model ? 'view/1' : 'React',
        }
      } catch (e) {
        release(spec.id, true)
        throw e
      }
    },
    focus: ({ id }) => {
      entry(id)
      dispatch('focus', id)
      return { id }
    },
    minimize: ({ id }) => {
      entry(id)
      dispatch('change', { id, hidden: true })
      return { id }
    },
    maximize: ({ id, max }) => {
      entry(id)
      dispatch('change', { id, max })
      return { id, max }
    },
    setBounds: ({ id, x, y }) => {
      entry(id)
      dispatch('change', { id, x, y })
      return { id, x, y }
    },
    close: async ({ id }) => {
      await release(id)
      return { closed: !active.has(id) }
    },
  })
  service('ui', {
    list: windows,
    inspect,
    mount: async ({ id, program }, c) => {
      const w = entry(id)
      check(!w.session && w.model?.view === program, 'Invalid mount')
      const bundle = w.app.bundle
      w.session = await startProcess(
        { bundle, model: w.model, input: w.ctx.input },
        w.api,
        (value) => {
          w.commit = value
          w.revision = value.revision
          if (w.visible) dispatch('change', { id, revision: value.revision })
        },
        c.signal,
      )
      w.mountRequest = c.request
      capture.mount(c.request, id, w.api.owner.id, bundle, program)
      return { id, program, revision: w.revision }
    },
    async event({ id, ...data }, c) {
      const w = entry(id)
      check(w.api.owner === c.owner && w.session, 'Window outside grant')
      const revision = await w.session.event(data, c)
      return {
        id,
        revision,
        handler: w.commit.transition.handler,
        state: w.commit.state,
      }
    },
  })
  function key(a) {
    return a.bundle?.manifest.id ?? 'native:' + a.title
  }
  registryGrant = broker.grant(shell, 'launcher', 'registry', [
    'list',
    'launch',
    'install',
  ])
  desktopGrant = broker.grant(shell, 'desktop shell', 'desktop', [
    'openWindow',
    'focus',
    'minimize',
    'maximize',
    'setBounds',
    'close',
  ])
  uiGrant = broker.grant(shell, 'window manager', 'ui', ['mount'])
  const control = (method, id, extra = {}) =>
    broker.send(desktopGrant, method, { id, ...extra })
  return {
    key,
    install: (bundle) => broker.send(registryGrant, 'install', { bundle }),
    open: (app, input?, directory?) =>
      broker.send(registryGrant, 'launch', {
        appId: key(app),
        input,
        directory,
      }),
    event: (id, data) => broker.send(entry(id).event, 'event', { id, ...data }),
    focus: (id) => (focusId() === id ? undefined : control('focus', id)),
    control,
  }
}
