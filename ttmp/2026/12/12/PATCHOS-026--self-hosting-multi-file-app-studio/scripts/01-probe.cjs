// From workbench run node < path/to/01-probe.cjs.
const {outputFiles} = require('esbuild').buildSync({
  stdin:{contents:`
import {compileComponent} from './workstation/jsx'
import {size} from './workstation/runtime'
const entry='App.jsx'
const files={'App.jsx':'import {label} from "./label.js"; export default function App(){return <p>{label}</p>}', 'label.js':'export const label="Version A"'}
for(const text of ['export const label="Version A"', 'export const label="Version B"', 'export const label = (']) {
  files['label.js']=text
  try {
    const wire=compileComponent({entry,files})
    console.log(Object.keys(wire.files), wire.functions.length, size(wire), wire.functions.flatMap(f=>f.constants).filter(c=>String(c.value).startsWith('Version')))
  } catch(e){console.log(e.message)}
}
`,resolveDir:process.cwd()},
  platform:'node',nodePaths:['node_modules'],write:false,bundle:true,conditions:['ctk-source']
})
new Function('require',outputFiles[0].text)(require)
