import { documentPage } from '../document.mjs'
await documentPage({
  name: 'patchos',
  out: 'workstation/dist',
  body: '<div id="desktop"></div>',
  title: 'PatchOS / Workstation',
  entry: 'workstation/main.tsx',
  styles: ['workstation/style.css'],
  workers: {
    builder: 'workstation/author.worker.ts',
    echo: 'workstation/echo.worker.ts',
    compiler: 'workstation/compiler.worker.ts',
    processor: 'pulse/processor.worklet.mjs',
  },
})
