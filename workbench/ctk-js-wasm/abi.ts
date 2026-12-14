import type { AnyValue } from '@go-go-golems/compiler-toolkit'
import type { HostRuntime } from '../../compiler-toolkit/apps/js/src/browser.ts'

export type IgnModule = HostRuntime['module']
export type IgnFn = IgnModule['fns'][number]
export type Image = {
  bytes: Uint8Array
  integers: string[]
  refusals: Record<string, string>
  functions: number
  imports: number
  sites: number
}
export type ListingRow = {
  ignLine?: number
  ignLines?: number[]
  text: string
  offset?: number
  refs?: string[]
}
export type CompilerTrace = {
  bytes: Uint8Array
  imports: number
  functions: number
  reason?: string
  variants: {
    name: string
    locals: number
    stages: { dialect: string; name: string; rows?: ListingRow[] }[]
    instructions: ListingRow[]
  }[]
  timings: { name: string; ms: number; runs: number }[]
}
export const bodyName = (name: string) => 'js:' + name
export const checkedName = (name: string) => 'i32:' + name

// A single typed import for each operation signature. Each call has a
// constant index into the original, verified program's site attributes.
export function signature(v: AnyValue) {
  return v.kind + '.' + v.args.length
}
export function layout(module: IgnModule) {
  const sites: { v: AnyValue; index: number }[] = []
  const ids = new Map<AnyValue, number>()
  const operations = new Map<string, AnyValue>()
  for (const f of module.fns) {
    let index = 0
    for (const block of f.blocks)
      for (const v of block.values()) {
        if (v.kind === 'arg') continue
        ids.set(v, sites.length)
        sites.push({ v, index: index++ })
        if (!v.op.terminator) {
          if (!v.op.spec.eval) throw Error('No host operation for ' + v.kind)
          operations.set(signature(v), v)
        }
      }
  }
  return { sites, ids, operations }
}
