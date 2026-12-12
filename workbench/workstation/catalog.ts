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
    title: 'App Studio',
    icon: '{ }',
    description: 'Build an application',
    component: Builder,
    rights: {},
  },
]
