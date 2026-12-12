import { documentPage } from '../document.mjs'
await documentPage({
  name: 'patchos',
  title: 'PatchOS / Service desktop',
  entry: 'os/main.tsx',
  styles: ['pulse.css', 'os/desktop.css'],
  workers: {compiler:'os/compiler.worker.ts',processor:'pulse/processor.worklet.mjs', ui: 'os/ui.worker.ts' },
})
