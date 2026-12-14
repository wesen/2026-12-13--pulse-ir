// Run with Node --conditions=ctk-source from workbench. CTK's Node entry
// needs its npm workspace dependencies (npm install in compiler-toolkit).
import fs from "node:fs"
import {transform} from 'sucrase'
import {resolve} from 'node:path'
const src=resolve(process.argv[2] ?? '../compiler-toolkit','apps/js/src')
const {compileSource,translate,HostRuntime}=await import(src+'/browser.ts')
const {compileProgram}=await import(src+'/tier.ts')
const jsx=fs.readFileSync('workstation/apps/examples.ts','utf8').split('function Counter() {')[1].split('publish(Counter)')[0]
const source=transform('function Counter() {'+jsx+'publish(Counter)',{transforms:['jsx'],production:true,disableESTransforms:true}).code
const {program,refused}=compileSource(source)
const {module,skipped}=translate(program)
console.log('refused',refused.length,'skipped',skipped.length, module.fns.map(x=>x.name))
const tier=compileProgram(module,{engine:'wasm'})
console.log(tier.engine.name,[...tier.compiled.keys()],tier.program.rejected)
let Counter, n=0
const React={useState(){return [n,update=>{n=typeof update==='function'?update(n):update}]},createElement(tag,props,...children){return {tag,props,children}}}
const rt=new HostRuntime(module,{React,publish:f=>{Counter=f}})
rt.compiled=tier.compiled
rt.main()
const tree=Counter()
const inc=tree.children.at(-1).children.at(-1)
console.log('button',inc.children,n)
inc.props.onClick()
console.log('after click',n,rt.compiledCalls,tier.stats,rt.calls)
tier.close()
