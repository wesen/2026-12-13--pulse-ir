import { IR } from './apps/IR'
import { Inspector } from './apps/Inspect'
import { Terminal } from './apps/Tools'
import { Settings } from './apps/Settings'
import { Music } from './apps/Music'
import { Browser } from './apps/Browser'
import { Paint, Viewer } from './apps/Paint'
import { Builder } from './apps/Builder'
import { Files, Document } from './apps/Files'
import { fileRights } from './files'
export const catalog: any[] = [
  {
    title: 'Files',
    icon: '▤',
    description: 'Workspace files',
    component: Files,
    rights: { files: fileRights },
    width: 760,
    height: 505,
  },
  ...['Markdown', 'Code Editor'].map((title, i) => ({
    title,
    icon: i ? '<>' : 'M↓',
    component: Document,
    mode: i ? 'code' : 'md',
    rights: {
      files: ['watch', 'list', 'read', 'createFile', 'resolve', 'write'],
      documents: ['transform'],
      clipboard: ['writeText', 'readText'],
    },
  })),
  {
    title: 'Paint',
    component: Paint,
    rights: {
      graphics: ['open', 'start', 'points', 'finish', 'undo', 'redo', 'png'],
      files: ['read', 'createFile', 'write'],
    },
    width: 940,
    height: 675,
  },
  {
    title: 'Image Viewer',
    component: Viewer,
    rights: { files: ['watch', 'list', 'read'] },
  },
  {
    title: 'Browser',
    component: Browser,
    rights: {
      hypertext: ['open'],
      registry: ['list'],
      files: ['watch', 'resolve', 'readText', 'read'],
    },
  },
  {
    title: 'Music Player',
    component: Music,
    rights: {
      files: ['watch', 'list', 'read'],
      player: ['scope', 'play', 'setParam', 'stop'],
    },
    height: 355,
  },
  {
    title: 'App Studio',
    icon: '{ }',
    description: 'Build an application',
    component: Builder,
    rights: {},
  },
  {
    title: 'Terminal',
    component: Terminal,
    rights: {
      workflow: ['run', 'cancel'],
      ui: ['list', 'inspect'],
      files: ['list', 'resolve', 'readText', 'mkdir'],
    },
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
    rights: { ui: ['list', 'inspect'], process: ['terminate', 'revoke'] },
  },
  {
    title: 'Settings',
    component: Settings,
    rights: { files: ['list'] },
    width: 650,
    height: 455,
  },
]
