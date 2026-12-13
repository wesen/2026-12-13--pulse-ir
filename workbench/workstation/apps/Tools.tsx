import { Code } from './Data'
import { useEffect, useState, useRef } from 'react'
import { association } from './Widgets'
export function Terminal({ ctx }) {
  const [programs, list] = useState<any[]>([])
  useEffect(() => {
    ctx
      .call('registry', 'programs', { dialect: 'pipe/1' })
      .then(list)
      .catch(ctx.error)
  }, [])
  const [text, edit] = useState('ls | name "Welcome"'),
    [data, set] = useState<any>({ rows: [] }),
    [status, say] = useState('Type help for commands'),
    [wire, toggle] = useState(false)
  const running = useRef<AbortController | null>(null)
  const [history, save] = useState<string[]>([]),
    index = useRef(0)
  useEffect(() => () => running.current?.abort(), [])
  async function run(input) {
    running.current?.abort()
    const a = (running.current = new AbortController())
    if (typeof input === 'string') {
      save([...history, input])
      index.current = history.length + 1
    }
    say('Running')
    try {
      const result = await ctx.call('workflow', 'run', { input })
      if (!a.signal.aborted) {
        if (result.open) ctx.open(association(result.open), result.open)
        set(result)
        say(result.rows.length + ' records')
        toggle(false)
      }
    } catch (e) {
      if (!a.signal.aborted) say(String(e))
    }
  }
  return (
    <div className="page">
      <form
        className="bar"
        onSubmit={(e) => {
          e.preventDefault()
          run(text)
        }}
      >
        <strong>❯</strong>
        <input
          style={{ flex: 1, fontFamily: 'monospace' }}
          aria-label="Command"
          value={text}
          onChange={(e) => edit(e.target.value)}
          onKeyDown={(e) => {
            if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return
            e.preventDefault()
            index.current = Math.max(
              0,
              Math.min(
                history.length,
                index.current + (e.key === 'ArrowUp' ? -1 : 1),
              ),
            )
            edit(history[index.current] ?? '')
          }}
        />
        <button className="primary">Run</button>
        <button
          type="button"
          onClick={() => {
            running.current?.abort()
            ctx.call('workflow', 'cancel', {}).catch(ctx.error)
            say('Cancelled')
          }}
        >
          Cancel
        </button>
      </form>
      <div className="bar">
        {['help', 'ls', 'services'].map((k) => (
          <button
            key={k}
            onClick={() => {
              edit(k)
              run(k)
            }}
          >
            {k}
          </button>
        ))}
        {programs.map((p, i) => (
          <button key={i} onClick={() => run(p)}>
            {p.name}
          </button>
        ))}
        <i />
        <button disabled={!data.plan} onClick={() => toggle(!wire)}>
          {wire ? 'Output' : 'Plan'}
        </button>
        <button
          onClick={() =>
            ctx.download('results.json', JSON.stringify(data.rows))
          }
        >
          Export
        </button>
      </div>
      <div className="fill console">
        {!wire && data.rows.every((x) => typeof x === 'string') ? (
          <pre>{data.rows.join('\n')}</pre>
        ) : (
          <Code value={wire ? data.plan : data.rows} />
        )}
      </div>
      <output>{status}</output>
    </div>
  )
}
