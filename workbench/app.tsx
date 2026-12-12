import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { createRoot } from 'react-dom/client'
import {
  configureStore,
  createSlice,
  type PayloadAction,
} from '@reduxjs/toolkit'
import { Provider, useSelector } from 'react-redux'
import { unpackText } from '@go-go-golems/ctk-workbench'
import { Dock, R, C, T, blobText } from '@go-go-golems/ctk-workbench/page'
import { Player, notes } from './audio'
import { presets } from './presets'

const titles = ['Monitor', 'Wire JSON', 'Pulse IR', 'Mid IR', 'Proof', 'Notes']
const slots = titles.map(() => document.createElement('div'))
const dock = new Dock({
  root: document.querySelector('main')!,
  key: 'pulse.layout',
  initial: 'listen',
  views: Object.fromEntries(
    titles.map((title, i) => [
      title,
      {
        title,
        render(el: HTMLElement) {
          el.replaceChildren(slots[i])
        },
      },
    ]),
  ),
  layouts: {
    listen: {
      title: 'Listen',
      about: 'Code beside live audio',
      make: () =>
        R([
          T(['Wire JSON', 'Notes'], 0.38),
          C([T(['Monitor']), T(['Pulse IR', 'Mid IR', 'Proof'])], 0.62),
        ]),
    },
    inspect: {
      title: 'Lowering',
      about: 'Compare compiler stages',
      make: () =>
        R([
          T(['Pulse IR']),
          T(['Mid IR']),
          C([T(['Monitor']), T(['Proof', 'Wire JSON', 'Notes'])]),
        ]),
    },
  },
})
dock.build()

type Report = {
  pulse: string
  mid: string
  work: number
  stateBytes: number
  wasmBytes: number
  analysisSteps: number
  accesses: {
    at: string
    op: string
    lo: number
    hi: number
    region: string
    length: number
  }[]
}
const editor = createSlice({
  name: 'editor',
  initialState: {
    text: '',
    preset: 0,
    id: 0,
    status: 'Starting',
    report: null as Report | null,
  },
  reducers: {
    edit(s, a: PayloadAction<{ text: string; preset: number }>) {
      Object.assign(s, a.payload)
      s.report = null
      s.status = 'Edited'
      s.id++
    },
    compiling(s) {
      s.status = 'Compiling'
      s.report = null
      s.id++
    },
    accepted(s, a: PayloadAction<Report>) {
      s.report = a.payload
      s.status = 'Compiled'
    },
    failed(s, a: PayloadAction<string>) {
      s.report = null
      s.status = a.payload
    },
  },
})
const store = configureStore({ reducer: editor.reducer })
const { dispatch, getState } = store
const actions = editor.actions
let worker: Worker,
  kernel: WebAssembly.Module | null = null,
  processorURL = ''
function compile() {
  if (!worker) return
  kernel = null
  dispatch(actions.compiling())
  const { id, text } = getState()
  worker.postMessage({ type: 'install', id, wire: text })
}
function select(i: number) {
  dispatch(
    actions.edit({
      preset: i,
      text: JSON.stringify(presets[i].program, null, 2),
    }),
  )
  compile()
}
async function boot() {
  async function script(id: string) {
    const code = await unpackText(blobText(id)!)
    return URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
  }
  processorURL =
    'data:text/javascript;charset=utf-8,' +
    encodeURIComponent(await unpackText(blobText('processor')!))
  worker = new Worker(await script('compiler'))
  worker.onerror = (e) =>
    dispatch(actions.failed(e.message || 'Compiler failed'))
  worker.onmessage = ({ data }) => {
    if (data.id !== getState().id) return
    if (data.type === 'installed') {
      kernel = data.module
      dispatch(actions.accepted(data.report))
    } else dispatch(actions.failed(data.error))
  }
  select(0)
}
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault()
    compile()
  }
})

