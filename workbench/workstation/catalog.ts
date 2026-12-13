import { IR } from './apps/IR'
import { Inspector } from './apps/Inspect'
export const catalog: any[] = [
  {
    title: 'IR Studio',
    component: IR,
    rights: { compiler: ['compile'] },
    width: 1000,
    height: 640,
  },
  {
    title: 'System Inspector',
    component: Inspector,
    width: 1010,
    height: 660,
    rights: {
      telemetry: ['sources', 'watch', 'toggle', 'clear'],
      ui: ['list', 'inspect'],
      process: ['terminate', 'revoke'],
    },
  },
]
