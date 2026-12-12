import { build } from 'esbuild'
import { toolkit, browserJS } from '../toolkit.mjs'
import assert from 'node:assert/strict'
const output = await build({
  entryPoints: ['workstation/main.tsx'],
  metafile: true,
  nodePaths: ['node_modules'],
  write: false,
  bundle: true,
  jsx: 'automatic',
  conditions: ['ctk-source'],
  plugins: [browserJS(), await toolkit()],
})
for (const [file, m] of Object.entries(output.metafile.inputs))
  if (file.startsWith('workstation/apps/')) {
    for (const { path } of m.imports)
      assert(
        !/^workstation\/(?!apps\/|sdk\.|public\.)/.test(path),
        file + ' imported ' + path,
      )
  }
await build({
  entryPoints: ['workstation/check.ts'],
  platform: 'node',
  nodePaths: ['node_modules'],
  bundle: true,
  outfile: 'workstation/dist/check.cjs',
  conditions: ['ctk-source'],
  plugins: [browserJS(), await toolkit()],
})
await import('./dist/check.cjs')
