// Run from workbench. Save binaries next to the script in sources using argv[2].
import {build} from 'esbuild'
import {writeFileSync} from 'node:fs'
const code=`
import {examples,exampleFiles} from './workstation/apps/examples'
import {PatchSDK} from './workstation/sdk'
import {componentSource} from './workstation/runtime'
import {compileComponent} from './workstation/jsx'
import {decode} from './bytecode'
import {translate,HostRuntime} from '../compiler-toolkit/apps/js/src/browser.ts'
import {compileHosted} from './ctk-js-wasm/compile'
import {linkHosted} from './ctk-js-wasm/session'
const results=[]
for(const [name,text] of Object.entries(examples)){
 let bundle
 new Function("PatchSDK","publish","files",text)(PatchSDK,x=>bundle=x,exampleFiles[name]??{})
 for (const x of bundle.programs.filter(p=>p.dialect==='ctk-js/1')) {
 try{
 const wire=compileComponent(componentSource(x.wire),bundle.manifest.debug===true)
 const {module,skipped}=translate(decode(wire))
 if(skipped.length)throw Error(name)
 const image=compileHosted(module)
 const code=new WebAssembly.Module(image.bytes)
 const exports=WebAssembly.Module.exports(code).filter(x=>x.name.startsWith('js:'))
 if(exports.length!==module.fns.length)throw Error(name+' missing exports')
 results.push({name,functions:module.fns.length,exports:exports.length,integer:image.integers,sites:image.sites,imports:image.imports,bytes:image.bytes.length})
 if(name==='Counter'){
   let Counter,n=0
   const React={useState(){return [n,update=>{n=typeof update==='function'?update(n):update}]},createElement(tag,props,...children){return {tag,props,children}}}
   const rt=new HostRuntime(module,{React,publish:f=>{Counter=f}})
   const session=linkHosted(rt,image,code)
   rt.main()
   const [reset,inc]=Counter().children.at(-1).children
   inc.props.onClick()
   if(n!==1)throw Error('Increment')
   n=2147483647
   inc.props.onClick()
   if(n!==2147483648)throw Error('Overflow')
   reset.props.onClick()
   if(n!==0)throw Error('Reset')
   results.at(-1).calls=Object.fromEntries(session.stats)
   if([...session.stats.values()].some(x=>!x.calls))throw Error('missing execution')
   save(image.bytes)
 }
 }catch(e){console.error(name,e.stack?.slice(0,780));throw e}
 }
}
console.log(JSON.stringify(results,null,2))
`
const out=await build({stdin:{contents:code,resolveDir:process.cwd()},write:false,bundle:true,platform:'browser',conditions:['ctk-source'],nodePaths:['node_modules']})
new Function('save',out.outputFiles[0].text)(bytes=>{if(process.argv[2])writeFileSync(process.argv[2]+'/counter.wasm',bytes)})
