// Keep the submodule at its public commit. Apply the reviewable backend delta
// to a scratch copy, serving the modified units at their original module paths.
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, mkdir, copyFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, dirname, relative, join } from 'node:path'
export async function toolkit() {
  const root = resolve('../compiler-toolkit')
  const dir = await mkdtemp(join(tmpdir(), 'pulse-ctk-'))
  const files = new Map()
  try {
    const patch = await readFile('wasm-origins.patch', 'utf8')
    const paths = [...patch.matchAll(/^--- a\/(.+)$/gm)].map((m) => m[1])
    for (const name of paths) {
      await mkdir(dirname(join(dir, name)), { recursive: true })
      await copyFile(join(root, name), join(dir, name))
    }
    execFileSync(
      'git',
      ['apply', '--no-index', resolve('wasm-origins.patch')],
      { cwd: dir, stdio: 'inherit' },
    )
    for (const name of paths)
      files.set(name, await readFile(join(dir, name), 'utf8'))
  } finally {
    await rm(dir, { recursive: true })
  }
  return {
    name: 'ctk-origins',
    setup(builder) {
      builder.onLoad({ filter: /\/wasm\/.*\.ts$/ }, ({ path }) => {
        const contents = files.get(relative(root, path))
        if (contents) return { contents, loader: 'ts' }
      })
    },
  }
}
