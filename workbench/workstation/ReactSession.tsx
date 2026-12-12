import React from 'react'
import { HostRuntime } from '../../compiler-toolkit/apps/js/src/runtime.ts'
import { translate } from '../../compiler-toolkit/apps/js/src/translate.ts'
import { policy, requireThat as check } from '../os/kernel'
import { decode } from '../bytecode'
import { listen, newTurn } from './runtime'
import { Scope } from './Scope'

// This is trusted code in the desktop's React realm. The host globals do
// not sandbox JavaScript. No package receives the broker or a grant object.
export function startReact({ executable, bundle, input, api }) {
  const { module, skipped } = translate(decode(executable.wire))
  if (skipped.length)
    throw Error(skipped[0].fn + ' · ' + skipped[0].error.message)
  let Component: React.ComponentType<any> | undefined
  const runtime = new HostRuntime(module, {
    React,
    JSON,
    Math,
    Date,
    Number,
    String,
    Boolean,
    Object,
    Array,
    Promise,
    Error,
    Map,
    Set,
    publish(fn) {
      check(
        !Component && typeof fn === 'function',
        'Publish one React component',
      )
      Component = fn
    },
  })
  runtime.fuel = policy.work
  runtime.main()
  if (!Component) throw Error('Call publish(Component) in the JSX script')

  const controller = new AbortController()
  const { signal } = controller
  const subscriptions = new Set<() => void>()
  const live = () => api.owner.live && !signal.aborted
  const close = () => {
    controller.abort()
    for (const stop of subscriptions) stop()
    api.cleanup.delete(close)
  }

  async function call(alias, method, args = {}) {
    check(live(), 'Window closed')
    const turn = { ...newTurn(api.owner, signal), handler: executable.name }
    return api.send(alias, method, args, turn)
  }
  function watch(alias, method, notify) {
    let cancelled = false,
      stop: (() => void) | undefined
    function cancel() {
      cancelled = true
      subscriptions.delete(cancel)
      stop?.()
    }
    subscriptions.add(cancel)
    call(alias, method)
      .then((handle) => {
        if (!cancelled && live())
          stop = listen(api.owner.id, handle, notify, () =>
            subscriptions.delete(cancel),
          )
      })
      .catch((e) => {
        subscriptions.delete(cancel)
        if (!cancelled && live()) api.fault(String(e))
      })
    return cancel
  }
  function program(name) {
    const resource = bundle.programs.find((p) => p.name === name)
    check(resource, 'Unknown program ' + name)
    return structuredClone(resource)
  }
  const os = {
    call,
    watch,
    program,
    Scope({ name }) {
      const frame = React.useMemo(() => program(name), [name])
      return <Scope owner={api.owner.id} program={frame} />
    },
  }
  const element = React.createElement(Component, { os, input })
  api.cleanup.add(close)
  // Create listings lazily. The IR and live closures stay in the session.
  let ir
  return {
    element,
    close,
    count: () => Array.from(runtime.calls.values()).reduce((a, b) => a + b, 0),
    inspect() {
      ir ??= {
        format: 'ctk-ign/1',
        functions: module.fns.map((fn) => ({
          name: fn.name,
          params: fn.params.map((v) => v.ref),
          blocks: fn.blocks.map((b) => ({
            name: b.name,
            lines: b.values().map((v) => ({ text: String(v), origin: v.loc })),
          })),
        })),
      }
      return {
        ign: ir,
        calls: module.fns.map((fn) => ({
          name: fn.name,
          calls: runtime.calls.get(fn.name) ?? 0,
          instructions: fn.size,
        })),
      }
    },
  }
}
