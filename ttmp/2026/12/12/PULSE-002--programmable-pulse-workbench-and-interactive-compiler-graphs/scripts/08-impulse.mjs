// Run from workbench. Resolve packages relative to the app.
import { createRequire } from 'node:module'
const { build } = createRequire(process.cwd() + '/package.json')('esbuild')
const { toolkit } = await import(process.cwd() + '/toolkit.mjs')
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: 'ts',
    contents: `
import {author} from './builder'
import {examples} from './examples'
import {installCTK} from './pulse/src/ctk.mjs'
import {inspect} from './inspection'
for(const delay of [128,256]){
 const api=author(0,{delay},48000)
 new Function("pulse",examples[0].code)(api.pulse)
 const b=api.finish(),a=installCTK(b.wire), r=inspect(a,b.controls,b)
 const {memory,process:run}=new WebAssembly.Instance(a.module,{}).exports
 const m=new Float32Array(memory.buffer)
 m[r.controls[0].base/4]=0.44
 m[0]=1
 const output=[]
 for(let block=0;block<5;block++){
  m.fill(0,128,256)
  run()
  for(let j=0;j<128;j++)if(m[128+j])output.push([block*128+j,m[128+j]])
  m.fill(0,0,128)
 }
 console.log(JSON.stringify({delay,state:r.stateBytes,work:r.work,bytes:r.wasmBytes,output}))
 if(delay===128)console.log(JSON.stringify({regions:r.regions,accesses:r.accesses,rows:r.rows.filter(row=>row.op.includes('mul')||row.op==='p.read')},null,2))
}
`,
  },
  platform: 'node',
  nodePaths: ['node_modules'],
  bundle: true,
  write: false,
  format: 'cjs',
  conditions: ['ctk-source'],
  plugins: [await toolkit()],
})
new Function('require', outputFiles[0].text)(createRequire(import.meta.url))
