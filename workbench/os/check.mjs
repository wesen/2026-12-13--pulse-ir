import { build } from 'esbuild'
import { toolkit } from '../toolkit.mjs'
await build({
  entryPoints: ['os/check.ts'],
  outfile: 'dist/check-os.cjs',
  platform: 'node',
  bundle: true,
  conditions: ['ctk-source'],
  nodePaths: ['node_modules'],
  plugins: [await toolkit()],
})
await import('../dist/check-os.cjs')
