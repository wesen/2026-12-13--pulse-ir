import { unpackText } from '@go-go-golems/ctk-workbench'
import { blobText } from '@go-go-golems/ctk-workbench/page'
import { policy } from './kernel'
export const source = (name: string) => unpackText(blobText(name)!)
export async function spawn(name: string) {
  const url = URL.createObjectURL(
    new Blob([await source(name)], { type: 'text/javascript' }),
  )
  const worker = new Worker(url)
  URL.revokeObjectURL(url)
  return worker
}
export function call(
  worker: Worker,
  input: any,
  signal?: AbortSignal,
): Promise<any> {
  return new Promise((resolve, reject) => {
    const { port1, port2 } = new MessageChannel()
    const close = () => {
      port1.close()
      clearTimeout(timer)
      signal?.removeEventListener('abort', cancel)
    }
    const cancel = () => {
      close()
      reject(Error('Cancelled or timed out'))
    }
    const timer = setTimeout(cancel, policy.timeout)
    if (signal?.aborted) return cancel()
    signal?.addEventListener('abort', cancel, { once: true })
    port1.onmessage = ({ data }) => {
      close()
      data.error ? reject(Error(data.error)) : resolve(data.value)
    }
    worker.postMessage(input, [port2])
  })
}
