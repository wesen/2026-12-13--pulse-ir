import { useState, useEffect } from 'react'
import { Code } from './Data'
import { InstructionText } from '../../Trace'

function instruction(node) {
  const operands = node.inputs.map((id) => '%' + id)
  if (node.field !== undefined) operands.unshift(JSON.stringify(node.field))
  if (node.op === 'constant') operands.push(JSON.stringify(node.value))
  const opcode = 'ui.' + (node.operation ?? node.op)
  return operands.length
    ? opcode.padEnd(16) + ' ' + operands.join(', ')
    : opcode
}

function ExpressionListing({ graphs }) {
  const [program, filter] = useState('')
  const [focus, pick] = useState<{ program: string; id: number }>()
  return (
    <div className="ir expression-listing page fill">
      <div className="bar">
        <select
          aria-label="CTK program"
          value={program}
          onChange={(e) => {
            filter(e.target.value)
            pick(undefined)
          }}
        >
          <option value="">All programs</option>
          {graphs.map((g) => (
            <option key={g.name}>{g.name}</option>
          ))}
        </select>
        <small>Click an instruction to highlight its inputs and uses.</small>
      </div>
      <div className="rows fill">
        {graphs
          .filter((g) => !program || program === g.name)
          .map((g) => {
            const active =
              focus && focus.program === g.name ? g.nodes[focus.id] : undefined
            return (
              <div key={g.name}>
                <div className="blockLabel">
                  {g.name}
                  <small>{g.nodes.length} ops</small>
                </div>
                {g.nodes.map((n) => {
                  const linked =
                    active &&
                    (active.inputs.includes(n.id) ||
                      n.inputs.includes(active.id))
                  return (
                    <button
                      key={n.id}
                      aria-pressed={n === active}
                      className={
                        n === active ? 'selected' : linked ? 'linked' : ''
                      }
                      onClick={() =>
                        pick(
                          n === active
                            ? undefined
                            : { program: g.name, id: n.id },
                        )
                      }
                    >
                      <span className="result-id">%{n.id}</span>
                      <span className="result-type">{n.type}</span>
                      <span>=</span>
                      <InstructionText text={instruction(n)} />
                    </button>
                  )
                })}
                {!g.nodes.length && (
                  <small className="empty-program">No expressions</small>
                )}
              </div>
            )
          })}
      </div>
    </div>
  )
}

export function Live({ ctx, windows }) {
  const [chosen, pick] = useState<number>(ctx.input?.window),
    [tab, select] = useState('State'),
    [format, setFormat] = useState('Listing'),
    [data, set] = useState<any>(),
    [error, note] = useState('')
  const current =
    windows.find((w) => w.id === chosen) ??
    windows.find((w) => w.renderer === 'view/1') ??
    windows[0]
  useEffect(() => {
    let live = true
    if (current)
      ctx
        .call('ui', 'inspect', { id: current.id })
        .then((row) => {
          if (live) {
            set(row)
            note('')
          }
        })
        .catch((e) => {
          if (live) note(String(e))
        })
    return () => {
      live = false
    }
  }, [current?.id, current?.revision])
  return (
    <div className="programs fill">
      <div className="program-list">
        <small>RUNNING WINDOWS</small>
        {windows.map((w) => (
          <button
            key={w.id}
            className={w === current ? 'primary' : ''}
            onClick={() => pick(w.id)}
          >
            #{w.id} {w.title}
            <br />
            <small>
              {w.renderer} {w.revision ? '· r' + w.revision : ''}
            </small>
          </button>
        ))}
      </div>
      <div className="page">
        {error ? (
          <p>{error}</p>
        ) : data?.id === current?.id && data?.view ? (
          <>
            <div className="bar">
              {['State', 'Widgets', 'View IR', 'Actions', 'CTK', 'Source'].map(
                (k) => (
                  <button
                    key={k}
                    className={tab === k ? 'primary' : ''}
                    onClick={() => select(k)}
                  >
                    {k}
                  </button>
                ),
              )}
              {tab === 'CTK' && (
                <>
                  <i />
                  <div
                    className="ctk-format"
                    role="group"
                    aria-label="CTK format"
                  >
                    {['Listing', 'YAML'].map((k) => (
                      <button
                        key={k}
                        aria-pressed={format === k}
                        className={format === k ? 'primary' : ''}
                        onClick={() => setFormat(k)}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            {tab === 'CTK' && format === 'Listing' ? (
              <ExpressionListing key={data.id} graphs={data.analysis.graphs} />
            ) : (
              <Code
                js={tab === 'Source'}
                value={
                  tab === 'Source'
                    ? (data.source ?? 'No source included')
                    : tab === 'State'
                      ? {
                          window: data.id,
                          app: data.app,
                          version: data.version,
                          revision: data.revision,
                          transition: data.transition,
                          state: data.state,
                        }
                      : tab === 'Widgets'
                        ? data.widgets
                        : tab === 'View IR'
                          ? data.view
                          : tab === 'CTK'
                            ? data.analysis
                            : data.actions
                }
              />
            )}
            <output>
              {tab === 'CTK'
                ? data.analysis.verified + ' · ' + data.analysis.execution
                : '#' +
                  data.id +
                  ' · ' +
                  data.app +
                  ' · ' +
                  data.widgets.length +
                  ' mounted nodes · commit ' +
                  data.revision}
            </output>
          </>
        ) : (
          <p>
            {current?.renderer === 'React'
              ? 'Native React window. Open Programs for host source. This window has no View IR.'
              : 'Reading the current render…'}
          </p>
        )}
      </div>
    </div>
  )
}
