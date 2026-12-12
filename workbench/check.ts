import { presets } from './presets.ts'
import { installCTK } from './pulse/src/ctk.mjs'
import { interpret, instantiate } from './pulse/src/runtime.mjs'
for (const { name, program } of presets) {
  const { verified: v, module, bytes } = installCTK(JSON.stringify(program))
  const ref = interpret(v),
    wasm = instantiate(v, module)
  // Cross the longest buffer wrap (512 samples) and read past it.
  for (let b = 0; b < 5; b++) {
    const input = Float32Array.from({ length: 128 }, (_, i) =>
      Math.sin((i + b * 128) / 13),
    )
    const expected = ref.process(input),
      actual = wasm.process(input)
    if (actual.some((x, i) => x !== expected[i]))
      throw Error(name + ' mismatch in block ' + b)
  }
  console.log(name, v.work, v.stateBytes, bytes.length)
}
import { inspect, measure } from './inspection'
for (const preset of [
  presets[0],
  presets.find((x) => x.name === 'Batch / 512')!,
]) {
  const a = installCTK(JSON.stringify(preset.program))
  const report = inspect(a, [])
  const mul = report.rows.find((r) => r.stage === 'Wasm' && r.op === 'f32.mul')!
  if (report.rows[mul.origins[0]].op !== 'f32.mul')
    throw Error('lost mid origin')
  if (!mul.site) throw Error('lost multiply')
  const result = measure(a, report, {
    samples: new Float32Array(512),
    rate: 48000,
    profile: true,
    values: {},
  })
  if (result.profile?.functions.find((f) => f.name === 'step')?.calls !== 512)
    throw Error('wrong step count')
}
