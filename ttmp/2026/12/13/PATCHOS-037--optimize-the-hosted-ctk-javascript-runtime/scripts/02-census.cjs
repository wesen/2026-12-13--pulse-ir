// Run with Node from workbench. The script only writes the ticket result.
const fs = require('node:fs')
const local = require('node:module').createRequire(
  process.cwd() + '/package.json',
)
const { buildSync } = local('esbuild')
function run(code) {
  const result = buildSync({
    stdin: {
      contents: code,
      loader: 'ts',
      resolveDir: process.cwd() + '/ctk-js-wasm',
    },
    platform: 'browser',
    bundle: true,
    nodePaths: ['node_modules'],
    conditions: ['ctk-source'],
    write: false,
  })
  return new Function(
    result.outputFiles[0].text + '\nreturn globalThis.probe',
  )()
}
function save(result) {
  const output = JSON.stringify(result, null, 2)
  fs.writeFileSync(__dirname + '/../sources/02-census.json', output + '\n')
  console.log(output)
}

save(
  run(`
import {examples,exampleFiles} from '../workstation/apps/examples'
import {PatchSDK} from '../workstation/sdk'
import {componentSource} from '../workstation/runtime'
import {compileComponent} from '../workstation/jsx'
import {decode} from '../bytecode'
import {translate} from '../../compiler-toolkit/apps/js/src/browser.ts'
const rows=[]
for(const [name,source] of Object.entries(examples)){
  let b
  new Function("PatchSDK","publish","files",source)(PatchSDK,x=>b=x,exampleFiles[name]??{})
  for(const p of b.programs.filter(p=>p.dialect==='ctk-js/1')){
    const wire=compileComponent(componentSource(p.wire),b.manifest.debug===true)
    const {module,skipped}=translate(decode(wire))
    if(skipped.length)throw skipped[0].error
    const row={name,br:0,pair:0,functions:module.fns.length}
    for(const f of module.fns)for(const b of f.blocks){
      const vs=b.values()
      const br=vs.at(-1),test=vs.at(-2)
      if(br?.kind!=='br')continue
      row.br++
      if(test?.kind==='to_boolean'&&test.uses.length===1&&br.own[0]===test && br.args.filter(x=>x===test).length===1)row.pair++
    }
    rows.push(row)
  }
}
globalThis.probe={rows,totals:rows.reduce((t,x)=>({functions:t.functions+x.functions,br:t.br+x.br,pair:t.pair+x.pair}),{functions:0,br:0,pair:0})}
`),
)
