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
      files: ['list', 'read', 'createFile', 'resolve', 'write'],
      documents: ['transform'],
    },
  })),
  {
    title: 'Paint',
    component: Paint,
    rights: { files: ['read', 'createFile', 'write'] },
    width: 940,
    height: 675,
  },
  {
    title: 'Image Viewer',
    component: Viewer,
    rights: { files: ['list', 'read'] },
  },
  {
    title: 'Browser',
    component: Browser,
    rights: { files: ['resolve', 'readText', 'read'] },
  },
  {
    title: 'Music Player',
    component: Music,
    rights: { files: ['list', 'read'], player: ['play', 'setParam', 'stop'] },
    height: 355,
  },
  {
    title: 'App Studio',
    icon: '{ }',
    description: 'Build an application',
    component: Builder,
    rights: {},
  },
]
