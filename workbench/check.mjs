import { build } from 'esbuild'
import { toolkit } from './toolkit.mjs'
await build({
  entryPoints: ['check.ts'],
  outfile: 'dist/check.cjs',
  platform: 'node',
  bundle: true,
  conditions: ['ctk-source'],
  nodePaths: ['node_modules'],
  plugins: [await toolkit()],
})
await import('./dist/check.cjs')
