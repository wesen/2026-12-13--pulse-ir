// Run from workbench with Playwright. Build historical variants in memory.
const local = require('node:module').createRequire(
  process.cwd() + '/package.json',
)
const { build } = local('esbuild')
const { chromium } = require(process.argv[2])
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
async function bundle(mode) {
  const code = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
import {compileHosted} from './ctk-js-wasm/compile'
import {linkHosted} from './ctk-js-wasm/session'
import {inspectHosted} from './ctk-js-wasm/inspect'
import {compileComponent} from './workstation/jsx'
import {translateBuild} from './workstation/trace'
import {HostRuntime} from '../compiler-toolkit/apps/js/src/browser.ts'
const mode='${mode}'
window.builds.push(source=>{
 const start=performance.now()
 const module=translateBuild(compileComponent(source))
 const image=compileHosted(module)
 const native=new WebAssembly.Module(image.bytes)
 const compileMs=performance.now()-start
 let fn
 const runtime=new HostRuntime(module,{publish(f){fn=f}})
 const linked=linkHosted(runtime,image,native)
 runtime.main()
 const cold=performance.now()
 if(fn({ok:true,yes:7,no:3})!==7)throw Error('cold')
 const coldMs=performance.now()-cold
 const visits=[]
 linked.hooks.observer={enter:()=>()=>{},step:i=>visits.push(i)}
 const before=linked.crossings
 const inputs=[true,false,undefined,null,0,-0,NaN,1,Infinity,'','test',{}]
 for(const ok of inputs){
   if(fn({ok,yes:7,no:3})!==(ok?7:3))throw Error('wrong branch')
 }
 const delta=linked.crossings-before
 let measured=0,check
 const Original=WebAssembly.Instance
 WebAssembly.Instance=new Proxy(Original,{construct(ctor,[code,imports]){
   for(const group of Object.values(imports))for(const [k,f] of Object.entries(group))
     group[k]=(...args)=>{measured++;return f(...args)}
   return new ctor(code,imports)
 }})
 const copy=new HostRuntime(translateBuild(compileComponent(source)),{publish(f){check=f}})
 try{linkHosted(copy,image,native)}finally{WebAssembly.Instance=Original}
 copy.main()
 measured=0
 for(const ok of inputs)check({ok,yes:7,no:3})
 if(mode!=='original' && measured!==delta)throw Error('counter mismatch')
 linked.hooks.observer=undefined
 let calls=0
 const marker={}
 try{fn({get ok(){calls++;throw marker}})}catch(e){if(e!==marker)throw e}
 if(calls!==1)throw Error('getter')

 const trace=inspectHosted(module,'choose')
 const fused=trace.variants[0].instructions.filter(i=>i.text.includes('host.testBranch'))
 if(mode==='paired' && !fused.some(i=>i.ignLines?.length===2))throw Error('lost contributor')
 const sequence=visits.splice(0)
 const values=module.fn('choose').blocks.flatMap(b=>b.values().filter(v=>v.kind!=='arg'))
 const stop=sequence.findIndex(i=>values[i].kind==='to_boolean')+1
 linked.hooks.observer={enter:()=>()=>{},step:i=>visits.push(i)}
 runtime.fuel=stop
 let exhausted=false
 try{fn({ok:true})}catch(e){exhausted=e.message.includes('budget')}
 if(!stop || !exhausted || visits.length!==stop)throw Error('fuel order')
 runtime.fuel=100000
 linked.hooks.observer=undefined
 const yes={ok:true,yes:7,no:3},no={...yes,ok:false}
 return {info:{mode,compileMs,coldMs,bytes:image.bytes.length,sequence,fused,stop,crossings:measured},time(n){
   let sum=0
   const start=performance.now()
   for(let i=0;i<n;i++)sum+=fn(i%2?yes:no)
   const ms=performance.now()-start
   if(sum!==n*5)throw Error('checksum')
   return {mode,ms,n,sum,ns:ms*1e6/n}
 }}
})
`,
    },
    bundle: true,
    write: false,
    platform: 'browser',
    conditions: ['ctk-source'],
    nodePaths: ['node_modules'],
    plugins: [
      {
        name: 'candidate',
        setup(b) {
          b.onLoad(
            { filter: /ctk-js-wasm\/(compile|session)\.ts$/ },
            (args) => {
              if (mode === 'original')
                return {
                  loader: 'ts',
                  contents: execFileSync(
                    'git',
                    [
                      'show',
                      '52eec34:workbench/ctk-js-wasm/' +
                        require('node:path').basename(args.path),
                    ],
                    { encoding: 'utf8' },
                  ),
                }
              if (mode === 'branch' && args.path.endsWith('compile.ts')) {
                const source = fs.readFileSync(args.path, 'utf8')
                if (!source.includes('const paired'))
                  throw Error('missing pair matcher')
                return {
                  loader: 'ts',
                  contents: source.replace(
                    /const paired\s*=/,
                    'const paired=false && ',
                  ),
                }
              }
            },
          )
        },
      },
    ],
  })
  return code.outputFiles[0].text
}
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage()
    await page.evaluate(() => {
      window.builds = []
    })
    for (const mode of ['original', 'branch', 'paired'])
      await page.addScriptTag({ content: await bundle(mode) })
    const results = await page.evaluate(() => {
      const start = performance.now()
      let tick = 0
      while (!tick) tick = performance.now() - start
      const runs = window.builds.map((b) =>
        b(
          'function choose(x){if(x.ok)return x.yes;return x.no} publish(choose)',
        ),
      )
      if (new Set(runs.map((r) => JSON.stringify(r.info.sequence))).size !== 1)
        throw Error('visit order')
      let n = 2
      while (Math.min(...runs.map((r) => r.time(n).ms)) < (2 * tick) / 0.01)
        n *= 2
      const samples = []
      for (let i = 0; i < runs.length; i++)
        for (let j = 0; j < runs.length; j++)
          samples.push(runs[(i + j) % runs.length].time(n))
      return {
        tick,
        samples,
        variants: runs.map((r) => ({
          ...r.info,
          medianNs: samples
            .filter((x) => x.mode === r.info.mode)
            .map((x) => x.ns)
            .sort((a, b) => a - b)[1],
        })),
      }
    })
    results.chrome = browser.version()
    console.table(
      results.variants.map(({ mode, bytes, crossings, medianNs }) => ({
        mode,
        bytes,
        crossings,
        medianNs,
      })),
    )
    fs.writeFileSync(
      __dirname + '/../sources/03-branches.json',
      JSON.stringify(results, null, 2) + '\n',
    )
  } finally {
    await browser.close()
  }
}
main()
