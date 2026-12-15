// From workbench, provide Playwright as the first argument.
const { build } = require(
  require.resolve('esbuild', { paths: [process.cwd()] }),
)
const { chromium } = require(process.argv[2])
async function run() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage()
    const result = await build({
      stdin: {
        contents: `
 import React from 'react'
 import {createRoot} from 'react-dom/client'
 import {flushSync} from 'react-dom'
 import {compileComponent} from './workstation/jsx'
 import {decode} from './bytecode'
 import {translate} from '../compiler-toolkit/apps/js/src/browser.ts'
 const log=[]
 const root=createRoot(document.body.appendChild(document.createElement('div')))
 function Child(){React.useEffect(()=>{log.push('entered');return ()=>log.push('cleaned up')},[]);return null}
 flushSync(()=>root.render(React.createElement(Child)))
 flushSync(()=>root.render(null))
 log.push('after flush')
 const {port1,port2}=new MessageChannel()
 port1.onmessage=({data})=>{
   const {module}=translate(data)
   window.done={log,functions:module.fns.map(f=>f.name)}
 }
 port2.postMessage(decode(compileComponent('function Counter(){return 1} publish(Counter)')))
`,
        resolveDir: process.cwd(),
      },
      write: false,
      platform: 'browser',
      conditions: ['ctk-source'],
      nodePaths: ['node_modules'],
      bundle: true,
    })
    await page.addScriptTag({ content: result.outputFiles[0].text })
    await page.waitForFunction(() => window.done)
    console.log(JSON.stringify(await page.evaluate(() => window.done)))
  } finally {
    await browser.close()
  }
}
run()
