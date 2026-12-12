import { useState } from 'react'
import { useFiles } from './Files'
export function Music({ ctx }) {
  const tracks = useFiles(ctx).filter((n) => n.mime.startsWith('audio/'))
  const [id, set] = useState(ctx.input?.id),
    [tone, adjust] = useState(0.45),
    [status, say] = useState('Choose a workspace track or load audio from disk')
  const track = tracks.find((n) => n.id === id) ?? tracks[0]
  const Scope = ctx.Scope
  async function play(file?) {
    try {
      ctx.unlock()
      say('Decoding…')
      const data =
        file ?? (await ctx.call('files', 'read', { id: track.id })).blob
      const r = await ctx.call('player', 'play', { file: data, tone, bpm: 120 })
      say(r.status + ' · ' + (file?.name ?? track.name))
    } catch (e: any) {
      say(e.message)
    }
  }
  return (
    <div className="page">
      <div className="bar">
        <select value={track?.id} onChange={(e) => set(e.target.value)}>
          {tracks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button disabled={!track} onClick={() => play()}>
          Play loop
        </button>
        <button
          onClick={() =>
            ctx.call('player', 'stop', {}).then((r) => say(r.status))
          }
        >
          Stop
        </button>
      </div>
      <Scope service="player" owner={ctx.owner} />
      <div className="bar">
        Tone
        <input
          type="range"
          min=".01"
          max="1"
          step=".01"
          value={tone}
          onChange={(e) => {
            adjust(+e.target.value)
            ctx.call('player', 'setParam', { value: +e.target.value })
          }}
        />
        <input
          type="file"
          accept="audio/*"
          onChange={(e) => play(e.target.files?.[0])}
        />
      </div>
      <output>{status}</output>
    </div>
  )
}
