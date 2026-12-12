import { policy, type RecordRow } from '../os/kernel'
import { broker, size } from './runtime'
export interface Exchange {
  request: number
  from: string
  to: string
  method: string
  owner: number
  handler: string
  root: number
  start: number
  elapsed?: number
  input?: any
  reply?: any
  phase: string
  previous?: number
}
const history = new Map<number, Exchange>()
const encoder = new TextEncoder()
let used = 0
// Keep at most one maximum-size package worth of diagnostics, independent of the event log.
const capacity = 2 * 1024 * 1024
function preview(v) {
  const text = JSON.stringify(v, (key, value) => {
    if (value instanceof Blob) return { type: value.type, size: value.size }
    if (ArrayBuffer.isView(value))
      return { type: value.constructor.name, byteLength: value.byteLength }
    return value
  })
  if (text === undefined) return null
  const n = encoder.encode(text).length
  return n > policy.wire
    ? { omitted: n, reason: 'Larger than one program' }
    : JSON.parse(text)
}
export const capture = {
  enabled: false,
  items: () => [...history.values()],
  clear() {
    history.clear()
    used = 0
  },
  toggle() {
    capture.enabled = !capture.enabled
  },
}
broker.trace = (row: RecordRow, value, handler) => {
  if (
    !capture.enabled ||
    row.to === 'telemetry' ||
    (row.to === 'ui' && row.method === 'inspect')
  )
    return
  const { request, from, to, owner, root, phase, method } = row
  if (phase === 'dispatch') {
    const previous = [...history.values()]
      .reverse()
      .find((x) => x.owner === owner && x.to === to && x.method === method)
    const item = {
      request,
      from,
      to,
      owner,
      handler,
      root,
      method,
      phase,
      start: performance.now(),
      input: preview(value),
      previous: previous?.request,
    }
    used += size(item)
    history.set(request, item)
  } else {
    const prior = history.get(request)
    if (!prior) return
    const next = {
      ...prior,
      phase,
      reply: preview(value),
      elapsed: performance.now() - prior.start,
    }
    used += size(next) - size(prior)
    history.set(request, next)
  }
  while (history.size && (used > capacity || history.size > policy.history)) {
    const [key, item] = history.entries().next().value!
    used -= size(item)
    history.delete(key)
  }
}
export function changes(a, b) {
  const out: any[] = []
  function visit(a, b, path) {
    if (a === b) return
    if (
      a &&
      b &&
      typeof a === 'object' &&
      typeof b === 'object' &&
      Array.isArray(a) === Array.isArray(b)
    ) {
      for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
        visit(
          Object.hasOwn(a, key) ? a[key] : undefined,
          Object.hasOwn(b, key) ? b[key] : undefined,
          path + (Array.isArray(b) ? '[' + key + ']' : '.' + key),
        )
      }
    } else out.push({ path, before: a, after: b })
  }
  visit(a, b, '$')
  return out
}
