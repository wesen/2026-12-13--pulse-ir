import { presets } from 'pulse-app/presets.ts'
import { installCTK, lowerToMid } from 'pulse-app/pulse/src/ctk.mjs'
import { profileMid, readProfile } from '@go-go-golems/ctk-mid'
import {
  emitModule,
  emitTree,
  instrText,
  encode,
} from '@go-go-golems/ctk-backend/wasm'
import { cfgSvg, highlight } from '@go-go-golems/ctk-workbench/page'

for (const name of ['Comb / metal', 'Batch / 512']) {
  const { program } = presets.find((p) => p.name === name)!
  const { verified, source, mid, bytes, emitted } = installCTK(
    JSON.stringify(program),
  )
  console.log(
    name,
    bytes.length,
    'bytes',
    'pipeline locs?',
    !!emitted.funcs[0].locs,
  )
  const rows = [],
    wasm = []
  const example = { name, rows, wasm, cfg: '' }
  examples.push(example)
  for (const mod of [source, mid])
    for (const fn of mod.fns) {
      const vs = fn.blocks.flatMap((b) => b.values())
      if (fn.name === 'step') {
        for (const b of fn.blocks)
          for (const v of b.values()) {
            const root = mod === source ? v : v.origin()[0]
            rows.push({
              stage: mod === source ? 'Pulse' : 'Mid',
              ref: v.ref,
              block: b.name,
              loc: root?.loc?.where,
              op: v.kind,
              args: v.args.map((a) => a.ref),
              uses: v.uses.map((u) => u.ref),
              html: highlight(String(v), 'ir'),
            })
          }
      }
      const echo = vs.find((v) => v.ref === '%echo')
      console.log(
        fn.name,
        fn.blocks.length,
        'blocks',
        vs.length,
        'values',
        vs.filter((v) => v.origin().length).length,
        'with origin',
      )
      if (echo)
        console.log(
          'echo',
          String(echo),
          echo.args.map((a) => a.ref),
          echo.uses.map((u) => u.ref),
          echo.trace().toString(),
        )
      if (fn.blocks.length > 1 || (mod === source && fn.name === 'step')) {
        const blocks = [],
          lines = [{ text: fn.name }]
        for (const b of fn.blocks) {
          blocks.push({
            name: b.name,
            line: lines.length,
            succs: b.succs.map((s) => s.name),
          })
          lines.push(
            { text: b.name },
            ...b.values().map((v) => ({ text: String(v), ref: v.ref })),
          )
        }
        lines.push({ text: '}' })
        const svg = cfgSvg({ fn: fn.name, ir: 'probe', lines, blocks }, null)
        if (mod === source && fn.name === 'step') example.cfg = svg
        console.log('SVG rows with refs', svg.split('data-ref=').length - 1)
      }
    }
  const { ir, shell } = lowerToMid(verified)
  const result = emitModule(shell, ir, { keepTree: true })
  for (const f of result.funcs) {
    const { body, locs } = emitTree(f.name, f.tree)
    if (f.name === 'step')
      body.forEach((ins, i) =>
        wasm.push({
          stage: 'Wasm',
          ref: String(i),
          loc: locs[i]?.where,
          html: highlight(instrText(ins), 'wat'),
        }),
      )
    console.log(
      f.name,
      'mapped',
      locs.filter(Boolean).length,
      'of',
      body.length,
    )
    body.forEach((ins, j) => {
      if (ins.op === 'f32.mul') console.log(j, instrText(ins), locs[j])
    })
  }
  const prof = lowerToMid(verified)
  const layout = profileMid(prof.ir, prof.shell, { mode: 'blocks' })
  const binary = encode(emitModule(prof.shell, prof.ir).module)
  const { memory, process } = new WebAssembly.Instance(
    new WebAssembly.Module(binary),
    {},
  ).exports
  for (let i = 0; i < 4; i++) process()
  const report = readProfile(
    layout,
    new Uint8Array(memory.buffer, layout.base, layout.bytes),
  )
  console.log(
    memory.buffer.byteLength,
    report.functions.map((f) => [f.name, f.calls]),
    report.blocks.map((b) => [b.block, b.count]),
  )
}
