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
