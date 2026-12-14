import React from 'react'
import type { HostRuntime } from '../../compiler-toolkit/apps/js/src/browser.ts'
import { policy } from '../os/kernel'
import { instrument, observers } from './trace'
import { size } from './runtime'

type Sample = { name: string; hits: number[]; calls: number; ms: number }
type Event = {
  fn: string
  phase: string
  ms: number
  site?: number
  request?: number
}
export function profileSession(runtime: HostRuntime) {
  const original = runtime.module
  const fuel = runtime.fuel
  const setters = new WeakSet<Function>()
  let active = false
  let samples = new Map<string, Sample>()
  let events: Event[] = []
  let bytes = 0,
    started = 0
  let frame: { sample: Sample; site?: number } | undefined
  function record(phase: string, request?: number) {
    if (!frame) return
    const row = {
      fn: frame.sample.name,
      phase,
      ms: performance.now() - started,
      site: frame.site,
      request,
    }
    bytes += size(row) + 1
    events.push(row)
    while (bytes > policy.wire || events.length > policy.history)
      bytes -= size(events.shift()) + 1
  }
  // Learn the identity of React setters at mount, before recording is enabled.
  // Never replace the setter, read a state value or retain its arguments.
  const call = runtime.call.bind(runtime)
  runtime.call = (callee, receiver, args) => {
    if (active && typeof callee === 'function' && setters.has(callee))
      record('setState')
    const result = call(callee, receiver, args)
    if (callee === React.useState) {
      setters.add((result as any[])[1])
      if (active) record('useState')
    }
    return result
  }

  function start(dispose: () => void) {
    const copy = original.clone()
    const next = new Map<string, Sample>()
    for (const fn of copy.fns) {
      const sites = instrument(fn)
      next.set(fn.name, {
        name: fn.name,
        hits: sites.map(() => 0),
        calls: 0,
        ms: 0,
      })
    }
    const run = copy.run.bind(copy)
    // A resume re-enters the interpreter, so this times execution slices.
    copy.run = (name, args, ctx) => {
      const parent = frame,
        sample = next.get(name)!
      frame = { sample }
      sample.calls++
      const at = performance.now()
      record('enter')
      try {
        return run(name, args, ctx)
      } finally {
        sample.ms += performance.now() - at
        frame = parent
      }
    }
    observers.set(runtime, (site) => {
      if (!frame) return
      frame.site = site
      frame.sample.hits[site]++
    })
    samples = next
    events = []
    bytes = 2
    started = performance.now()
    release = dispose
    active = true
    runtime.fuel = fuel * 2 // Each charged operation now has one charged probe.
    runtime.module = copy
  }

  let release: (() => void) | undefined
  function stop() {
    release?.()
    release = undefined
    active = false
    observers.delete(runtime)
    runtime.module = original
    runtime.fuel = fuel
  }
  function read(name: string) {
    return {
      active,
      events,
      sites: samples.get(name)?.hits,
      functions: Array.from(samples.values(), ({ name, calls, hits, ms }) => ({
        name,
        calls,
        ms,
        work: hits.reduce((a, b) => a + b, 0),
      }))
        .filter((x) => x.calls)
        .sort((a, b) => b.work - a.work),
    }
  }
  return { original, read, start, stop, record }
}
