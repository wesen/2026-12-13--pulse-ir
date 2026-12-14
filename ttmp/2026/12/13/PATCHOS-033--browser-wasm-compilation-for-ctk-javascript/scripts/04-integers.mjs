// From workbench, pipe this file to node --input-type=module.
import {build} from 'esbuild'
const code=`
import {mid,optimizeMid,verifyMid} from '@go-go-golems/ctk-mid'
import {wasmBinary} from '@go-go-golems/ctk-backend/wasm'
import {compileSource,translate} from '../compiler-toolkit/apps/js/src/browser.ts'
import {lowerIntegers} from '../compiler-toolkit/apps/js/src/lower.ts'
const {module}=translate(compileSource('function add(x){return x+1}').program)
const program=lowerIntegers(module)
optimizeMid(program.ir)
const bytes=wasmBinary(program)
const m=new WebAssembly.Module(bytes)
console.log(program.names, bytes.length, new WebAssembly.Instance(m).exports.add(41))
`
const out=await build({stdin:{contents:code,resolveDir:process.cwd()},write:false,bundle:true,platform:'browser',conditions:['ctk-source'],nodePaths:['node_modules']})
new Function(out.outputFiles[0].text)()
