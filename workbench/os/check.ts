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
