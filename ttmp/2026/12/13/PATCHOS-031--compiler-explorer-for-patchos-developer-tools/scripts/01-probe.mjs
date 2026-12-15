// From workbench run node --input-type=module < ../ttmp/.../scripts/01-probe.mjs
import {build} from 'esbuild'
const code = `
import {compileSource,translate,HostRuntime} from '../compiler-toolkit/apps/js/src/browser'
import {Tracer} from '@go-go-golems/ctk-workbench/trace'
import {compare} from '@go-go-golems/ctk-workbench'
import {tk} from '@go-go-golems/compiler-toolkit'
import {cfgSvg} from '@go-go-golems/ctk-workbench/page'
const {program}=compileSource("function inc(n){return n+1} publish(inc)")
const {module}=translate(program)
let n=0, inc
const rt=new HostRuntime(module,{publish:x=>{inc=x}})
rt.main()
console.log("base",inc(1),module.fns.map(f=>f.name))
const copy=module.clone()
copy.ir.op("patch_hit",{result:false,effect:"write",attrs:{index:"int"},eval:()=>{n++}})
const fn=copy.fn('inc')
const tracer=new Tracer(['inc'],()=> 'ign',()=> 'ign',undefined,true)
tk.instrument(tracer.instruments(),()=>{
 tk.stage('Profile',()=>{for(const b of fn.blocks)for(const v of [...b.values()]) if(!['arg','phi'].includes(v.kind))fn.builder(v).patch_hit({index:n++})},fn)
})
n=0
rt.module=copy
const value=inc(2)
rt.module=module
const snap=tracer.result().functions.inc
console.log("profile",value,n,"restored",inc(3),n,snap.map(s=>s.stage))
const [a,b]=snap.map(s=>s.ir)
console.log(a.lines.map(l=>l.text),compare(a,b).counts,cfgSvg(a,0).slice(0,140))
`
const out = await build({stdin:{contents:code, resolveDir:process.cwd()},write:false,bundle:true,platform:'node',conditions:['ctk-source'],nodePaths:['node_modules']})
new Function(out.outputFiles[0].text)()
