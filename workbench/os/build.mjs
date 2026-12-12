import { documentPage } from '../document.mjs'
await documentPage({
  name: 'patchos',
  title: 'PatchOS / Service desktop',
  entry: 'os/main.tsx',
  styles: ['pulse.css', 'os/desktop.css'],
  workers: { ui: 'os/ui.worker.ts' },
})
