import { presets } from '../presets'
console.log('Pulse bank', presets.length)
import { Kernel, empty, requireThat } from './kernel'
async function kernelTest() {
  const k = new Kernel(),
    o = k.owner()
  let hits = 0
  k.endpoint('test', { Ping: { check: empty, run: () => ++hits } })
  const g = k.grant(o, 'a', 'test', ['Ping']),
    d = k.grant(o, 'b', 'test', ['Ping'], g)
  const denied = async (p: Promise<any>) =>
    p.then(
      () => false,
      () => true,
    )
  requireThat(await denied(k.send({ ...g }, 'Ping', null)), 'Forged grant')
  requireThat((await k.send(d, 'Ping', null)) === 1, 'Missing reply')
  const queued = k.send(d, 'Ping', null)
  k.revoke(g)
  requireThat(
    (await denied(queued)) && hits === 1 && !k.outstanding,
    'Revoked job ran',
  )
  k.destroy(o)
  console.log(
    'Kernel',
    hits,
    'effects,',
    k.events.length,
    'events,',
    k.outstanding,
    'pending',
  )
}
kernelTest()
import { controls, verifyUI } from './ui'
const ui = verifyUI(controls)
const counter = ui.turn('Count', 0)
requireThat(
  counter.state.count === 1 && counter.out[0][0] === 'Ping',
  'Counter',
)
function rejects(fn: Function) {
  try {
    fn()
  } catch {
    return
  }
  throw Error('Expected rejection')
}
rejects(() => verifyUI(controls.replace('Ping', 'Install')))
console.log('Event', counter)
async function installed() {
  const k = new Kernel(),
    o = k.owner()
  k.endpoint('Counter', { Ping: { check: empty, run: () => 1 } })
  const g = k.grant(o, 'UI', 'Counter', ['Ping'])
  const [method, payload] = counter.out[0]
  requireThat((await k.send(g, method, payload)) === 1, 'Event routing')
  k.destroy(o)
  console.log('Counter reply', k.events.at(-1)?.phase)
}
installed()
import { Voice } from './voice'
import { installCTK } from '../pulse/src/ctk.mjs'
async function voices() {
  const k = new Kernel(),
    owner = k.owner()
  let release
  const v = new Voice(
    k,
    async () => new Promise((res) => (release = res)),
    '',
    () => {},
  )
  const g = k.grant(owner, 'Synth', 'Audio', ['Prepare', 'Stop'])
  const p = k
    .send(g, 'Prepare', {
      wire: '{}',
      revision: 1,
      tone: 0.2,
      plan: { events: [null], division: '1/8', bpm: 120 },
    })
    .then(
      () => false,
      () => true,
    )
  await k.send(g, 'Stop', null)
  release({})
  requireThat((await p) && !v.staged && !v.live, 'Late install')
  for (const preset of presets.filter((x) =>
    ['Gain / 1', 'Average / 4'].includes(x.name),
  )) {
    const a = installCTK(JSON.stringify(preset.program))
    const instance = new WebAssembly.Instance(a.module, {})
    ;(instance.exports.process as Function)()
    console.log(preset.name, a.bytes.length)
  }
  rejects(() => installCTK('{}'))
  console.log('Stop discarded late candidate')
}
voices()
