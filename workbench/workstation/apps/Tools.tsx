import { useEffect, useState, useRef } from 'react'
import { association } from './Files'
export function Terminal({ ctx }) {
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
      const result = await ctx.workflow(
        { ...ctx, openFile: (n) => ctx.open(association(n), n) },
        input,
        a.signal,
        (n) => say(n + ' rows scanned'),
      )
      if (!a.signal.aborted) {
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
        {ctx
          .inspect()
          .programs.filter((p) => p.dialect === 'pipe/1')
          .map((p, i) => (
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
      <pre className="fill console">
        {wire
          ? JSON.stringify(data.plan, null, 2)
          : data.rows
              .map((x) =>
                typeof x === 'string' ? x : JSON.stringify(x, null, 2),
              )
              .join('\n')}
      </pre>
      <output>{status}</output>
    </div>
  )
}
export function Inspector({ ctx }) {
  const [tab, select] = useState('Requests'),
    [root, filter] = useState<number>(),
    [snapshot, set] = useState(ctx.inspect),
    [paused, pause] = useState(false)
  useEffect(() => {
    if (paused) return
    const timer = setInterval(() => set(ctx.inspect()), 500)
    return () => clearInterval(timer)
  }, [paused])
  const rows = snapshot.events.filter((r) => !root || root === r.root)
  const counts = ctx.summarize(rows)
  return (
    <div className="page">
      <div className="bar">
        {['Requests', 'Permissions', 'Audio', 'Programs'].map((k) => (
          <button
            key={k}
            onClick={() => select(k)}
            className={tab === k ? 'primary' : ''}
          >
            {k}
          </button>
        ))}
        <i />
        <button onClick={() => pause(!paused)}>
          {paused ? 'Resume' : 'Pause'}
        </button>
      </div>
      <div className="fill monitor">
        {tab === 'Requests' ? (
          <>
            <div className="bar">
              <strong>
                {counts.calls} replies · {counts.failed} denied
              </strong>
              <i />
              <button disabled={!root} onClick={() => filter(undefined)}>
                {root ? 'Clear root ' + root : 'Select a row to trace'}
              </button>
            </div>
            <table>
              <thead>
                <tr>
                  {[
                    '#',
                    'Root',
                    'Request',
                    'From',
                    'To',
                    'Method',
                    'Phase',
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows
                  .slice()
                  .reverse()
                  .map((r) => (
                    <tr key={r.seq} onClick={() => filter(r.root)}>
                      {[
                        r.seq,
                        r.root,
                        r.request,
                        r.from,
                        r.to,
                        r.method,
                        r.phase,
                      ].map((v, i) => (
                        <td key={i}>{v}</td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </>
        ) : tab === 'Permissions' ? (
          snapshot.grants.map((g) => (
            <div className="bar" key={g.id}>
              <b>
                {g.from} → {g.to}
              </b>
              <small>{g.methods.join(' · ')}</small>
              <i />
              <button
                disabled={!g.valid}
                onClick={() => {
                  ctx.revoke(g.id)
                  set(ctx.inspect())
                }}
              >
                {g.valid ? 'Revoke' : 'Revoked'}
              </button>
            </div>
          ))
        ) : tab === 'Audio' ? (
          <pre>{JSON.stringify(snapshot.instruments, null, 2)}</pre>
        ) : (
          snapshot.programs.map((p, i) => (
            <details key={i}>
              <summary>
                {p.dialect} / {p.name}
              </summary>
              <pre>{JSON.stringify(p, null, 2)}</pre>
            </details>
          ))
        )}
      </div>
      <output>
        Kernel history · {snapshot.events.length} events · payloads excluded
      </output>
    </div>
  )
}
