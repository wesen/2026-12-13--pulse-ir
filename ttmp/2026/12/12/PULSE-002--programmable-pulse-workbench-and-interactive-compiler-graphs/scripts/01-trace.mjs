// From repository root: node ttmp/.../scripts/01-trace.mjs
import { build } from '../../../../../../workbench/node_modules/esbuild/lib/main.js'
import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const require = createRequire(import.meta.url)
for (const patched of [false, true]) {
  console.log(patched ? 'With tree locations' : 'Baseline')
  const { outputFiles } = await build({
    absWorkingDir: resolve('workbench'),
    entryPoints: [new URL('./02-measure.ts', import.meta.url).pathname],
    nodePaths: ['node_modules'],
    conditions: ['ctk-source'],
    platform: 'node',
    alias: { 'pulse-app': resolve('workbench') },
    write: false,
    bundle: true,
    plugins: [
      {
        name: 'probe',
        setup(builder) {
          if (patched)
            builder.onLoad(
              { filter: /\/wasm\/structure\.ts$/ },
              async ({ path }) => {
                const original = await readFile(path, 'utf8')
                const contents = original
                  .replace(
                    '  const ins = (i: Instr,',
                    `
  function mark(node:Node, v:AnyValue) {
    for (let p = v; p; p = p.origin()[0]) {
      if(p.loc) { node.loc = p.loc; break }
    }
    return node
  }
  const ins = (i: Instr,`,
                  )
                  .replace(
                    'return ins(instrOf(a));',
                    'return mark(ins(instrOf(a)),a);',
                  )
                  .replace(
                    '=> ins(instrOf(v), ...(v.args as AnyValue[]).map((a, i) => use(v, i, a)));',
                    '=> mark(ins(instrOf(v), ...(v.args as AnyValue[]).map((a, i) => use(v, i, a))),v);',
                  )
                if (!contents.includes('=> mark(ins(instrOf(v)'))
                  throw Error('Probe needs updated tree construction sites')
                return { contents, loader: 'ts' }
              },
            )
          builder.onLoad(
            { filter: /\/pulse\/src\/ctk\.mjs$/ },
            async ({ path }) => {
              // Attach unique synthetic wire locations without changing the checkout.
              const original = await readFile(path, 'utf8')
              const contents = original
                .replace(
                  'for (const i of x.ops) {',
                  'for (const [j,i] of x.ops.entries()) { b.loc(f.name+"/"+x.name+":"+(j+1)+":1",i.op);',
                )
                .replace('const t = x.term;', 'b.loc(null); const t = x.term;')
              return { contents, loader: 'js' }
            },
          )
        },
      },
    ],
  })
  const examples = []
  new Function('require', 'examples', outputFiles[0].text)(require, examples)
  if (patched) {
    const template = await readFile(
      new URL('./03-reader.html', import.meta.url),
      'utf8',
    )
    await writeFile(
      new URL('../design-doc/trace.html', import.meta.url),
      template.replace('/*ARTIFACTS*/', () =>
        JSON.stringify(examples).replaceAll('<', '\\u003c'),
      ),
    )
  }
}
