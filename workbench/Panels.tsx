import { runtime, send, stop } from './agent'
import { useState, useEffect } from 'react'
import { md } from '@go-go-golems/ctk-workbench/page'
import { reference } from './builder'
import {
  preview,
  adjust,
  compile,
  dispatch,
  actions,
  getState,
  edit,
  rate,
  measure,
} from './session'
import { phrase } from './audio'

export function Parameters({ ctx, player }) {
  const { report, values, id } = ctx
  return (
    <article className="parameters">
      <h4>
        {player?.revision === id ? 'Live · ' + id : 'Settings for load · ' + id}
      </h4>
      {!report.controls.length && (
        <p>
          No knobs in this program. Open a JS example or declare a .param().
        </p>
      )}
      {report.controls.map((c) => {
        const value = values[c.name],
          live = !!c.slot
        function change(next) {
          if (!live) {
            compile({ ...values, [c.name]: next })
            return
          }
          adjust(c.name, next)
          if (player?.revision === id) player.update(c.name, next)
        }
        return (
          <div className="control" key={c.name}>
            <label>
              {c.slot ? (
                <button
                  className="controlLink"
                  title="Trace the parameter read"
                  onClick={() => {
                    const read = report.rows.find(
                      (r) => r.stage === 'Pulse' && r.region === c.slot,
                    )
                    if (read) {
                      ctx.choose(read)
                      ctx.open('Pulse')
                    }
                  }}
                >
                  {c.name} ↗
                </button>
              ) : (
                <strong>{c.name}</strong>
              )}
              <small>{live ? 'LIVE' : 'REBUILD'}</small>
            </label>
            {c.choices ? (
              <select
                aria-label={c.name}
                value={String(value)}
                onChange={(e) => change(c.choices[e.target.selectedIndex])}
              >
                {c.choices.map((x) => (
                  <option key={x} value={x}>
                    {x} {c.unit}
                  </option>
                ))}
              </select>
            ) : (
              <div>
                <input
                  type="range"
                  aria-label={c.name}
                  min={c.log ? Math.log(c.min) : c.min}
                  max={c.log ? Math.log(c.max) : c.max}
                  value={c.log ? Math.log(value) : value}
                  step={c.log ? 'any' : c.step}
                  onChange={(e) =>
                    change(
                      c.log
                        ? Math.min(
                            c.max,
                            Math.max(c.min, Math.exp(+e.target.value)),
                          )
                        : +e.target.value,
                    )
                  }
                />
                <output>
                  {+Number(value).toPrecision(4)} {c.unit}
                </output>
              </div>
            )}
            <small>{c.doc}</small>
            {ctx.docs
              .find((d) => d.name === c.name)
              ?.fields.map(([k, v]) => (
                <p key={k}>
                  {k} · {v}
                </p>
              ))}
          </div>
        )
      })}
      <h4>Memory · {report.stateBytes} B private</h4>
      {report.regions.map((r) => (
        <div key={r.name} className="metric">
          <span>
            {report.controls.find((c) => c.slot === r.name)?.name ?? r.name}
          </span>
          <code>
            {r.type}[{r.length}] @ {r.base}
          </code>
        </div>
      ))}
    </article>
  )
}
export function Docs({ docs }) {
  const [query, set] = useState('')
  return (
    <article>
      <input
        type="search"
        placeholder="Search the API"
        value={query}
        onChange={(e) => set(e.target.value)}
      />
      {docs.map(
        ({ name, info, fields }) =>
          name.includes(query) && (
            <section key={name}>
              <h3>{name}</h3>
              {Object.entries(info).map(([k, v]) =>
                k === 'markdown' && typeof v === 'string' ? (
                  <div key={k} dangerouslySetInnerHTML={{ __html: md(v) }} />
                ) : (
                  <p key={k}>
                    <small>{k} </small>
                    {typeof v === 'string' ? v : JSON.stringify(v)}
                  </p>
                ),
              )}
              {fields.map(([label, value]) => (
                <p key={label}>
                  {label} · {value}
                </p>
              ))}
            </section>
          ),
      )}
      <h3>Builder reference</h3>
      {Object.entries(reference)
        .filter(([name, v]) =>
          (name + ' ' + v).toLowerCase().includes(query.toLowerCase()),
        )
        .map(([name, text]) => (
          <p key={name}>
            <code>{name}</code> · {String(text)}
          </p>
        ))}
    </article>
  )
}
export async function benchmark(file, bpm, profile) {
  const { id, sequence } = getState()
  dispatch(actions.update({ measuring: true }))
  try {
    const ctx = new OfflineAudioContext(1, 128, rate)
    const buffer = file
      ? await ctx.decodeAudioData(await file.arrayBuffer())
      : phrase(ctx, bpm, sequence)
    if (getState().id !== id) return
    const samples = new Float32Array(buffer.length)
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const data = buffer.getChannelData(c)
      for (let i = 0; i < data.length; i++)
        samples[i] += data[i] / buffer.numberOfChannels
    }
    measure(
      samples,
      profile,
      file?.name ?? (sequence?.name ?? 'Synth') + ' · ' + bpm + ' BPM',
    )
  } catch (e) {
    if (getState().id === id)
      dispatch(
        actions.update({ measurement: { error: String(e) }, measuring: false }),
      )
  }
}
export function Performance({ ctx, file, bpm, player, stats }) {
  const { measurement: m, measuring, report } = ctx
  const duration = (m?.blocks * 128) / m?.rate
  return (
    <article>
      <div className="tools mini">
        {['Benchmark', 'Profile blocks'].map((name, i) => (
          <button
            className="btn"
            key={name}
            disabled={measuring}
            onClick={() => benchmark(file, bpm, !!i)}
          >
            {name}
          </button>
        ))}
        {measuring
          ? 'Rendering…'
          : (file?.name ?? ctx.sequence?.name ?? 'Synth')}
      </div>
      <h4>Live / {player ? '#' + player.revision : 'Stopped'}</h4>
      <p>
        {rate} Hz · {(128000 / rate).toFixed(3)} ms/block · device CPU
        unavailable
      </p>
      {stats && (
        <p>
          {stats.blocks} blocks · {stats.clips} clipped · {stats.invalid}{' '}
          non-finite · {stats.traps} traps
        </p>
      )}
      <h4>Build / #{ctx.id}</h4>
      <p>
        {report.compileMs.toFixed(2)} ms compile and inspect · {report.work}{' '}
        abstract work
      </p>
      {m?.error && <p>{m.error}</p>}
      {m?.blocks && (
        <>
          <h4>
            {m.profile ? 'Instrumented counts' : 'Offline · includes copies'}
          </h4>
          <p>
            {m.source} · {duration.toFixed(3)} s of audio · {m.blocks} blocks ·{' '}
            {JSON.stringify(m.values)}
          </p>
          {!m.profile && m.ms > 0 && (
            <>
              <div className="big">
                {((1000 * duration) / m.ms).toFixed(1)}× realtime
              </div>
              <p>
                {m.ms.toFixed(2)} ms average over {m.passes} passes ·{' '}
                {((1000 * m.ms) / m.blocks).toFixed(2)} µs/block ·{' '}
                {(m.ms / (duration * 10)).toFixed(3)}% estimated block budget
              </p>
            </>
          )}
          <p>
            Peak {m.peak.toFixed(4)} · RMS {m.rms.toFixed(4)} · {m.clips} over
            range · {m.invalid} invalid
          </p>
          {m.watches.map(([label, value]) => (
            <p key={label}>
              {label} (last) · {value}
            </p>
          ))}
          {m.profile?.functions.map((f) => (
            <div className="metric" key={f.name}>
              {f.name}
              <strong>{f.calls} calls</strong>
            </div>
          ))}
          {m.profile?.blocks.map((b) => (
            <button
              className="jump"
              key={b.fn + b.block}
              onClick={() => {
                const row = report.rows.find(
                  (r) =>
                    r.fn === b.fn && r.block === b.block && r.stage === 'Mid',
                )
                if (row) {
                  ctx.choose(row)
                  ctx.open('Mid')
                }
              }}
            >
              {b.fn} / {b.block} · {b.count} executions
            </button>
          ))}
        </>
      )}
    </article>
  )
}
export function Proof({ ctx }) {
  return (
    <article>
      <h4>Admission · {ctx.report.analysisSteps} analysis steps</h4>
      {ctx.report.accesses.map((a) => (
        <button
          className="jump"
          key={a.at}
          onClick={() => {
            ctx.pick([a.at])
            ctx.open('Why')
          }}
        >
          {a.at} · {a.op} {a.region} [{a.lo}…{a.hi}] / {a.length}
        </button>
      ))}
    </article>
  )
}

