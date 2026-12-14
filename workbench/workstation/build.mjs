import { readFile, readdir } from 'node:fs/promises'
const paths = ['', 'apps/']
const modules = {}
for (const base of paths) {
  for (const file of await readdir('workstation/' + base)) {
    if (/\.tsx?$/.test(file) && file !== 'check.ts')
      modules[base + file] = await readFile(
        'workstation/' + base + file,
        'utf8',
      )
  }
}
for (const file of [
  'ctk-js-wasm/abi.ts',
  'ctk-js-wasm/compile.ts',
  'ctk-js-wasm/session.ts',
  'ctk-js-wasm/worker.ts',
  'ctk-js-wasm/inspect.ts',
  'os/kernel.ts',
  'os/compile.ts',
  'audio.ts',
  'bytecode.ts',
  'eval-tools.ts',
  'pulse/processor.worklet.mjs',
])
  modules[file] = await readFile(file, 'utf8')
import { documentPage } from '../document.mjs'
await documentPage({
  name: 'patchos',
  out: 'workstation/dist',
  body: '<div id="desktop"></div>',
  title: 'PatchOS / Workstation',
  entry: 'workstation/main.tsx',
  hosted: 'workstation-slop',
  liveApp: 'workstation-live',
  isolatedFrames: true,
  styles: [
    'workstation/style.css',
    'workstation/coding.css',
    'workstation/explorer.css',
    'workstation/services.css',
  ],
  resources: { sources: JSON.stringify(modules) },
  workers: {
    hosted: 'ctk-js-wasm/worker.ts',
    model: 'workstation/model-compiler.worker.ts',
    builder: 'workstation/author.worker.ts',
    policy: 'workstation/policy.worker.ts',
    coding: 'workstation/coding.worker.ts',
    jsx: 'workstation/jsx.worker.ts',
    echo: 'workstation/echo.worker.ts',
    compiler: 'workstation/compiler.worker.ts',
    processor: 'pulse/processor.worklet.mjs',
  },
})
