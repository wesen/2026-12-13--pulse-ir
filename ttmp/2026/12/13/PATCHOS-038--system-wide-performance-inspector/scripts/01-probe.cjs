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
  fs.writeFileSync(__dirname + '/../sources/01-probe.json', output + '\n')
  console.log(output)
}

// Observe an actual Kernel with a nested call and a rejected payload.
run(`
import {Kernel} from '../os/kernel'
globalThis.probe=(async()=>{
 const k=new Kernel(), owner=k.owner('fixture')
 const routes=[]
 const start=performance.now()
 k.observe=r=>routes.push({request:r.request,parent:r.parentRequest,root:r.root,owner:r.owner,from:r.from,to:r.to,phase:r.phase,ms:performance.now()-start})
 k.endpoint('data',{get:{check:x=>x===true,run:()=>7}})
 const get=k.grant(owner,'reader','data',['get'])
 k.endpoint('reader',{read:{check:()=>true,run:(_,ctx)=>k.send(get,'get',true,ctx)}})
 const read=k.grant(owner,'window','reader',['read'])
 const answer=await k.send(read,'read',{})
 await k.send(get,'get',false).catch(()=>{})
 const totals={}
 for(const r of routes) totals[r.phase]=(totals[r.phase]??0)+1
 return {answer,routes,totals,distinct:new Set(routes.map(r=>r.request)).size}
})()
`).then(save)
