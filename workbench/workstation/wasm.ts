import { policy, type Context } from '../os/kernel'
import { call, spawn } from '../os/host'
import { decode, type Executable } from '../bytecode'
import type { Image, CompilerTrace } from '../ctk-js-wasm/abi'

export type Prepared = {
  image: Image
  code: WebAssembly.Module
  compileMs: number
}

async function compile(wire: Executable, fn?: string) {
  const worker = await spawn('hosted')
  try {
    // The compiler runs translation, lowering, optimization and emission
    // in a single RPC. A cold Inspector already exceeded one RPC timeout.
    // Allow one existing worker budget per phase, including tracing.
    const phases = 4
    return await call(
      worker,
      { program: decode(wire), fn },
      undefined,
      phases * policy.timeout,
    )
  } finally {
    worker.terminate()
  }
}

async function prepare(wire: Executable): Promise<Prepared> {
  const start = performance.now()
  const image: Image = await compile(wire)
  const code = await WebAssembly.compile(image.bytes as Uint8Array<ArrayBuffer>)
  return { image, code, compileMs: performance.now() - start }
}

// Only cache by the checked wire in a bound package, never by a name or
// a cloned request. Every launch gets fresh imports and a fresh instance.
const pending = new WeakMap<Executable, Promise<Prepared>>()
export async function prepareWasm(wire: Executable, context: Context) {
  let result = pending.get(wire)
  if (!result) {
    result = prepare(wire).catch((error) => {
      pending.delete(wire)
      throw error
    })
    pending.set(wire, result)
  }
  return waitForCompiler(result, context)
}

const latest = new WeakMap<
  Executable,
  { fn: string; job: Promise<CompilerTrace> }
>()
export async function compilerTrace(
  wire: Executable,
  fn: string,
  context: Context,
) {
  let detail = latest.get(wire)
  if (detail?.fn !== fn) {
    const job: Promise<CompilerTrace> = compile(wire, fn).catch((error) => {
      if (latest.get(wire)?.job === job) latest.delete(wire)
      throw error
    })
    detail = { fn, job }
    latest.set(wire, detail)
  }
  const [trace, prepared] = await waitForCompiler(
    Promise.all([detail.job, pending.get(wire)]),
    context,
  )
  const original = prepared?.image.bytes
  if (
    original &&
    (original.length !== trace.bytes.length ||
      !original.every((v, i) => v === trace.bytes[i]))
  )
    throw Error('Traced module differs from prepared Wasm')
  return { ...trace, matched: !!original, compileMs: prepared?.compileMs }
}

async function waitForCompiler<T>(result: Promise<T>, context: Context) {
  // The worker RPC has its own watchdog. Keep its bounded compile time
  // separate from launch, which also links a full host-side translation.
  const release = context.holdDeadline?.()
  try {
    const ready = await result
    context.signal.throwIfAborted()
    return ready
  } finally {
    release?.()
  }
}
