import { useState, useEffect } from 'react'
import { Code } from './Data'

export function Live({ ctx, windows }) {
  const [chosen, pick] = useState<number>(ctx.input?.window),
    [tab, select] = useState('State'),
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
