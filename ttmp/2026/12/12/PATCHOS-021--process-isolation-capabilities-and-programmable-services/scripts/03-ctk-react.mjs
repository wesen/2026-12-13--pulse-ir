// Run from workbench with Node, passing the Playwright module path.
// Requires Acorn resolvable from compiler-toolkit/apps/js. CTK front-end runs in Node.
// Only the local component below is executed. The two message ports simulate the OS reply.
import { resolve } from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(resolve('package.json'))
const { build, transform } = require('esbuild')
const opts = {
  write: false,
  nodePaths: ['node_modules'],
  conditions: ['ctk-source'],
  bundle: true,
  logLevel: 'silent',
}
async function pack(contents, params) {
  try {
    return (
      await build({
        ...opts,
        stdin: { contents, resolveDir: process.cwd() },
        ...params,
      })
    ).outputFiles[0].text
  } catch (e) {
    console.log(e.errors?.slice(0, 3).map((x) => [x.text, x.location?.file]))
    process.exit(1)
  }
}
const src = await pack(
  "export {compileSource} from '../compiler-toolkit/apps/js/src/front/generate.ts'; export {translate} from '../compiler-toolkit/apps/js/src/translate.ts';export {HostRuntime} from '../compiler-toolkit/apps/js/src/runtime.ts'",
  { platform: 'node', format: 'cjs' },
)
const api = {}
new Function('exports', 'module', 'require', src)(api, api, require)
const { compileSource, translate, HostRuntime } = api.exports
const jsx = `function Counter(){
 const [count,setCount]=React.useState(0)
 React.useEffect(()=>{log("effect",count);return ()=>log("cleanup",count)},[count])
 return <button onClick={()=>os.call("demo","step",{}).then(reply=>setCount(n=>n+reply.increment))}>Count {count}</button>
}
publish(Counter)`
const { code } = await transform(jsx, { loader: 'jsx', jsx: 'transform' })
const { program, refused } = compileSource(code)
const { module: ign, skipped } = translate(structuredClone(program))
console.log(
  'program',
  program.functions.size,
  'refused',
  refused.length,
  'skipped',
  skipped.length,
  'ign',
  ign.fns.map((f) => f.name),
)
console.log(
  'async check',
  compileSource('async function save(){ await storage.save() }').refused.map(
    (r) => r.error.message,
  ),
)
const serial = JSON.stringify(program, (_, v) =>
  v instanceof Map ? { asMap: [...v] } : v,
)
console.log(
  'bytes',
  Buffer.byteLength(jsx),
  Buffer.byteLength(code),
  Buffer.byteLength(serial),
)

const pagecode = `import {translate} from '../compiler-toolkit/apps/js/src/translate.ts'
import {HostRuntime} from '../compiler-toolkit/apps/js/src/runtime.ts'
import React from 'react'
import {createRoot} from 'react-dom/client'
window.mount=(program)=>{
const {module:ign,skipped}=translate(program)
let Counter
const logs=window.logs=[]
const {port1,port2}=new MessageChannel()
port2.onmessage=({data})=>{logs.push(data);port2.postMessage({increment:1})}
const os={call:(...args)=>new Promise(resolve=>{port1.onmessage=e=>resolve(e.data);port1.postMessage(args)})}
const rt=new HostRuntime(ign,{os,React,log:(...xs)=>logs.push(xs),publish:f=>Counter=f})
rt.main()
const root=createRoot(document.getElementById('root'))
root.render(React.createElement(Counter))
window.stopApp=()=>{root.unmount();return {logs,calls:[...rt.calls]}}
}`
const runtime = await pack(pagecode, {
  platform: 'browser',
  format: 'iife',
  minify: true,
  plugins: [
    {
      name: 'drop-unused-node-import',
      setup(b) {
        b.onResolve({ filter: /^node:crypto$/ }, (args) => ({
          path: args.path,
          external: true,
          sideEffects: false,
        }))
      },
    },
  ],
})
console.log('runtime includes crypto?', runtime.includes('node:crypto'))
const { chromium } = require(process.argv[2])
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage({ offline: true })

  p.on('pageerror', (e) => console.log(e.message))
  await p.setContent('<div id="root"></div>')
  await p.addScriptTag({ content: runtime })
  await p.evaluate(
    (s) =>
      new Promise((resolve, reject) => {
        const { port1, port2 } = new MessageChannel()
        port1.onmessage = (e) => {
          try {
            window.mount(e.data)
            resolve()
          } catch (ex) {
            reject(ex)
          }
        }
        port2.postMessage(
          JSON.parse(s, (_, v) => (v?.asMap ? new Map(v.asMap) : v)),
        )
      }),
    serial,
  )
  const button = p.getByRole('button')
  console.log(await button.innerText())
  await button.click()
  await p.getByText('Count 1').waitFor()
  await button.click()
  await p.getByText('Count 2').waitFor()
  await p.waitForFunction(() =>
    window.logs.some(([op, k]) => op === 'effect' && k === 2),
  )
  const counter = await button.innerText()
  const result = await p.evaluate(() => window.stopApp())
  if (result.logs.at(-1)[0] !== 'cleanup' || result.logs.at(-1)[1] !== 2)
    throw Error('Unmount cleanup missing')
  console.log(counter, result)
} finally {
  await b.close()
}
