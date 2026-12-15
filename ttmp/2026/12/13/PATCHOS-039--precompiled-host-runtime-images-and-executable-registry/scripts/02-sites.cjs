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
  fs.writeFileSync(__dirname + '/../sources/02-sites.json', output + '\n')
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
    if(skipped.length) throw skipped[0].error
    let empty=0, sites=0
    const kinds=new Set(), odd=new Set()
    for (const f of module.fns) for(const b of f.blocks) for(const v of b.values()) {
      if(v.kind==='arg') continue
      sites++; kinds.add(v.kind)
      if(!Object.keys(v.attrs).length) empty++
      JSON.stringify(v.attrs,(_,x)=>{
        if(typeof x==='bigint'||typeof x==='symbol'||typeof x==='function'||x===undefined||typeof x==='number'&&(!Number.isFinite(x)||Object.is(x,-0)))odd.add(v.kind+' '+String(x))
        return x
      })
    }
    rows.push({name,sites,empty,kinds:kinds.size,odd:[...odd]})
  }
}
globalThis.probe=rows
`))
