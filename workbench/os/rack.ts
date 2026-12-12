import { Kernel, empty, requireThat as check } from './kernel'
import { spawn, call, source } from './host'
import { controls } from './ui'
import { bass } from './score'
import { Voice } from './voice'
import { synth } from './synth'
export class Rack {
  k = new Kernel()
  owner = this.k.owner()
  workers = new Map<string, Worker>()
  score = { text: bass, revision: 1, override: null as string | null }
  ui: any
  voice: Voice
  grant: any
  ping: any
  status = 'Stopped'
  error = ''
  closed = false
  constructor(public update: () => void) {}
  rpc(name: string, input: any, signal?: AbortSignal) {
    return call(this.workers.get(name)!, input, signal)
  }
  async init() {
    for (const name of ['ui', 'score', 'compiler']) {
      const worker = await spawn(name)
      if (this.closed) {
        worker.terminate()
        return
      }
      this.workers.set(name, worker)
    }
    const url =
      'data:text/javascript;charset=utf-8,' +
      encodeURIComponent(await source('processor'))
    this.voice = new Voice(
      this.k,
      async (wire, signal) => {
        const a = await this.rpc('compiler', { wire }, signal)
        return { ...a, module: await WebAssembly.compile(a.bytes) }
      },
      url,
      (msg) => {
        if (msg) this.error = msg
        this.update()
      },
    )
    this.grant = synth(
      this.k,
      this.owner,
      () => this.score,
      (text, signal) => this.rpc('score', text, signal),
      (phase) => {
        this.status = phase
        this.update()
      },
    )
    this.k.endpoint('Counter', { Ping: { check: empty, run: () => 1 } })
    this.ping = this.k.grant(this.owner, 'UI', 'Counter', ['Ping'])
    this.ui = await this.rpc('ui', { text: controls, apply: true })
    this.update()
  }
  async emit(name: string, value = 0) {
    try {
      this.error = ''
      const turn = await this.rpc('ui', { name, value })
      check(!this.closed, 'Closing')
      this.ui.state = turn.state
      await Promise.all(
        turn.out.map(([method, x]) =>
          this.k.send(
            method === 'Ping' ? this.ping : this.grant,
            method,
            method === 'Play' ? { revision: this.score.revision } : x,
          ),
        ),
      )
    } catch (e) {
      this.error = String(e)
    } finally {
      this.update()
    }
  }
  close() {
    this.closed = true
    this.k.destroy(this.owner)
    this.voice?.stop()
    for (const w of this.workers.values()) w.terminate()
    this.workers.clear()
  }
}
