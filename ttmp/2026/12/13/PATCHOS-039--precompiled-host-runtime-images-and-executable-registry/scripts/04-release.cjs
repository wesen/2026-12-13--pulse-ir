// Read-only verification from repo root, after slop push. No grants or store data are queried.
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const { createHash } = require('node:crypto')
const assert = require('node:assert/strict')
const releases = []
for (const [server, folder, app] of [
  ['f', 'workstation-live', 'patchos-live'],
  ['yolo', 'workstation-slop', 'patchos-app'],
]) {
  const slop = (...args) =>
    JSON.parse(
      execFileSync('slop', ['--server', server, ...args, '-o', 'json'], {
        encoding: 'utf8',
      }),
    )
  const status = slop('app', 'status', 'patchos')
  assert.equal(status.broken, '')
  assert.equal(status.app, app)
  assert.equal(status.manifest.live, server === 'f')
  const files = slop('files', 'ls', app)
  const dir = 'workbench/dist/' + folder + '/'
  assert.deepEqual(files.map((r) => r.path).sort(), fs.readdirSync(dir).sort())
  for (const file of files) {
    const bytes = fs.readFileSync(dir + file.path)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256)
  }
  releases.push({
    server,
    app,
    ref: status.ref,
    snapshot: status.n,
    live: status.manifest.live,
    files,
  })
}
fs.writeFileSync(
  __dirname + '/../sources/releases.json',
  JSON.stringify(releases, null, 2) + '\n',
)
console.log(
  releases.map((r) => [
    r.server,
    r.snapshot,
    r.files.find((f) => f.path === 'patchos.html').sha256,
  ]),
)
