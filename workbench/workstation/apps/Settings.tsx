import { useState } from 'react'
import { useFiles } from './Widgets'
export function Settings({ ctx }) {
  const nodes = useFiles(ctx),
    [msg, say] = useState('')
  async function save() {
    try {
      say('Hashing files…')
      ctx.download('PatchOS.workspace', await ctx.archive())
      say('Exported workspace')
    } catch (e) {
      say(String(e))
    }
  }
  async function load(file) {
    if (
      !file ||
      !confirm(
        'Replace the workspace and close all windows? Export first to keep your current files.',
      )
    )
      return
    try {
      say('Checking archive…')
      await ctx.restore(file)
    } catch (e) {
      say(String(e))
    }
  }
  return (
    <div className="page">
      <article className="paper fill">
        <small>DESKTOP / PREFERENCES</small>
        <h1>Workspace settings</h1>
        <div className="line">
          <button onClick={ctx.theme}>Switch theme</button>{' '}
          <span>Alt + W closes the active window</span>
        </div>
        <hr />
        <h2>Portable workspace</h2>
        <p>
          {nodes.length} visible entries ·{' '}
          {nodes.reduce((s, n) => s + n.size, 0).toLocaleString()} bytes
        </p>
        <p>
          Export committed files, trash, installed packages, appearance,
          bookmarks and text recovery drafts. Save paintings first. Restored
          apps request fresh permissions on launch.
        </p>
        <div className="line">
          <button className="primary" onClick={save}>
            Export workspace
          </button>
          <label className="button">
            Restore workspace
            <input
              aria-label="Restore workspace"
              hidden
              type="file"
              accept=".workspace"
              onChange={(e) => {
                load(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
        </div>
      </article>
      <output>{msg}</output>
    </div>
  )
}
