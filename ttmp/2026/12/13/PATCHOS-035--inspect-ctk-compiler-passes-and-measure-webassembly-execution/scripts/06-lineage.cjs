// Run from workbench. Browser conditions match the standalone bundle.
const { buildSync } = require(
  require.resolve('esbuild', { paths: [process.cwd()] }),
)
const result = buildSync({
  stdin: {
    contents: `
import {examples,exampleFiles} from './workstation/apps/examples'
import {PatchSDK} from './workstation/sdk'
import {componentSource} from './workstation/runtime'
import {compileComponent} from './workstation/jsx'
import {decode} from './bytecode'
import {translate} from '../compiler-toolkit/apps/js/src/browser.ts'
import {compileHosted,lowerHosted} from './ctk-js-wasm/compile'
import {tk} from '@go-go-golems/compiler-toolkit'
import {Tracer} from '@go-go-golems/ctk-workbench/trace'
import {optimizeMid} from '@go-go-golems/ctk-mid'
import {emitModule,instrText,encode} from '@go-go-golems/ctk-backend/wasm'
const name='Counter'
let bundle
new Function("PatchSDK","publish","files",examples[name])(PatchSDK,x=>bundle=x,exampleFiles[name]??{})
const w=bundle.programs.find(p=>p.dialect==='ctk-js/1').wire
const wire=compileComponent(componentSource(w),bundle.manifest.debug===true)
const prog=decode(wire)
const tracer=new Tracer(['f0','i32:f0','js:f0'],()=> 'stage',f=>f.ir.name)
const plain=compileHosted(translate(prog).module)
const out=tk.instrument(tracer.instruments(),()=>{
 const {program}=lowerHosted(translate(prog).module)
 optimizeMid(program.ir)
 return emitModule(program.module,program.ir,{keepOrigins:true})
})
const bytes=encode(out.module)
const trace=tracer.result()

function history(v){
 return {ir:v.ir.name,ref:v.ref,name:v.kind,from:v.origin().map(history)}
}
globalThis.result=out.funcs.filter(f=>f.name.endsWith(':f0')).map(f=>({name:f.name,body:f.body.flatMap((i,k)=>i.op==='call'||i.op==='i32.add'?[{op:instrText(i),origin:f.contributors[k].map(history)}]:[])}))

`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'browser',
  conditions: ['ctk-source'],
  nodePaths: ['node_modules'],
  write: false,
})
const data = eval(result.outputFiles[0].text)
const json = JSON.stringify(globalThis.result, null, 2) + '\n'
require('node:fs').writeFileSync(
  __dirname + '/../sources/06-lineage.json',
  json,
)
console.log(json)
