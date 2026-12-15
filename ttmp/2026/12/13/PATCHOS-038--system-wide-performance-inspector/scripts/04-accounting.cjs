// Run with Node from workbench. No live desktop state is touched.
const fs = require('node:fs')
const { buildSync } = require('node:module').createRequire(
  process.cwd() + '/package.json',
)('esbuild')
const result = buildSync({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {Kernel} from './os/kernel'
import {sampler,trackTraffic} from './workstation/performance'
import {compileHosted} from './ctk-js-wasm/compile'
import {linkHosted,watchExecution} from './ctk-js-wasm/session'
import {compileComponent} from './workstation/jsx'
import {translateBuild} from './workstation/trace'
import {HostRuntime} from '../compiler-toolkit/apps/js/src/browser.ts'
function check(ok,what){if(!ok)throw Error(what)}
globalThis.fixture=(async()=>{
 const k=new Kernel(), o=k.owner('test')
 const traffic=trackTraffic(k)
 k.endpoint('data',{get:{check:x=>x===true,run:()=>7}})
 const g=k.grant(o,'reader','data',['get'])
 k.endpoint('reader',{read:{check:()=>true,run:(_,ctx)=>k.send(g,'get',true,ctx)}})
 await k.send(k.grant(o,'window','reader',['read']),'read',{})
 await k.send(g,'get','confidential').catch(()=>{})
 const t=traffic(o.id)
 check(t.attempts===3 && t.dispatches===2 && t.replies===2 && t.denied===1 && t.rootSamples===2,'attempts')
 k.events.length=0
 k.revoke(g)
 await k.send(g,'get',true).catch(()=>{})
 const denied=traffic(o.id)
 check(denied.attempts===4&&denied.denied===2&&!JSON.stringify(denied).includes('confidential'),'history, early denial or payload')
 const original=performance.now
 let now=0
 function create(source,globals){
   let run
   const module=translateBuild(compileComponent(source))
   const runtime=new HostRuntime(module,{...globals,publish(f){run=f}})
   const session=linkHosted(runtime,compileHosted(module))
   runtime.main()
   return {run,session}
 }
 const inner=create('function inner(){tick()} publish(inner)',{tick(){now+=3}})
 const outer=create('function outer(){nest()} publish(outer)',{nest(){now+=2;inner.run();now+=3}})
 const asyncGuest=create('async function wait(){tick();await Promise.resolve(1);tick()} publish(wait)',{Promise,tick(){now++}})
 const fail=create('function fail(){tick()} publish(fail)',{tick(){now++;throw Error('expected')}})
 performance.now=()=>now
 try{
   const stop=watchExecution()
   outer.run()
   try{fail.run()}catch(e){check(e.message==='expected','exception')}
   const wait=asyncGuest.run()
   now+=50
   await wait
   stop()
   inner.run()
   const times=[outer,inner,fail,asyncGuest].map(x=>x.session.activeMs)
   check(times.join()==='5,3,1,2','timing '+times)
   const sample=sampler(traffic)
   const audio={owner:o.id,live:true,revision:1,stats:{blocks:5},receivedMs:now}
   const read=()=>sample([],[],[audio],k.owners)
   const w={api:{owner:o},app:{bundle:{manifest:{title:'Window',id:'window'}}},session:{wasm:inner.session,preparation:{key:'same',bytes:123},executable:{name:'test'}}}
   const windowSample=()=>sample([w,w],[],[structuredClone(audio)],k.owners)
   const first=windowSample()
   now+=100
   audio.stats.blocks+=2;audio.receivedMs=now
   const next=windowSample()
   check(next.images===1&&next.imageBytes===123&&next.owners[0].rates.blocks===20,'audio or shared bytes')
   now+=100
   audio.revision++
   audio.receivedMs=now
   check(windowSample().owners[0].rates.blocks===undefined,'revision')
   k.destroy(o)
   check(!read().owners.length&&traffic(o.id).attempts===0,'exit')
   return {traffic:t,afterRevocation:denied,times,blocksPerSecond:next.owners[0].rates.blocks,uniqueBytes:first.imageBytes}
 }finally{performance.now=original}
})()
`,
  },
  platform: 'browser',
  nodePaths: ['node_modules'],
  conditions: ['ctk-source'],
  bundle: true,
  write: false,
})
new Function(result.outputFiles[0].text)()
globalThis.fixture.then((x) => {
  console.log(x)
  fs.writeFileSync(
    __dirname + '/../sources/04-accounting.json',
    JSON.stringify(x, null, 2) + '\n',
  )
})
