import { service, stream, expose, broker } from './runtime'
import { capture } from './capture'
import { source } from '../os/host'
import { instruments, releaseAudio } from './instrument'

export function supervision({
  windows,
  active,
  bundles,
  release,
  openByTitle,
}) {
  let sources: Promise<any> | undefined
  service('telemetry', {
    sources: () => (sources ??= source('sources').then(JSON.parse)),
    watch: stream('telemetry', 'watch', (_, notify) => {
      let last, packages, programs
      const sample = () => {
        const current = [...bundles.values()]
        if (
          !last ||
          current.length !== last.length ||
          current.some((b, i) => b !== last[i])
        ) {
          last = current
          packages = structuredClone(current)
          programs = packages.flatMap((b) => b.programs)
        }
        notify({
          ...structuredClone({
            enabled: capture.enabled,
            windows: windows(),
            messages: capture.items(),
            events: broker.events.filter(
              (row) =>
                row.to !== 'telemetry' &&
                !(row.to === 'ui' && row.method === 'inspect'),
            ),
            instruments: instruments(),
            grants: broker.grants.map((g) => ({
              owner: g.owner.id,
              from: g.from,
              to: g.to,
              methods: g.methods,
              valid: broker.valid(g),
              id: g.id,
            })),
          }),
          programs,
          packages,
        })
      }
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

  expose('telemetry')
  expose('process')
}
