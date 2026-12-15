// From workbench run node --input-type=module < ../ttmp/.../scripts/01-policy.mjs
import {build} from 'esbuild'
const code = `
import {compileComponent} from './workstation/jsx'
import {translateBuild,inspectFunction} from './workstation/trace'
import {HostRuntime} from '../compiler-toolkit/apps/js/src/browser'
const src='function select(q,p){return q.tasks.reduce((a,b)=>a.priority-p.weight*a.cost >= b.priority-p.weight*b.cost ? a : b).id}\\npublish(select)'
const wire=compileComponent(src)
const module=translateBuild(structuredClone(wire))
let choose
const runtime=new HostRuntime(module,{publish:f=>choose=f})
runtime.fuel=20000
runtime.main()
const tasks=[{id:'render',priority:8,cost:5},{id:'mix',priority:6,cost:1}]
console.log([0,1].map(weight=>choose({tasks},{weight})), runtime.fuel,JSON.stringify(wire).length,inspectFunction(wire,module,{fn:'select'}).steps[0].snap.blocks.length)
`
const out = await build({stdin:{contents:code, resolveDir:process.cwd()},write:false,bundle:true,platform:'node',conditions:['ctk-source'],nodePaths:['node_modules']})
new Function(out.outputFiles[0].text)()
