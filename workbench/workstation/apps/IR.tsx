import { dump, yamlMode } from './Data'
import { parse } from 'yaml'
import { useState, useEffect, useRef } from 'react'
import { Listing, Graph, linkedRows, Why } from '../../Trace'
import { Editor } from '../../Editor'
export function IR({ ctx }) {
  const [text, edit] = useState<string>(() =>
      dump(JSON.parse(ctx.input?.wire ?? ctx.filter())),
    ),
    [result, set] = useState<any>(),
    [stage, show] = useState('Code'),
    [focus, select] = useState<any>(),
    [fn, setFn] = useState('process'),
    [pin, setPin] = useState<any>(),
    [msg, say] = useState(''),
    [graph, toggle] = useState(true)
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  async function run(profile = false) {
    pending.current?.abort()
    const a = (pending.current = new AbortController())
    try {
      say('Compiling…')
      const rate = 48000,
        samples = Float32Array.from(
          { length: rate },
          (_, i) => Math.sin((2 * Math.PI * 440 * i) / rate) * 0.5,
        )
      const x = await ctx.compile(
        JSON.stringify(parse(text, { maxAliasCount: 0 })),
        a.signal,
        {
          samples,
          rate,
          profile,
          values: {},
        },
      )
      if (a.signal.aborted) return
      set(x)
      select(x.report.rows.find((r) => r.fn === 'process'))
      setPin(null)
      setFn('process')
      show(profile ? 'Mid' : 'Pulse')
      say(
        x.bytes.length +
          ' B Wasm · ' +
          x.report.compileMs.toFixed(2) +
          ' ms compile · ' +
          x.metrics.blocks +
          ' blocks / 1 s at 48 kHz · ' +
          (profile
            ? 'Instrumented block counts'
            : x.metrics.ms.toFixed(2) + ' ms offline render') +
          ' · peak ' +
          x.metrics.peak.toFixed(3),
      )
    } catch (e) {
      if (!a.signal.aborted) say(String(e))
    }
  }
  const related = result ? linkedRows(result.report, focus) : new Set()
  const trace = {
    ...result,
    id: 1,
    measurement: result?.metrics,
    fn,
    setFn,
    focus,
    choose: (r) => {
      select(r)
      setFn(r.fn)
    },
    related,
    matches: [...related],
    sites: {},
    pin,
    setPin,
    open: show,
  }
  return (
    <div className="page ir">
      <div className="bar">
        <button className="primary" onClick={() => run()}>
          Compile & measure
        </button>
        <button onClick={() => run(true)}>Profile</button>
        <i />
        {['Code', 'Pulse', 'Mid', 'Wasm'].map((k) => (
          <button
            className={stage === k ? 'primary' : ''}
            key={k}
            disabled={k !== 'Code' && !result}
            onClick={() => show(k)}
          >
            {k}
          </button>
        ))}
        <button onClick={() => toggle(!graph)}>
          {graph ? 'Why?' : 'Graph'}
        </button>
      </div>
      {stage === 'Code' ? (
        <div className="editor">
          <Editor
            js={false}
            language={yamlMode}
            label="Pulse YAML"
            preset="filter"
            text={text}
            edit={(v) => {
              pending.current?.abort()
              edit(v)
              set(null)
              say('Edited · compile to inspect')
            }}
            docs={[]}
            sites={{}}
            pick={() => {}}
          />
        </div>
      ) : (
        <div className="splitter fill">
          <div className="page">
            <Listing key={stage} stage={stage} ctx={trace} />
          </div>
          <div className="page">
            {graph ? <Graph ctx={trace} /> : <Why ctx={trace} />}
          </div>
        </div>
      )}
      <output>
        {msg || 'Pulse YAML · verified in a disposable compiler worker'}
      </output>
    </div>
  )
}
