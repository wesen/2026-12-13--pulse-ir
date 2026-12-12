import { toolkit, browserJS } from './toolkit.mjs'
import { build } from 'esbuild'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { singleHtml, packBlob } from '@go-go-golems/ctk-workbench/build'

async function bundle(entry) {
  const result = await build({
    entryPoints: [entry],
    plugins: [
      browserJS(),
      ...(entry.includes('compiler') ? [await toolkit()] : []),
    ],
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
export async function documentPage({
  name,
  title,
  entry,
  styles,
  workers,
  resources = {},
  hosted,
  out = 'dist',
  body = '<div id="app"><header></header><main class="dock"></main></div>',
}) {
  const page = singleHtml({
    title,
    connect: "'none'",
    body,
    css:
      css +
      (await Promise.all(styles.map((file) => readFile(file, 'utf8')))).join(
        '\n',
      ),
    scripts: [await bundle(entry)],
    blobs: {
      ...Object.fromEntries(
        Object.entries(resources).map(([k, t]) => [k, packBlob(t)]),
      ),
      ...Object.fromEntries(
        await Promise.all(
          Object.entries(workers).map(async ([key, path]) => [
            key,
            packBlob(await bundle(path)),
          ]),
        ),
      ),
    },
  })
  // Chrome file URLs require a data URL for the worklet. Only bundled code uses this scheme.
  const html = page.replace(
    "'wasm-unsafe-eval' blob:",
    "'wasm-unsafe-eval' blob: data:",
  )
  await mkdir(out, { recursive: true })
  const output = out + '/' + name + '.html'
  await writeFile(output, html)
  console.log(output, Buffer.byteLength(html), 'bytes')
  if (hosted) {
    await mkdir('dist/' + hosted, { recursive: true })
    await writeFile(
      'dist/' + hosted + '/app.json',
      await readFile(name === 'pulse' ? 'app.json' : 'os/app.json'),
    )
    await writeFile(
      'dist/' + hosted + '/' + name + '.html',
      html.replace("connect-src 'none'", "connect-src 'self'"),
    )
  }
}
