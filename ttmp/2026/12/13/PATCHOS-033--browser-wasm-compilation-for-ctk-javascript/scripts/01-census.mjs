import {build} from 'esbuild'
const code=`
import {examples,exampleFiles} from './workstation/apps/examples'
import {PatchSDK} from './workstation/sdk'
import {componentSource} from './workstation/runtime'
import {compileComponent} from './workstation/jsx'
import {decode} from './bytecode'
import {translate} from '../compiler-toolkit/apps/js/src/browser.ts'
import {speculateGeneric,speculate} from '../compiler-toolkit/apps/js/src/speculate.ts'
let total=0,accepted=0,apps=0
for(const [name,text] of Object.entries(examples)){
 let bundle
 new Function("PatchSDK","publish","files",text)(PatchSDK,x=>bundle=x,exampleFiles[name]??{})
 for (const x of bundle.programs.filter(p=>p.dialect==='ctk-js/1')) {
 const wire=compileComponent(componentSource(x.wire),bundle.manifest.debug===true)
 const {module,skipped}=translate(decode(wire))
 if(skipped.length)throw Error(name)
 const g=speculateGeneric(module),i=speculate(module)
 const union=new Set([...g.tjs.fns,...i.tjs.fns].map(f=>f.name))
 console.log(name,module.fns.length,g.tjs.fns.length,i.tjs.fns.length,[...union].slice(0,5))
 total+=module.fns.length
 accepted+=union.size
 apps++
 }
}
console.log({total,accepted,apps})
`
const out = await build({stdin:{contents:code,resolveDir:process.cwd()},write:false,bundle:true,platform:'node',conditions:['ctk-source'],nodePaths:['node_modules']})
new Function(out.outputFiles[0].text)()
