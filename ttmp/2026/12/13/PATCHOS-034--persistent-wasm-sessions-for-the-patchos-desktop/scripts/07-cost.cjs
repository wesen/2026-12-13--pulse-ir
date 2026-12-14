// Run from workbench with Playwright module as argument.
const { build } = require(
  require.resolve('esbuild', { paths: [process.cwd()] }),
)
const { writeFileSync } = require('node:fs')
const { chromium } = require(process.argv[2])
async function main() {
  const worker = await build({
    stdin: {
      contents: `
 import {examples,exampleFiles} from './workstation/apps/examples'
 import {PatchSDK} from './workstation/sdk'
 import {componentSource} from './workstation/runtime'
 import {compileComponent} from './workstation/jsx'
 import {decode} from './bytecode'
 import {translate} from '../compiler-toolkit/apps/js/src/browser.ts'
 import {lowerHosted} from './ctk-js-wasm/compile'
 import {optimizeMid} from '@go-go-golems/ctk-mid'
 import {emitModule,encode} from '@go-go-golems/ctk-backend/wasm'
 self.onmessage=async ({data:name})=>{
  try{
   let bundle
   new Function("PatchSDK","publish","files",examples[name])(PatchSDK,x=>bundle=x,exampleFiles[name]??{})
   const w=bundle.programs.find(p=>p.dialect==='ctk-js/1').wire
   const wire=compileComponent(componentSource(w),bundle.manifest.debug===true)
   const program=decode(wire)
   const costs={name}
   let prev=performance.now()
   const lap=key=>{let now=performance.now();costs[key]=now-prev;prev=now}
   const {module}=translate(program)
   lap('translate')
   const {program:p}=lowerHosted(module)
   lap('lower')
   optimizeMid(p.ir)
   lap('optimize')
   const bytes=encode(emitModule(p.module,p.ir).module)
   lap('emit')
   await WebAssembly.compile(bytes)
   lap('native')
   postMessage({...costs,bytes:bytes.length})
  }catch(e){postMessage({error:e.stack})}
 }
 `,
      resolveDir: process.cwd(),
    },
    bundle: true,
    conditions: ['ctk-source'],
    nodePaths: ['node_modules'],
    minify: true,
    platform: 'browser',
    write: false,
  })
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage()
    const rows = await page.evaluate(async (text) => {
      const url = URL.createObjectURL(
        new Blob([text], { type: 'text/javascript' }),
      )
      const run = (worker, name) =>
        new Promise((r, j) => {
          worker.onerror = (e) => j(Error(e.message))
          worker.onmessage = (e) => r(e.data)
          worker.postMessage(name)
        })
      const rows = []
      for (const name of ['System Inspector', 'Coding Agent', 'Counter']) {
        const worker = new Worker(url)
        rows.push({ cache: 'fresh', ...(await run(worker, name)) })
        rows.push({ cache: 'warm compiler', ...(await run(worker, name)) })
        worker.terminate()
      }
      return rows
    }, worker.outputFiles[0].text)
    const result =
      JSON.stringify(
        { browser: browser.version(), unit: 'ms', rows },
        null,
        2,
      ) + '\n'
    writeFileSync(__dirname + '/../sources/07-cost.json', result)
    console.log(result)
  } finally {
    await browser.close()
  }
}
main()
