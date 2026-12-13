// From workbench run node < path/to/01-probe.cjs.
const {outputFiles} = require('esbuild').buildSync({
  stdin:{contents:`
import {compileComponent} from './workstation/jsx'
import {decodeModules} from './bytecode'
import {ModuleSession} from '../compiler-toolkit/apps/js/src/browser.ts'
const wire=compileComponent({entry:'run.js',files:{'run.js':'export async function run(request){const value=await request(); return value+1}'}})
const session=new ModuleSession(decodeModules(wire), {globals:{Promise}})
const entry=session.run()
session.runtime.onAsync=e=>console.log(e.phase,e.fn,e.id,e.offset,Object.keys(e))
entry.run(()=>Promise.resolve(41)).then(value=>console.log('reply',value))

`,resolveDir:process.cwd()},
  platform:'node',nodePaths:['node_modules'],write:false,bundle:true,conditions:['ctk-source']
})
new Function('require',outputFiles[0].text)(require)
