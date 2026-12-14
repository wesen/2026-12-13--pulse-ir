import type { Context } from '../os/kernel'
import { call, spawn } from '../os/host'
import { decode, type Executable } from '../bytecode'
import type { Image } from '../ctk-js-wasm/abi'

export type Prepared = {
  image: Image
  code: WebAssembly.Module
  compileMs: number
}

async function compile(wire: Executable): Promise<Prepared> {
  const start = performance.now()
  const worker = await spawn('hosted')
  try {
    const image: Image = await call(worker, decode(wire))
    const code = await WebAssembly.compile(
      image.bytes as Uint8Array<ArrayBuffer>,
    )
    return { image, code, compileMs: performance.now() - start }
  } finally {
    worker.terminate()
  }
}

// Only cache by the checked wire in a bound package, never by a name or
// a cloned request. Every launch gets fresh imports and a fresh instance.
const pending = new WeakMap<Executable, Promise<Prepared>>()
export async function prepareWasm(wire: Executable, context: Context) {
  let result = pending.get(wire)
  if (!result) {
    result = compile(wire).catch((error) => {
      pending.delete(wire)
      throw error
    })
    pending.set(wire, result)
  }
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