function Review({ proposal, ctx, discard }) {
  const [result, setResult] = useState('')
  const [runner] = useState(() => new AbortController())
  useEffect(() => () => runner.abort(), [runner])
  const before = ctx.text.split('\n'),
    after = proposal.text.split('\n')
  let a = 0,
    b = 0
  while (a < before.length && before[a] === after[a]) a++
  while (
    b < Math.min(before.length, after.length) - a &&
    before.at(-b - 1) === after.at(-b - 1)
  )
    b++
  return (
    <section>
      <h4>Proposed change · from line {a + 1}</h4>
      <pre className="diff">
        <del>{before.slice(a, before.length - b).join('\n')}</del>
        <ins>{after.slice(a, after.length - b).join('\n')}</ins>
      </pre>
      <details>
        <summary>Full proposed draft</summary>
        <pre>{proposal.text}</pre>
      </details>
      <p>Preview runs the proposed code in a fresh Worker. Review it first.</p>
      <button
        className="btn"
        onClick={() => {
          setResult('Compiling…')
          preview(proposal.text, runner.signal, setResult)
        }}
      >
        Compile preview
      </button>
      <button
        className="btn"
        onClick={() => {
          edit(proposal.text)
          ctx.open('Code')
        }}
      >
        Apply to editor
      </button>
      <button className="btn" onClick={discard}>
        Discard
      </button>
      <p>{result}</p>
    </section>
  )
}
export function Agent({ ctx, file, bpm }) {
  const [answer, setAnswer] = useState(''),
    [proposal, setProposal] = useState<any>(),
    [prompt, setPrompt] = useState(''),
    [busy, setBusy] = useState(false)
  async function ask() {
    if (!prompt.trim() || busy) return
    setProposal(null)
    if (runtime) {
      setBusy(true)
      setAnswer('Waiting for Slop…')
      await send(ctx, prompt, setAnswer, (text) =>
        setProposal({ id: ctx.id, text }),
      )
      setBusy(false)
      return
    }
    if (/bench|profile/i.test(prompt) && ctx.report) {
      benchmark(file, bpm, /profile/i.test(prompt))
      ctx.open('Perf')
      return
    }
    if (
      /gain|volume|level/i.test(prompt) &&
      ctx.js &&
      !ctx.text.includes('pulse.component(') &&
      ctx.text.includes('.process(')
    ) {
      const match = ctx.text.match(/output\.write\((.*)\)/)
      if (match) {
        setProposal({
          id: ctx.id,
          text: ctx.text
            .replace(
              '.process(',
              '.param("trim", p => p.slider(0, 2).default(1))\n  .process(',
            )
            .replace(
              /\.process\(\(\{([^}]*)\}/,
              (_, args) =>
                '.process(({' +
                (args.includes('params') ? args : args + ', params') +
                '}',
            )
            .replace(
              match[0],
              'output.write((' + match[1] + ').mul(params.trim))',
            ),
        })
        setAnswer('Review a live output trim for a sample processor.')
        return
      }
    }
    if (ctx.focus) {
      ctx.open('Why')
      return
    }
    setAnswer(ctx.status)
  }
  return (
    <article>
      <h3>{runtime ? 'Slop coding agent' : 'Local assistant'}</h3>
      <p>
        {runtime
          ? 'Send this source, selection and latest metrics to your Slop model session.'
          : 'Offline commands: explain the selection, benchmark, profile or add a gain slider to a sample processor. Open the Slop app for model replies.'}
      </p>
      <input
        placeholder="Add a gain slider"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') ask()
        }}
      />
      <button className="btn" onClick={busy ? stop : ask}>
        {busy ? 'Stop' : runtime ? 'Send' : 'Run'}
      </button>
      <p style={{ whiteSpace: 'pre-wrap' }}>{answer}</p>
      {proposal && proposal.id === ctx.id && (
        <>
          <Review
            proposal={proposal}
            ctx={ctx}
            discard={() => setProposal(null)}
          />
        </>
      )}
    </article>
  )
}
