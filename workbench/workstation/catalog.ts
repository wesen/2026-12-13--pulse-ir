import { IR } from './apps/IR'
import { Inspector } from './apps/Inspect'
import { Builder } from './apps/Builder'
export const catalog: any[] = [
  {
    title: 'App Studio',
    icon: '{ }',
    description: 'Build an application',
    component: Builder,
    rights: { builder: ['verify', 'build'] },
  },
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
