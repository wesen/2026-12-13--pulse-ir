import { instrText, encode, emitModule } from '@go-go-golems/ctk-backend/wasm'
import { profileMid, readProfile } from '@go-go-golems/ctk-mid'
import { lowerToMid } from './pulse/src/ctk.mjs'

export type Row = {
  id: number
  stage: string
  fn: string
  block: string
  ref: string
  text: string
  op: string
  site?: string
  origins: number[]
  inputs: number[]
  users: number[]
  history: string[]
  region?: string
  callee?: string
}
export type Control = {
  name: string
  slot?: string
  value: number | string
  min?: number
  max?: number
  step?: number
  choices?: (number | string)[]
  unit?: string
  doc?: string
  base?: number
  log?: boolean
  smoothing?: number
}
export type Site = {
  lines: number[]
  cols: number[]
  label?: string
  doc?: string
  path?: string
  watch?: boolean
}
export type Report = {
  rows: Row[]
  blocks: Record<string, { name: string; succs: string[] }[]>
  work: number
  stateBytes: number
  wasmBytes: number
  analysisSteps: number
  compileMs: number
  regions: any[]
  accesses: any[]
  initial: any[]
  watches: any[]
  controls: Control[]
  exports: string[]
  signatures: string[]
}
export function inspect(a: any, controls: Control[], meta: any = {}): Report {
  const { verified: v, source, mid, emitted, bytes } = a
  const ids = new Map(),
    rows: Row[] = [],
    blocks: Report['blocks'] = {}
  function origins(values: any[]) {
    const pending = [...values],
      seen = new Set(),
      out = new Set<number>()
    while (pending.length) {
      const x = pending.pop()
      if (seen.has(x)) continue
      seen.add(x)
      if (ids.has(x)) out.add(ids.get(x))
      else pending.push(...x.origin())
    }
    return [...out]
  }
  for (const [stage, mod] of [
    ['Pulse', source],
    ['Mid', mid],
  ] as const) {
    for (const fn of mod.fns) {
      blocks[stage + '/' + fn.name] = fn.blocks.map((b) => ({
        name: b.name,
        succs: b.succs.map((s) => s.name),
      }))
      for (const [block, values] of [
        ['params', fn.params],
        ...fn.blocks.map((b) => [b.name, b.values()]),
      ]) {
        for (const x of values) {
          if (ids.has(x)) continue
          const id = rows.length
          ids.set(x, id)
          const from = origins(x.origin())
          rows.push({
            id,
            stage,
            fn: fn.name,
            block,
            ref: x.ref,
            text: String(x),
            op: x.kind,
            site: x.loc?.where ?? rows[from[0]]?.site,
            origins: from,
            inputs: [],
            users: [],
            history: x.history(),
            region: x.attrs.region,
            callee: x.attrs.callee,
          })
        }
      }
    }
  }
  for (const [x, id] of ids) {
    rows[id].inputs = x.args.map((a) => ids.get(a)).filter(Number.isInteger)
    for (const i of rows[id].inputs) rows[i].users.push(id)
  }
  for (const f of emitted.funcs) {
    f.body.forEach((ins, i) => {
      const from = origins(f.contributors[i])
      rows.push({
        id: rows.length,
        stage: 'Wasm',
        fn: f.name,
        block: '',
        ref: String(i),
        text: instrText(ins),
        op: ins.op,
        site: rows[from[0]]?.site,
        origins: from,
        inputs: [],
        users: [],
        history: [],
      })
    })
  }
  const bindings = controls.map((c) => {
    if (!c.slot) return c
    const r = v.regions.find((r) => r.name === c.slot)
    if (
      !r ||
      r.mode !== 'rw' ||
      r.length !== 1 ||
      r.type !== 'f32' ||
      r.base < 1024 ||
      r.base + 4 > 1024 + v.stateBytes ||
      !Number.isFinite(c.value)
    )
      throw Error('Invalid control ' + c.name)
    return { ...c, base: r.base }
  })
  if (
    new Set(bindings.filter((c) => c.slot).map((c) => c.base)).size !==
    bindings.filter((c) => c.slot).length
  )
    throw Error('Duplicate control binding')
  function resolve(slots = []) {
    return slots.map((s) => {
      const region = v.regions.find((r) => r.mode === 'rw' && r.name === s.slot)
      if (!region) throw Error('Unknown state slot')
      return { ...s, base: region.base, type: region.type }
    })
  }
  const m = emitted.module
  return {
    rows,
    blocks,
    controls: bindings,
    initial: resolve(meta.initial),
    watches: resolve(meta.watches),
    work: v.work,
    stateBytes: v.stateBytes,
    analysisSteps: v.analysisSteps,
    regions: v.regions,
    accesses: v.accesses,
    wasmBytes: bytes.length,
    compileMs: 0,
    exports: m.exports.map((e) => e.name),
    signatures: emitted.funcs.map((f, i) => {
      const t = m.types[m.funcs[i]]
      return (
        f.name +
        '(' +
        t.params.join(', ') +
        ') → ' +
        (t.results.join(', ') || 'unit') +
        ' · ' +
        f.locals.length +
        ' locals'
      )
    }),
  }
}

export function measure(
  a: any,
  report: Report,
  { samples, rate, values, profile },
) {
  let module = a.module,
    layout
  if (profile) {
    const { ir, shell } = lowerToMid(a.verified)
    layout = profileMid(ir, shell, { mode: 'blocks' })
    module = new WebAssembly.Module(encode(emitModule(shell, ir).module))
  }
  const { memory, process: run } = new WebAssembly.Instance(module, {})
    .exports as any
  const mem = new Float32Array(memory.buffer),
    input = mem.subarray(0, 128),
    output = mem.subarray(128, 256)
  const controls = report.controls
    .filter((c) => c.base != null)
    .map((c) => [c.base! / 4, values[c.name] ?? c.value] as const)
  const blocks = Math.floor(samples.length / 128)
  if (!blocks) throw Error('Choose at least one block of audio')
  let peak = 0,
    sum = 0,
    clips = 0,
    invalid = 0
  const rendered = new Float32Array(blocks * 128)
  function loop() {
    for (let b = 0; b < blocks; b++) {
      input.set(samples.subarray(b * 128, b * 128 + 128))
      output.fill(0)
      for (const [index, value] of controls) mem[index] = Number(value)
      run()
      rendered.set(output, b * 128)
    }
  }
  const initialize = () => {
    for (const slot of report.initial) {
      const view = slot.type === 'u32' ? new Uint32Array(memory.buffer) : mem
      view[slot.base / 4] = slot.value
    }
  }
  initialize()
  if (!profile) {
    loop()
    mem.fill(0)
    initialize()
  }
  const start = performance.now()
  loop()
  const ms = performance.now() - start
  for (const x of rendered) {
    if (!Number.isFinite(x)) {
      invalid++
      continue
    }
    peak = Math.max(peak, Math.abs(x))
    sum += x * x
    if (Math.abs(x) > 1) clips++
  }
  return {
    rate,
    blocks,
    ms,
    values,
    peak,
    clips,
    invalid,
    watches: report.watches.map((w) => [
      w.label,
      (w.type === 'u32' ? new Uint32Array(memory.buffer) : mem)[w.base / 4],
    ]),
    rms: Math.sqrt(sum / rendered.length),
    profile: layout
      ? readProfile(
          layout,
          new Uint8Array(memory.buffer, layout.base, layout.bytes),
        )
      : null,
  }
}
