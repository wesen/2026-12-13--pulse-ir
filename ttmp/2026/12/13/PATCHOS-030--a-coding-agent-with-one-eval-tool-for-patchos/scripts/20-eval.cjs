// Replay fixed local examples against the minified coding worker and CTK compiler.
// Transport and broker endpoints are stubbed. No live Slop calls.
const assert = require('node:assert/strict')
const path = require('node:path')
const root = path.resolve(__dirname, '../../../../../../workbench')
const { buildSync } = require(path.join(root, 'node_modules/esbuild'))
function bundle(entry) {
  return buildSync({
    absWorkingDir: root,
    entryPoints: [entry],
    nodePaths: ['node_modules'],
    conditions: ['ctk-source'],
    bundle: true,
    minify: true,
    write: false,
    platform: 'browser',
    format: 'cjs',
    external: ['./isolation', './runtime', './files'],
  }).outputFiles[0].text
}
function load(entry) {
  const mod = {}
  new Function('module', 'require', bundle(entry))(mod, () => ({
    isolatedWorker,
    delegate,
    size: (x) => Buffer.byteLength(JSON.stringify(x)),
  }))
  return mod.exports
}
const worker = bundle('workstation/coding.worker.ts')
const { codingProfile } = load('workstation/coding.ts')
const { compileComponent } = load('workstation/jsx.ts')
const id = 'local.counter'
const project = {
  code: 'builder',
  files: { 'Counter.jsx': 'const increment = n => n + 1' },
}
const attachment = { id, name: 'Counter', project, revision: 1 }
const signal = new AbortController().signal
let proposal,
  number = 0,
  closed = 0,
  step = 0
function isolatedWorker(name, suffix) {
  assert.equal(name, 'coding')
  const forward = (target) => (data) =>
    queueMicrotask(() => target.onmessage({ data: structuredClone(data) }))
  const self = {},
    port = {
      postMessage: forward(self),
      terminate() {
        closed++
      },
    }
  self.postMessage = forward(port)
  new Function('self', worker + suffix)(self)
  return port
}
function delegate(ctx, expected) {
  return (target, method, input) => {
    assert.equal(expected[target], target)
    ctx.onRequest(++number)
    if (target === 'process' && method === 'list')
      return {
        windows: [
          { app: id, owner: 1 },
          { app: 'other', owner: 2 },
        ],
        background: [],
      }
    if (target === 'telemetry' && method === 'requests') {
      assert.equal(input.owner, 1)
      return [{ from: id, phase: 'dispatch', root: 1 }]
    }
    assert.equal(target + '.' + method, 'builder.build')
    try {
      const wire = compileComponent(input.files['Counter.jsx'])
      return {
        bundle: {
          manifest: { id },
          programs: [{ name: '@main', dialect: 'ctk-js/1', wire }],
        },
      }
    } catch (e) {
      return { diagnostic: { message: String(e) } }
    }
  }
}
function run(body) {
  return codingProfile.run(
    { code: 'const p=await os.apps.open("local.counter");' + body },
    {
      attachment,
      signal,
      ctx: { owner: { live: true }, signal },
      callId: String(++step),
      setProposal(value) {
        proposal = value
      },
    },
  )
}
async function main() {
  assert.equal(codingProfile.tool.name, 'eval')
  await run(
    'p.file("Counter.jsx").edit("n + 1","n + 2").doc(({path})=>({summary:path})); return (await p.build()).preview()',
  )
  assert.equal(proposal.preview, true)
  assert.equal(proposal.changes[0].doc.summary, 'Counter.jsx')
  assert.deepEqual(proposal.changes[0].before, ['const increment = n => n + 1'])
  assert.deepEqual(proposal.changes[0].after, ['const increment = n => n + 2'])
  const ins = JSON.parse(
    await run(
      'return (await p.bytecode()).where(r=>r.text.includes("AddSmi")).first()',
    ),
  )
  assert.ok(ins.fn && Number.isInteger(ins.offset))
  assert.equal(
    await run(
      'return (await os.inspector.requests()).from("local.counter").list(r=>r.root)',
    ),
    '[1]',
  )
  await assert.rejects(
    run('p.file("Counter.jsx").edit("n","m")'),
    /Match unique/,
  )
  await assert.rejects(run('return "x".repeat(16001)'), /Narrow the query/)
  assert.equal(
    await run('return p.file("Counter.jsx").read()'),
    'const increment = n => n + 2',
  )
  await run(
    'p.file("Counter.jsx").write("const ="); return (await p.build()).diagnostic',
  )
  assert.ok(proposal.diagnostic.message && !proposal.built && !proposal.preview)
  await assert.rejects(run('return p.bytecode()'), /Build the current draft/)
  await run(
    'p.file("Counter.jsx").edit("const =", "const increment = n => n + 2"); return (await p.build()).preview()',
  )
  assert.ok(proposal.built && proposal.preview && !proposal.diagnostic)
  assert.equal(closed, step)
  console.log({
    step,
    closed,
    instruction: ins.text,
    fn: ins.fn,
    offset: ins.offset,
  })
}
main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
