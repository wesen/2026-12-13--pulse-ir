import { call, spawn } from '../os/host'
import { requireThat as check } from '../os/kernel'

export async function startProcess(spec, api, publish, signal) {
  const worker = await spawn('model')
  const controller = new AbortController()
  const live = () => !controller.signal.aborted && api.owner.live
  const close = () => {
    controller.abort()
    worker.terminate()
    api.cleanup.delete(close)
  }
  api.cleanup.add(close)
  let revision = 0
  function receive({ frame, effects }, parent?) {
    if (!live()) return
    if (frame && frame.revision > revision) {
      revision = frame.revision
      publish(frame)
    }
    for (const { id, alias, method, args, handler } of effects) {
      const context = parent && { ...parent, handler }
      const reply = (result) =>
        live() && run({ op: 'reply', id, ...result }, context).catch(fault)
      try {
        api.send(alias, method, args, context).then(
          (value) => reply({ value }),
          (e) => reply({ error: String(e) }),
        )
      } catch (e) {
        reply({ error: String(e) })
      }
    }
  }
  async function run(message, parent?) {
    check(live(), 'Process closed')
    const batch = await call(worker, message, controller.signal)
    receive(batch, parent)
    return batch
  }
  function fault(e) {
    if (live()) {
      close()
      api.fault(String(e))
    }
  }
  worker.addEventListener('error', (e) => fault(e.message))
  worker.onmessage = ({ data }) => receive(data)
  try {
    signal.throwIfAborted()
    const { analysis } = await run({ op: 'mount', spec })
    signal.throwIfAborted()
    return {
      analysis,
      close,
      async event(input, parent) {
        const { frame } = await run({ op: 'event', input }, parent)
        return frame.revision
      },
    }
  } catch (e) {
    close()
    throw e
  }
}
