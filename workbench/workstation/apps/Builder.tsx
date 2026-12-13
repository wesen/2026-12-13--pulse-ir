import { Editor } from '../../Editor'
import { packageLanguage, PackageData } from './Data'
import { useState } from 'react'
import { examples as shipped } from './examples'
import { viewExamples } from './views'
import { packageBytes } from '../sdk'
const examples = {
  ...shipped,
  'Counter · View IR': viewExamples.Counter,
  'Inventory · View IR': viewExamples.Inventory,
  'Synth Studio · View IR': viewExamples['Synth Studio'],
}
export function Builder({ ctx }) {
  const [choice, choose] = useState(ctx.input ? 'copy' : 'Counter')
  const [code, edit] = useState(ctx.input?.source ?? examples.Counter)
  const [bundle, set] = useState<any>()
  const [msg, note] = useState(
    'Build trusted JS only. CTK React components run on the desktop.',
  )
  const [wire, toggle] = useState(false)
  const change = (s) => {
    edit(s)
    set(null)
    toggle(false)
  }
  async function run(fn) {
    try {
      const b = await fn()
      set(b)
      note(
        'Verified · ' +
          b.manifest.title +
          ' · ' +
          b.programs.length +
          ' programs',
      )
    } catch (e) {
      set(null)
      toggle(false)
      note(String(e))
    }
  }
  return (
    <div className="page">
      <div className="bar">
        <select
          aria-label="Example"
          value={choice}
          onChange={(e) => {
            choose(e.target.value)
            change(examples[e.target.value])
          }}
        >
          {choice === 'imported' && (
            <option disabled value="imported">
              Imported package
            </option>
          )}
          {ctx.input && (
            <option value="copy" disabled>
              Copy · {ctx.input.title}
            </option>
          )}
          {Object.keys(examples).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <button className="primary" onClick={() => run(() => ctx.build(code))}>
          Build & verify
        </button>
        <button disabled={!bundle} onClick={() => toggle(!wire)}>
          {wire ? 'Source' : 'Package IR'}
        </button>
        <button disabled={!bundle} onClick={() => ctx.install(bundle)}>
          Install
        </button>
        <button
          disabled={!bundle}
          onClick={() =>
            ctx.download('application.json', JSON.stringify(bundle))
          }
        >
          Export
        </button>
        <label className="button">
          Import
          <input
            hidden
            type="file"
            accept=".json"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f)
                run(async () => {
                  if (f.size > packageBytes) throw Error('Package too large')
                  const b = await ctx.verify(JSON.parse(await f.text()))
                  choose('imported')
                  edit(b.source ?? '')
                  toggle(true)
                  return b
                })
            }}
          />
        </label>
        <button onClick={() => ctx.download('application.js', code)}>
          Save JS
        </button>
      </div>
      <div className="editor">
        {wire ? (
          <PackageData bundle={bundle} />
        ) : (
          <Editor
            js
            language={packageLanguage}
            preset="app"
            text={code}
            edit={change}
            docs={[]}
            sites={{}}
            pick={() => {}}
          />
        )}
      </div>
      <output>{msg}</output>
    </div>
  )
}
