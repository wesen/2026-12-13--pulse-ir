import { useState, useEffect } from 'react'
import { Code } from './Data'

export function Live({ ctx, windows }) {
  const [chosen, pick] = useState<number>(ctx.input?.window),
    [tab, select] = useState('State'),
    [data, set] = useState<any>(),
    [error, note] = useState('')
  const current =
    windows.find((w) => w.id === chosen) ??
    windows.find((w) => w.program) ??
    windows[0]
  useEffect(() => {
    let live = true
    if (current)
      ctx
        .call('ui', 'inspect', { id: current.id })
        .then((row) => {
          if (live) {
            set(row)
            if (!row.assets?.length)
              select((tab) => (tab === 'Assets' ? 'View IR' : tab))
            note('')
          }
        })
        .catch((e) => {
          if (live) note(String(e))
        })
    return () => {
      live = false
    }
  }, [current?.id, current?.revision, current?.calls])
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
              {w.renderer}{' '}
              {w.calls
                ? '· ' + w.calls + ' calls'
                : w.revision
                  ? '· r' + w.revision
                  : ''}
            </small>
          </button>
        ))}
      </div>
      <div className="page">
        {error ? (
          <p>{error}</p>
        ) : data?.id === current?.id && data?.ign ? (
          <ComponentProgram
            key={data.id}
            data={data}
            source={ctx.input?.window === data.id}
          />
        ) : data?.id === current?.id && data?.view ? (
          <>
            <div className="bar">
              {[
                'State',
                'Widgets',
                'View IR',
                'Actions',
                ...(data.assets.length ? ['Assets'] : []),
                'CTK',
                'Source',
              ].map((k) => (
                <button
                  key={k}
                  className={tab === k ? 'primary' : ''}
                  onClick={() => select(k)}
                >
                  {k}
                </button>
              ))}
            </div>
            <Code
              key={data.id + '-' + tab}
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
                          : tab === 'Assets'
                            ? data.assets
                            : data.actions
              }
            />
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

function ComponentProgram({ data, source }) {
  const [tab, select] = useState(source ? 'JSX' : 'Bytecode')
  const [initialSection, focus] = useState<string>()
  const values = {
    JSX: data.view.wire.jsx,
    Bytecode: data.view,
    'ign IR': data.ign,
    Calls: data.calls,
    ...(data.assets.length ? { Assets: data.assets } : {}),
    Package: data.source,
  }
  return (
    <>
      <div className="bar">
        {Object.keys(values).map((k) => (
          <button
            key={k}
            className={tab === k ? 'primary' : ''}
            onClick={() => {
              focus(undefined)
              select(k)
            }}
          >
            {k}
          </button>
        ))}
      </div>
      {tab === 'Calls' ? (
        <div className="process-table fill">
          <table>
            <thead>
              <tr>
                <th>Function</th>
                <th>ign operations</th>
                <th>Calls</th>
              </tr>
            </thead>
            <tbody>
              {data.calls
                .slice()
                .sort((a, b) => b.calls - a.calls)
                .map((fn) => (
                  <tr key={fn.name}>
                    <td>
                      <button
                        title="Open ign IR"
                        onClick={() => {
                          focus(fn.name)
                          select('ign IR')
                        }}
                      >
                        <code>{fn.name}</code>
                      </button>
                    </td>
                    <td>{fn.instructions}</td>
                    <td>
                      <b>{fn.calls}</b>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Code
          key={tab}
          initialSection={initialSection}
          value={values[tab] ?? 'No source included'}
          js={tab === 'JSX' || tab === 'Package'}
        />
      )}
      <output>
        #{data.id} · {data.app} · CTK HostRuntime · {data.calls.length}{' '}
        functions · {data.calls.reduce((n, f) => n + f.calls, 0)} calls
      </output>
    </>
  )
}
