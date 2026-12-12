import './instrument'
import './files'
import { PatchSDK } from './sdk'
import { broker, connect, verify, instance } from './runtime'
import { examples } from './apps/examples'
import { requireThat as assert } from '../os/kernel'
for (const [name, code] of Object.entries(examples)) {
  let bundle: any
  new Function('PatchSDK', 'publish', code)(PatchSDK, (b) => {
    bundle = verify(b)
  })
  const api = connect(name, bundle.manifest.requires)
  const errors: string[] = []
  const a = instance(
    bundle,
    bundle.models[0],
    api,
    () => {},
    (e) => errors.push(e),
  )
  if (name === 'Counter') {
    a.turn('up')
    assert(a.env.state.count === 1, 'Counter failed')
  }
  if (name === 'Inventory') {
    a.turn('text', { value: 'Bass' })
    a.turn('add')
    assert(a.env.state.rows.length === 3, 'Add failed')
  }
  assert(!errors.length, errors.join(','))
  api.close()
}
const api = connect('check', [
  { name: 'echo', source: 'builtin:echo', rights: ['local'] },
])
const g = api.grant('echo', 'local')
const pending = api.send('echo', 'local', 42)
broker.revoke(g)
pending.then(
  () => {
    throw Error('Revocation failed')
  },
  () => {
    assert(!broker.outstanding, 'Leaked request')
    api.close()
    console.log('Packages, dependency boundary and revocation passed')
  },
)
import { compileBrush } from './brush'
import { brush } from './sdk'
const kernel = brush
  .program('Test')
  .footprint({ maxRadius: 64 })
  .pixel(({ dx, dy, math }) =>
    math.rgba(1, 0, 0, math.max(0, math.sub(1, dx.mul(dx).add(dy.mul(dy))))),
  )
  .build()
const pixel: any = new WebAssembly.Instance(
  new WebAssembly.Module(compileBrush(kernel).slice()),
).exports.pixel
for (const x of [0, 0.5, 1, 2])
  assert(pixel(x, 0)[3] === Math.max(0, 1 - x * x), 'Brush mismatch')
console.log('Brush center, falloff, edge and exterior agree')
import { paintFrame, waveform } from './frame'
let segments = 0
paintFrame(
  {
    canvas: { width: 800, height: 126 },
    beginPath() {},
    moveTo() {},
    lineTo() {
      segments++
    },
    stroke() {},
  } as any,
  waveform,
  { samples: Array(128).fill(0) },
)
assert(segments === 127, 'Incomplete scope')
