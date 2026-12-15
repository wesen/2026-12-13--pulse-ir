// Run from the repository root with Node 24. Only the Slop page capability is fake.
const assert = require('node:assert/strict')
const {
  buildSync,
} = require('../../../../../../workbench/node_modules/esbuild')
const { outputFiles } = buildSync({
  stdin: {
    contents: `
      export { registerAgent } from './workstation/agent'
      export { capture } from './workstation/capture'
      export { registerSlop } from './workstation/slop'
      export { broker, connect, listen, streamCount } from './workstation/runtime'
    `,
    resolveDir: process.cwd() + '/workbench',
    loader: 'ts',
  },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false,
  conditions: ['ctk-source'],
  nodePaths: ['workbench/node_modules'],
})
const mod = {}
new Function('require', 'module', outputFiles[0].text)(require, mod)
const { registerAgent, broker, connect, listen, streamCount } = mod.exports
const { capture, registerSlop } = mod.exports
registerSlop()
capture.enabled = true

const threads = new Map()
const connections = new Set()
const opening = Promise.withResolvers()
const finishOpen = Promise.withResolvers()
let remaining = 1
let delivered = 0
const fakeAgent = {
  limits: async () => ({ available: true, remaining }),
  list: async () =>
    [...threads.values()].map(({ key, title }) => ({ key, title })),
  async open(key, { tools, title, model, modelTier, effort }) {
    if (!threads.has(key))
      threads.set(key, {
        key,
        title,
        labels: { model, tier: modelTier, effort },
        messages: [],
      })
    const info = threads.get(key)
    const session = {
      info,
      event: null,
      history: async () => info.messages,
      on(fn) {
        session.event = fn
        return () => {
          session.event = null
        }
      },
      close() {
        assert.equal(session.event, null)
        connections.delete(session)
      },
      async send(prompt, { signal, onText, context, attachment }) {
        delivered++
        if (prompt === 'fail') throw Error('private provider text')
        assert.equal(context, 'shared')
        assert.equal(attachment, undefined)
        onText({ text: 'Use', delta: 'Use' })
        assert.deepEqual(
          tools.map((t) => t.name),
          ['eval'],
        )
        try {
          await tools[0].execute(
            { code: 'return 123' },
            {
              signal: new AbortController().signal,
              callId: 'c7',
            },
          )
        } catch (error) {
          if (signal.aborted)
            throw Object.assign(Error(), { code: 'cancelled' })
          assert.match(error.message, /declined/)
        }
        onText({ text: 'Use X', delta: ' X' })
        info.messages.push(
          { role: 'user', text: prompt },
          { role: 'assistant', text: 'Use X' },
        )
        return { text: 'Use X', truncated: false }
      },
    }
    connections.add(session)
    if (title === 'Slow') {
      opening.resolve()
      await finishOpen.promise
    }
    return session
  },
}
globalThis.claude = {
  use: async (name) =>
    name === 'slop' ? { visitor: async () => ({ guest: false }) } : fakeAgent,
}
const rights = [
  'limits',
  'signIn',
  'open',
  'list',
  'watch',
  'send',
  'stop',
  'decide',
  'close',
]
function start(app = 'local.coder', methods = rights) {
  const api = connect(app, [
    { name: 'chat', source: 'builtin:agent', rights: methods },
    { name: 'echo', source: 'builtin:echo', rights: ['local'] },
  ])
  return {
    ...api,
    chat: (method, params = {}) => api.send('chat', method, params),
  }
}

