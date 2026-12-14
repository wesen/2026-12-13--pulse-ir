// From workbench, pass Playwright as the first argument.
const { build } = require(
  require.resolve('esbuild', { paths: [process.cwd()] }),
)
const { chromium } = require(process.argv[2])
const { writeFileSync } = require('node:fs')
async function main() {
  const js = await build({
    stdin: {
      contents: `import {examples,exampleFiles} from './workstation/apps/examples'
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

import {linkHosted} from './ctk-js-wasm/session'
import {emitHosted} from './ctk-js-wasm/compile'
import {HostRuntime} from '../compiler-toolkit/apps/js/src/browser.ts'
import {policy} from './os/kernel'
function build(kind,program){
 const numeric=kind==='counter'
 const {image,output}=emitHosted(translate(program).module)
 const code=new WebAssembly.Module(image.bytes)
 const modes=['ign','general']
 const withoutI32={...output.module,exports:output.module.exports.filter(x=>!x.name.startsWith('i32:'))}
 const general=new WebAssembly.Module(encode(withoutI32))
 if(numeric)modes.push('auto')
 const runs=modes.map(mode=>{
   let root,fn
   const React={useState(){return [0,update=>{fn=update}]},createElement(tag,props,...children){return {tag,props,children}}}
   const runtime=new HostRuntime(translate(program).module,{React,publish:f=>{root=f}})
   runtime.fuel=policy.work
   const linked= mode==='ign'?null:linkHosted(runtime,image,mode==='general'?general:code)
   runtime.main()
   if(numeric)root().children.at(-1).children.at(-1).props.onClick()
   else fn=root
   if(fn(numeric?2147483647:{count:2147483647})!==2147483648)throw Error('Overflow guard')
   return {mode,fn,stats:linked?.stats.get(numeric?'f0':'read')}
 })
 const input=numeric?41:{count:41}
 function time(run,n){
   const fn=run.fn
   let total=0
   const from=performance.now()
   for(let i=0;i<n;i++)total+=fn(input)
   const ms=performance.now()-from
   if(total!==42*n)throw Error('checksum '+total)
   return {mode:run.mode,n,total,ms,nsPerCall:ms*1e6/n}
 }
 // Use the same invocation count for the contenders. Two endpoint errors
 // together should contribute <=1% at the smallest positive observed tick.
 let n=1
 while(Math.min(...runs.map(r=>time(r,n).ms))<targetMs)n*=2
 const samples=[]
 for(let round=0;round<runs.length;round++){
   for(let j=0;j<runs.length;j++)samples.push({round,...time(runs[(j+round)%runs.length],n)})
 }
 const summary=runs.map(r=>{
    const times=samples.filter(x=>x.mode===r.mode).map(x=>x.nsPerCall).sort((a,b)=>a-b)
    const i=Math.floor(times.length/2)
    return {mode:r.mode,nsPerCall:times.length%2?times[i]:(times[i-1]+times[i])/2,countsIncludingCalibration:r.stats}
 })
 if(numeric && (!runs[2].stats.integer||runs[2].stats.bailouts!==1||runs[1].stats.integer))throw Error('Wrong path')
 return {kind,bytes:image.bytes.length,integer:image.integers,n,samples,summary}
}
let start=performance.now(),tick=0
while(!tick)tick=performance.now()-start
const targetMs=2*tick/0.01
globalThis.bench={tick,targetMs,results:[build('counter',prog),build('object',decode(compileComponent("function read(row){return row.count+1} publish(read)")))]}
`,
      resolveDir: process.cwd(),
    },
    minify: true,
    bundle: true,
    platform: 'browser',
    conditions: ['ctk-source'],
    nodePaths: ['node_modules'],
    write: false,
  })
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage()
    page.on('pageerror', (e) => console.error(e.stack))
    await page.addScriptTag({ content: js.outputFiles[0].text })
    const result = await page.evaluate(() => globalThis.bench)
    if (!result) throw Error('Missing results')
    result.browser = browser.version()
    writeFileSync(
      __dirname + '/../sources/02-compare.json',
      JSON.stringify(result, null, 2) + '\n',
    )
    console.log(
      result.results
        .map((x) => [
          x.kind,
          x.n,
          x.summary.map((r) => [r.mode, Math.round(r.nsPerCall)]),
        ])
        .map((x) => JSON.stringify(x)),
    )
  } finally {
    await browser.close()
  }
}
main()
