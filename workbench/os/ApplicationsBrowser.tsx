import { useEffect, useRef, useState } from 'react'
import { Editor } from '../Editor'
import { applications } from './applications'
import { programNames } from './project'
export function ApplicationsBrowser({ rack, close, start, edit }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current!.showModal()
  }, [])
  const [selected, select] = useState(-1)
  const [kind, choose] = useState('score')
  const app = applications[selected]
  const programs = app?.project.programs ?? rack.programs
  return (
    <dialog
      ref={dialog}
      className="catalog"
      aria-label="Applications"
      onCancel={close}
    >
      <div className="catalogHead">
        <strong>Applications</strong>
        <span>Source browser</span>
        <span className="sp" />
        <button className="btn" onClick={close}>
          Close
        </button>
      </div>
      <div className="catalogBody">
        <nav aria-label="Application list">
          <small>WORKSPACE</small>
          <button aria-pressed={!app} onClick={() => select(-1)}>
            Installed source
          </button>
          <small>PROBLEMS</small>
          {applications.map((item, i) => (
            <button
              key={item.title}
              aria-pressed={i === selected}
              onClick={() => {
                select(i)
                choose(item.kind)
              }}
            >
              {item.title}
              <span>{item.kind}</span>
            </button>
          ))}
        </nav>
        <section>
          <h2>{app?.title ?? 'Installed source'}</h2>
          <p>
            {app?.problem ??
              'Read the five programs running in this project. Open a program in IR Studio to continue editing its draft.'}
          </p>
          <div className="files">
            {programNames.map((name) => (
              <button
                key={name}
                aria-pressed={name === kind}
                onClick={() => choose(name)}
              >
                {name}.json
              </button>
            ))}
          </div>
          <div className="preview">
            <Editor
              key={selected + kind}
              readOnly
              label={kind + ' source'}
              text={programs[kind]}
              preset={kind}
              docs={[]}
              sites={{}}
            />
          </div>
          <footer>
            <span>
              {app
                ? 'Replaces this project and its drafts. Starts silently.'
                : 'Installed revision ' + rack.revisions[kind] + ' · Read only'}
            </span>
            <button
              className="btn solid"
              onClick={() => (app ? start(app, kind) : edit(kind))}
            >
              {app ? 'Start application' : 'Open in IR Studio'}
            </button>
          </footer>
        </section>
      </div>
    </dialog>
  )
}
