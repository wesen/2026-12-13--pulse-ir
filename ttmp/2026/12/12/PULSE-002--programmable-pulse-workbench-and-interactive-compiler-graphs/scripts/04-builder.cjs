// Pass an installed Playwright package path. Test only the source-location mechanism.
const {chromium}=require(process.argv[2])
async function main(){
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage()
  await page.goto(require('node:url').pathToFileURL('workbench/dist/pulse.html').href)
  const result=await page.evaluate(async()=>{
    const source=[
      'const f = x => x.mul(0.72)',
      'const x = {mul(k){return [k,new Error().stack]}}',
      'postMessage(f(x))',
      '//# sourceURL=pulse-draft.js'
    ].join('\n')
    const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
    const worker=new Worker(url)
    try{
      return await new Promise((resolve,reject)=>{
        worker.onmessage=e=>resolve(e.data)
        worker.onerror=e=>reject(Error(e.message))
      })
    }finally{worker.terminate(); URL.revokeObjectURL(url)}
  })
  console.log(browser.version(),result)
 }finally{await browser.close()}
}
main()
