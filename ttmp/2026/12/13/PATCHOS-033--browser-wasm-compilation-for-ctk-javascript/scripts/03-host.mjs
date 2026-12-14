// From workbench, pipe this file to node --input-type=module.
import {build} from 'esbuild'
const code=`
import {mid,optimizeMid,verifyMid} from '@go-go-golems/ctk-mid'
import {wasmBinary} from '@go-go-golems/ctk-backend/wasm'
const p=mid.program()
const ext=['externref']
const notify=p.importFunction('host','notify',ext,ext)
const run=p.declare('start',ext,ext)
p.define(run,(b,v)=>b.ret(b.call(v,{func:notify,ty:'externref'})))
p.exportFunction('start',run)
const program=p.finish()
optimizeMid(program.ir)
const bytes=wasmBinary(program)
let got
const {start}=new WebAssembly.Instance(new WebAssembly.Module(bytes),{host:{notify:x=>{got=x;return x}}}).exports
const obj={name:'setter',fn:v=>v+1}
const value=start(obj)
console.log({size:bytes.length,identity:value===obj && got===obj,answer:value.fn(41)})
for(const x of [undefined,null,-0,NaN,Symbol(),42n,()=>{}])if(!Object.is(start(x),x))throw Error('boundary failed')
console.log('7 additional identities retained')
`
const out=await build({stdin:{contents:code,resolveDir:process.cwd()},write:false,bundle:true,platform:'browser',conditions:['ctk-source'],nodePaths:['node_modules']})
new Function(out.outputFiles[0].text)()
