import { TkError } from '@go-go-golems/compiler-toolkit'
import type { HostRuntime } from '../../compiler-toolkit/apps/js/src/browser.ts'
import { declaredParams } from '../../compiler-toolkit/apps/js/src/ir.ts'
import { bodyName, checkedName, layout, type Image } from './abi'

export type CallStats = {
  calls: number
  integer: number
  bailouts: number
  operations: number
}
export type Observation = {
  enter: (name: string) => () => void
  step: (index: number) => void
}
// Time one synchronous guest slice. The realm stack also handles re-entry
// through a host callback into a different instance. Never span an await.
let watchers = 0
let frame: { start: number; nested: number } | undefined
export function watchExecution() {
  watchers++
  return () => {
    watchers--
  }
}
let sessionId = 0

const int32 = (v: unknown) =>
  typeof v === 'number' && (v | 0) === v && !Object.is(v, -0)

// Guest values remain externrefs, including the original closure, receiver,
// promises, thrown values, and frame carried across suspension points.
export function linkHosted(
  runtime: HostRuntime,
  image: Image,
  code = new WebAssembly.Module(image.bytes as Uint8Array<ArrayBuffer>),
) {
  const module = runtime.module
  const { sites, operations } = layout(module)
  const stats = new Map<string, CallStats>()
  const entries = new Map<
    string,
    {
      body: Function
      integer?: Function
      argc: number
      cost: number
      counts: CallStats
    }
  >()
  const hooks: { observer?: Observation } = {}
  let live = true
  let fuel = 0
  let current: CallStats
  const step = (site: number) => {
    if (--fuel < 0)
      throw new TkError('Wasm execution exceeded the CTK operation budget')
    current.operations++
    hooks.observer?.step(sites[site].index)
  }
  let crossings = 0,
    activeMs = 0
  const host = {
    step(site: number) {
      crossings++
      step(site)
    },
    branch(site: number, value: unknown) {
      crossings++
      step(site)
      return Number(!!value)
    },
    testBranch(test: number, branch: number, value: unknown) {
      crossings++
      step(test)
      const { v } = sites[test]
      const result = v.op.spec.eval!([value], v.attrs, runtime)
      step(branch)
      return Number(result)
    },
    pending() {
      crossings++
      return Number(runtime.hasPending())
    },
    case(id: number, x: unknown) {
      crossings++
      return (sites[id].v.attrs.cases as unknown[]).indexOf(x)
    },
    raise: (x: unknown) => {
      crossings++
      throw x
    },
  }
  const ign = Object.fromEntries(
    [...operations].map(([signature, v]) => {
      const op = v.op.spec.eval!
      return [
        signature,
        (site: number, ...args: unknown[]) => {
          crossings++
          step(site)
          return op(args, sites[site].v.attrs, runtime)
        },
      ]
    }),
  )
  const instance = new WebAssembly.Instance(code, { host, ign })
  for (const fn of module.fns) {
    const counts = { calls: 0, integer: 0, bailouts: 0, operations: 0 }
    const body = instance.exports[bodyName(fn.name)]
    const integer = instance.exports[checkedName(fn.name)]
    if (typeof body !== 'function')
      throw Error('Missing Wasm export for ' + fn.name)
    entries.set(fn.name, {
      body,
      integer: typeof integer === 'function' ? integer : undefined,
      argc: declaredParams(fn).length,
      cost: fn.size,
      counts,
    })
    stats.set(fn.name, counts)
  }
  // Every session owns its translated module. This one boundary is used by
  // both HostRuntime.newClosure and the activation driver after await/yield.
  module.run = (name, args = []) => {
    // A settled promise can resume an abandoned activation after teardown.
    // Complete that slice without running any more application code.
    if (!live && runtime.currentAsync()) return undefined
    if (!live) throw new TkError('Closed Wasm session')
    const entry = entries.get(name)!
    const saved = current,
      remaining = fuel
    const leave = hooks.observer?.enter(name)
    fuel = runtime.fuel
    current = entry.counts
    current.calls++
    const parent = frame
    const timed = watchers
      ? (frame = { start: performance.now(), nested: 0 })
      : undefined
    try {
      if (entry.integer && !hooks.observer && entry.cost <= fuel) {
        const actual = args.slice(2, 2 + entry.argc)
        if (actual.every(int32)) {
          try {
            const result = entry.integer(...actual)
            current.integer++
            return result
          } catch (e) {
            // Only CTK's effect-free i32 leaf is eligible for re-entry.
            if (!(e instanceof WebAssembly.RuntimeError)) throw e
            current.bailouts++
          }
        }
      }
      return entry.body(...args)
    } finally {
      if (timed) {
        const elapsed = performance.now() - timed.start
        activeMs += elapsed - timed.nested
        frame = parent
        if (parent) parent.nested += elapsed
      }
      leave?.()
      current = saved
      fuel = remaining
    }
  }
  return {
    id: ++sessionId,
    image,
    stats,
    get activeMs() {
      return activeMs
    },
    get memory() {
      const memory = instance.exports.memory
      return memory instanceof WebAssembly.Memory ? memory : undefined
    },
    get crossings() {
      return crossings
    },
    hooks,
    close() {
      live = false
      entries.clear()
      hooks.observer = undefined
    },
  }
}
export type HostedSession = ReturnType<typeof linkHosted>
