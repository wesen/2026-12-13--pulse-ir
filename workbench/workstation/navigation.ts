import { service, guestServices, delegate } from './runtime'
import { record, records } from './files'

export function registerNavigation(apps, open) {
  service('journal', {
    bookmarks: ({ items }) =>
      items
        ? record('bookmarks', { items })
        : (records().find((r) => r.key === 'bookmarks')?.items ?? []),
    draft: ({ key, value }) => {
      if (!key.startsWith('draft/')) throw Error('Invalid draft')
      return record(key, value)
    },
  })
  service('hypertext', {
    async open({ path, base }, c) {
      const call = delegate(c)
      if (path === 'patch://help/start')
        return {
          text: '# PatchOS field guide\n\n[Welcome](patch://workspace/Documents/Welcome.md) · [Applications](patch://apps) · [Programs](patch://programs)\n\n## Create a visual note\n\nDraw in Paint and save Study.png. Open Markdown and insert the picture. Save your note and enter its address here.\n\n    patch://workspace/Documents/Note.md\n\n## Make an instrument\n\nOpen App Studio to edit the example packages. Build and review permissions before playing.',
        }
      if (path === 'patch://apps' || path === 'patch://programs')
        return {
          plain: true,
          text:
            path === 'patch://apps'
              ? apps()
                  .map((a) => a.title)
                  .join('\n')
              : apps()
                  .flatMap((a) => a.bundle?.programs ?? [])
                  .map((p) => p.name + ' · ' + p.dialect)
                  .join('\n'),
        }
      if (/^https?:\/\//i.test(path)) return { external: new URL(path).href }
      const file = await call('files', 'resolve', {
        base,
        path: decodeURIComponent(path.replace(/^patch:\/\/workspace\//, '/')),
      })
      if (file.mime.startsWith('image/')) return { image: file }
      const n = await call('files', 'readText', { id: file.id })
      return { text: n.text, plain: !n.name.endsWith('.md'), base: n.parent }
    },
  })

  service('launcher', {
    async open({ title, id }, c) {
      if (title !== 'Image Viewer') throw Error('Unknown viewer')
      const file = await delegate(c)('files', 'resolve', { base: id, path: '' })
      if (!file.mime.startsWith('image/')) throw Error('Select an image')
      await open(title, file)
      return { title }
    },
  })
  for (const service of ['hypertext', 'journal', 'launcher'])
    guestServices.add(service)
}