function Scope({ player, synth }: { player: Player | null; synth: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!,
      g = canvas.getContext('2d')!
    const data = new Float32Array(player?.input.fftSize ?? 0)
    let frame: number
    function draw() {
      frame = requestAnimationFrame(draw)
      if (!canvas.clientWidth) return
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        d = devicePixelRatio
      if (
        canvas.width !== Math.round(w * d) ||
        canvas.height !== Math.round(h * d)
      ) {
        canvas.width = Math.round(w * d)
        canvas.height = Math.round(h * d)
      }
      g.setTransform(d, 0, 0, d, 0, 0)
      g.clearRect(0, 0, w, h)
      const accent = getComputedStyle(canvas).getPropertyValue('--accent')
      const ink = getComputedStyle(canvas).color
      for (let i = 0; i < 2; i++) {
        const y = h * (0.25 + 0.5 * i)
        g.fillStyle = i ? accent : ink
        g.font = 'bold 11px Arial'
        g.fillText(i ? '02   PROCESSED' : '01   INPUT', 12, y - h * 0.25 + 18)
        if (player)
          (i ? player.output : player.input).getFloatTimeDomainData(data)
        g.strokeStyle = g.fillStyle
        g.beginPath()
        if (!data.length) {
          g.moveTo(0, y)
          g.lineTo(w, y)
        }
        for (let j = 0; j < data.length; j++)
          g.lineTo((j * w) / data.length, y - data[j] * h * 0.21)
        g.stroke()
      }
      if (synth) {
        const active = player?.duration
          ? Math.floor(
              (((player.ctx.currentTime - player.started) / player.duration) %
                1) *
                notes.length,
            )
          : -1
        notes.forEach((n, i) => {
          g.fillStyle = active === i ? accent : ink
          g.fillRect(
            (i * w) / notes.length + 1,
            h - 4 - (n - 41) * 0.55,
            w / notes.length - 2,
            3 + (n - 41) * 0.55,
          )
        })
      }
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [player, synth])
  return <canvas ref={ref} aria-label="Input and processed waveforms" />
}

function App() {
  const { text, preset, id, status, report } = useSelector(
    (s: ReturnType<typeof getState>) => s,
  )
  const [player, setPlayer] = useState<Player | null>(null)
  const [audio, setAudio] = useState('Stopped')
  const [dry, setDry] = useState(false),
    [volume, setVolume] = useState(0.15)
  const [file, setFile] = useState<File | null>(null),
    [bpm, setBpm] = useState(120)
  const active = useRef<Player | null>(null)
  function stop() {
    active.current?.stop()
    active.current = null
    setPlayer(null)
    setAudio('Stopped')
  }
  async function play() {
    if (!kernel) return
    stop()
    try {
      const p = new Player()
      active.current = p
      setPlayer(p)
      setAudio('Loading')
      function fail(message: string) {
        if (active.current === p) {
          stop()
          setAudio(message)
        }
      }
      await p
        .start(processorURL, kernel, file, bpm, volume, dry, fail)
        .catch((e) => fail(String(e)))
      if (active.current === p)
        setAudio(
          'Playing #' +
            id +
            ' · ' +
            presets[preset].name +
            ' · ' +
            p.ctx.sampleRate +
            ' Hz',
        )
    } catch (e) {
      stop()
      setAudio(String(e))
    }
  }
  const panels = [
    <section className="monitor">
      <div className="tools">
        <button
          className="btn"
          onClick={() => {
            stop()
            setFile(null)
          }}
        >
          Synth
        </button>
        <label className="btn">
          Open WAV
          <input
            type="file"
            accept=".wav,audio/wav"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) {
                stop()
                setFile(f)
              }
              e.target.value = ''
            }}
          />
        </label>
        {file ? (
          <strong>{file.name}</strong>
        ) : (
          <label>
            Tempo{' '}
            <input
              type="range"
              min="60"
              max="180"
              value={bpm}
              onChange={(e) => {
                stop()
                setBpm(+e.target.value)
              }}
            />{' '}
            {bpm} BPM
          </label>
        )}
        <span className="sp" />
        <button
          className={'btn ' + (dry ? 'solid' : '')}
          onClick={() => {
            player?.bypass(!dry)
            setDry(!dry)
          }}
        >
          {dry ? 'Dry · bypassed' : 'Wet · Pulse'}
        </button>
        <label>
          Level{' '}
          <input
            type="range"
            value={volume}
            min="0"
            max="1"
            step=".01"
            onChange={(e) => {
              const v = +e.target.value
              setVolume(v)
              if (player) player.master.gain.value = v
            }}
          />
        </label>
      </div>
      <Scope player={player} synth={!file} />
      <div className="readout">{audio}</div>
    </section>,
    <textarea
      aria-label="Pulse JSON"
      spellCheck={false}
      value={text}
      onChange={(e) => {
        kernel = null
        dispatch(actions.edit({ text: e.target.value, preset }))
      }}
    />,
    <pre>{report?.pulse ?? status}</pre>,
    <pre>{report?.mid ?? status}</pre>,
    <div className="proof">
      {report ? (
        <>
          <h2>Admission / #{id}</h2>
          <p>
            {report.analysisSteps} analysis steps · {report.wasmBytes} Wasm
            bytes
          </p>
          <table>
            <thead>
              <tr>
                <th>Site</th>
                <th>Access</th>
                <th>Index</th>
                <th>Length</th>
              </tr>
            </thead>
            <tbody>
              {report.accesses.map((a) => (
                <tr key={a.at}>
                  <td>{a.at}</td>
                  <td>
                    {a.op} {a.region}
                  </td>
                  <td>
                    {a.lo}…{a.hi}
                  </td>
                  <td>{a.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        status
      )}
    </div>,
    <article>
      <h2>{presets[preset].name}</h2>
      <p>{presets[preset].note}</p>
      <p>
        Choose a preset to replace the editor and compile. Load &amp; play
        starts a fresh loop. Click Wet to hear the dry signal. Changing source
        or tempo stops the player.
      </p>
      <p>
        Edit Wire JSON, press Ctrl/⌘ + Enter, then compare Pulse IR and Mid IR.
        Proof lists the index ranges. Playback keeps its own revision until you
        load again.
      </p>
      <button className="btn" onClick={() => select(preset)}>
        Restore preset
      </button>
    </article>,
  ]
  return (
    <>
      <div className="tools top">
        <b className="logo">
          PULSE<span> /</span>
        </b>
        <select
          aria-label="Processor preset"
          value={preset}
          onChange={(e) => select(+e.target.value)}
        >
          {presets.map((p, i) => (
            <option key={i} value={i}>
              {p.name}
            </option>
          ))}
        </select>
        <button className="btn" onClick={compile}>
          Compile
        </button>
        <button className="btn solid" disabled={!report} onClick={play}>
          ▶ Load &amp; play
        </button>
        <button className="btn" disabled={!player} onClick={stop}>
          ■ Stop
        </button>
        <span className="sp" />
        <button
          className="btn"
          onClick={(e) => dock.layoutMenu(e.currentTarget)}
        >
          Layout ▾
        </button>
        <button
          className="btn"
          onClick={() => {
            const root = document.documentElement
            root.dataset.theme =
              root.dataset.theme === 'dark' ? 'light' : 'dark'
          }}
        >
          ◐ Theme
        </button>
      </div>
      <div className="readout" role="status">
        CTK / #{id} · {status}{' '}
        {report &&
          ' · ' +
            report.work +
            ' / 20000 work · ' +
            report.stateBytes +
            ' / 4096 state B · ' +
            report.wasmBytes +
            ' B Wasm'}
      </div>
      {panels.map((panel, i) => createPortal(panel, slots[i], titles[i]))}
    </>
  )
}
createRoot(document.querySelector('header')!).render(
  <Provider store={store}>
    <App />
  </Provider>,
)
boot().catch((e) => dispatch(actions.failed(String(e))))