async function probe() {
  let runs = 0
  registerAgent({
    code: {
      system: 'Test',
      tool: { name: 'eval', inputSchema: {}, description: 'Test' },
      async run({ code }, { callId, ctx, attachment, setProposal }) {
        runs++
        assert.equal(code, 'return 123')
        assert.equal(attachment.file, 'private')
        setProposal({ callId })
        return broker.send(
          first.grant('echo', 'local'),
          'local',
          { callId },
          ctx,
        )
      },
    },
  })
  const first = start(),
    second = start(),
    stranger = start('local.coder:code')
  const limited = start(
    'local.coder',
    rights.filter((r) => r !== 'decide'),
  )
  const create = {
    title: 'Test',
    profile: 'code',
    model: 'Demo',
    modelTier: 'quick',
  }
  const { key } = await first.chat('open', { create })
  const reader = connect('read-only', [
    { name: 'server', source: 'builtin:actor', rights: ['listProjects'] },
  ])
  assert.throws(
    () => reader.send('server', 'saveProject', {}),
    /Permission denied/,
  )
  reader.close()
  await assert.rejects(limited.chat('open', { key }), /permissions/)
  await assert.rejects(stranger.chat('open', { key }), /Invalid agent thread/)
  assert.deepEqual(await stranger.chat('list'), [])
  await second.chat('open', { key })
  const handle = await first.chat('watch')
  const rows = [],
    late = []
  let waiting
  listen(first.owner.id, handle, (row) => {
    rows.push(row)
    if (row.pending) waiting.resolve(row)
  })
  const input = {
    key,
    prompt: 'Test',
    context: 'shared',
    attachment: { file: 'private' },
  }
  waiting = Promise.withResolvers()
  const answer = first.chat('send', input)
  const { turn } = await waiting.promise
  listen(first.owner.id, handle, (row) => late.push(row))
  assert.equal(late[0].text, 'Use')
  assert.equal(late[0].pending.code, 'return 123')
  const decision = { turn, callId: 'c7', allow: true }
  await assert.rejects(
    second.chat('decide', decision),
    /No matching local turn/,
  )
  await assert.rejects(second.chat('stop', { turn }), /No matching local turn/)
  await assert.rejects(first.chat('send', input), /already running/)
  await first.chat('decide', decision)
  assert.equal((await answer).text, 'Use X')
  await assert.rejects(first.chat('decide', decision), /No matching/)
  for (const snapshot of [rows.at(-1), late.at(-1)]) {
    assert.equal(snapshot.text, 'Use X')
    assert.equal(snapshot.phase, 'done')
    assert.deepEqual(snapshot.proposal, { callId: 'c7' })
    const id = snapshot.steps[0].requests[0]
    for (const request of [turn, id]) {
      const item = capture.items().find((row) => row.request === request)
      assert.equal(item.input.private, true)
      assert.ok(item.input.bytes > 0)
      assert.equal(item.reply.private, true)
      assert.ok(item.reply.bytes > 0)
    }
    assert.equal(
      broker.events.find((e) => e.request === id).parentRequest,
      turn,
    )
  }
  console.log(
    'Watch replay, cumulative text, single approval and delegated parent',
    turn,
  )

  waiting = Promise.withResolvers()
  const declined = first.chat('send', input)
  await first.chat('decide', {
    ...decision,
    turn: (await waiting.promise).turn,
    allow: false,
  })
  await declined
  assert.match(rows.at(-1).steps[0].error, /declined/)
  waiting = Promise.withResolvers()
  const stopped = assert.rejects(first.chat('send', input), /Stopped/)
  const cancelled = (await waiting.promise).turn
  await first.chat('stop', { turn: cancelled })
  await stopped
  assert.equal(rows.at(-1).phase, 'stopped')
  await assert.rejects(
    first.chat('decide', { ...decision, turn: cancelled }),
    /No matching/,
  )
  assert.equal(runs, 1)
  remaining = 0
  await assert.rejects(first.chat('send', input), /budget/)
  remaining = 1
  await assert.rejects(
    first.chat('send', { ...input, context: 'é'.repeat(32769) }),
    /65,536/,
  )
  assert.equal(delivered, 3)
  await assert.rejects(
    first.chat('send', { key, prompt: 'fail' }),
    /model could not complete/,
  )
  assert.doesNotMatch(rows.at(-1).error, /private provider/)
  console.log('Decline, stop, budget, UTF-8 length and sanitized errors')

  const previous = await second.chat('open', { key })
  assert.equal(previous.modelTier, 'quick')
  assert.equal(previous.history.length, 4)
  const remote = Promise.withResolvers()
  listen(second.owner.id, await second.chat('watch'), (row) => {
    if (row.history) remote.resolve(row.history)
  })
  const other = [...connections].at(-1)
  other.event({ name: 'ChatRunStarted' })
  await assert.rejects(second.chat('send', input), /already running/)
  other.info.messages.push({ role: 'assistant', text: 'Remote result' })
  other.event({ name: 'ChatRunFinished' })
  assert.equal((await remote.promise).at(-1).text, 'Remote result')
  await second.chat('close', { key })
  broker.revoke(first.grant('chat', 'watch'))
  assert.equal(streamCount(first.owner.id), 0)
  assert.equal(connections.size, 0)
  const slow = assert.rejects(
    second.chat('open', { create: { ...create, title: 'Slow' } }),
  )
  await opening.promise
  second.close()
  finishOpen.resolve()
  await slow
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(connections.size, 0)
  for (const api of [first, limited, stranger]) api.close()
  assert.equal(broker.outstanding, 0)
  console.log('Reopen, remote completion, revocation and late-open cleanup')
}

process.exitCode = 1
probe().then(
  () => {
    process.exitCode = 0
  },
  (error) => console.error(error),
)
