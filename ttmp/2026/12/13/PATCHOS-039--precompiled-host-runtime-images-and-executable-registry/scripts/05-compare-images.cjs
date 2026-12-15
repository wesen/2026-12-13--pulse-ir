// From workbench, pipe the earlier static HTML to this script on stdin.
// Compare the actual uncompressed assets, independently of the compiler cache key.
const fs = require('node:fs')
const { createHash } = require('node:crypto')
const assert = require('node:assert/strict')
const { unpack, unpackText } = require('node:module').createRequire(
  process.cwd() + '/package.json',
)('@go-go-golems/ctk-workbench')
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
async function read(bytes) {
  const html = bytes.toString('utf8')
  const blob = (id) =>
    html.split('id="blob-' + id + '">')[1].split('</script>')[0]
  const { compilerId, packages } = JSON.parse(await unpackText(blob('catalog')))
  const images = new Map()
  for (const { title, bundle, headers } of packages) {
    for (const [name, h] of Object.entries(headers)) {
      const wasm = await unpack(blob(h.key))
      const host = await unpackText(blob('host-' + h.key))
      assert.equal(hash(wasm), h.bytesHash)
      assert.equal(hash(host), h.hostHash)
      images.set(bundle.manifest.id + '/' + name, {
        title,
        wasm: hash(wasm),
        host: hash(host),
        wire: h.wireHash,
        bytes: wasm.length,
      })
    }
  }
  return {
    html: { bytes: bytes.length, sha256: hash(bytes), compilerId },
    images,
  }
}
async function main() {
  const old = await read(fs.readFileSync(0))
  const next = await read(fs.readFileSync('workstation/dist/patchos.html'))
  assert.deepEqual(
    [...old.images.keys()].sort(),
    [...next.images.keys()].sort(),
  )
  const rows = [...next.images].map(([id, after]) => {
    const before = old.images.get(id)
    const changed = ['wasm', 'host', 'wire'].filter(
      (field) => before[field] !== after[field],
    )
    return { id, changed, before, after }
  })
  process.stdout.write(
    JSON.stringify({ before: old.html, after: next.html, rows }, null, 2) +
      '\n',
  )
}
main()
