import { toolkit } from './toolkit.mjs'
import { build } from 'esbuild'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { singleHtml, packBlob } from '@go-go-golems/ctk-workbench/build'

async function bundle(entry) {
  const result = await build({
    entryPoints: [entry],
    plugins: entry.includes('compiler') ? [await toolkit()] : [],
    bundle: true,
    write: false,
    minify: true,
    jsx: 'automatic',
    conditions: ['ctk-source'],
    nodePaths: ['node_modules'],
    platform: 'browser',
  })
  return result.outputFiles[0].text
}
const css = await readFile(
  new URL(import.meta.resolve('@go-go-golems/ctk-workbench/workbench.css')),
  'utf8',
)
const page = singleHtml({
  title: 'Pulse / Audio workbench',
  connect: "'none'",
  body: '<div id="app"><header></header><main class="dock"></main></div>',
  css: css + (await readFile('pulse.css', 'utf8')),
  scripts: [await bundle('app.tsx')],
  blobs: {
    evaluator: packBlob(await bundle('eval.worker.ts')),
    author: packBlob(await bundle('author.worker.ts')),
    compiler: packBlob(await bundle('pulse/compiler-ctk.worker.mjs')),
    processor: packBlob(await bundle('pulse/processor.worklet.mjs')),
  },
})
// Chrome file URLs require a data URL for the worklet. Only bundled code uses this scheme.
const html = page.replace(
  "'wasm-unsafe-eval' blob:",
  "'wasm-unsafe-eval' blob: data:",
)
await mkdir('dist', { recursive: true })
await writeFile('dist/pulse.html', html)
console.log('dist/pulse.html', Buffer.byteLength(html), 'bytes')
await mkdir('dist/slop', { recursive: true })
await writeFile('dist/slop/app.json', await readFile('app.json'))
await writeFile(
  'dist/slop/pulse.html',
  html.replace("connect-src 'none'", "connect-src 'self'"),
)
