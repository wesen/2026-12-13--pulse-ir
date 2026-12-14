// Run with Node from workbench. The script only writes the ticket result.
const fs = require('node:fs')
const local = require('node:module').createRequire(
  process.cwd() + '/package.json',
)
const { buildSync } = local('esbuild')
function run(code) {
  const result = buildSync({
    stdin: {
      contents: code,
      loader: 'ts',
      resolveDir: process.cwd() + '/ctk-js-wasm',
    },
    platform: 'browser',
    bundle: true,
    nodePaths: ['node_modules'],
    conditions: ['ctk-source'],
    write: false,
  })
  return new Function(
    result.outputFiles[0].text + '\nreturn globalThis.probe',
  )()
}
function save(result) {
  const output = JSON.stringify(result, null, 2)
  fs.writeFileSync(__dirname + '/../sources/01-probe.json', output + '\n')
  console.log(output)
}

// Compile two in-memory variants. No tracked compiler or session source is edited.
const compiler = fs.readFileSync('ctk-js-wasm/compile.ts', 'utf8')
const example = `
import {linkHosted} from './session'
import {compileComponent} from '../workstation/jsx'
import {decode} from '../bytecode'
import {HostRuntime,translate} from '../../compiler-toolkit/apps/js/src/browser.ts'
const src='function choose(x){if (x.ok) return x.yes; return x.no} publish(choose)'
const {module}=translate(decode(compileComponent(src)))
let choose
const runtime=new HostRuntime(module,{publish(fn){choose=fn}})
const {image,output}=emitHosted(module,true)
const origins=output.funcs.find(f=>f.name==="js:choose").contributors.flat().map(v=>v.origin().map(o=>o.kind)).filter(a=>a.length>1)
const linked=linkHosted(runtime,image)
runtime.main()
const visits=[]
linked.hooks.observer={enter:()=>()=>{},step:i=>visits.push(i)}
const results=[true,false].map(ok=>choose({ok,yes:7,no:3}))
globalThis.probe={origins,results,bytes:image.bytes.length,visits,operations:linked.stats.get("choose").operations}
`
function measure(fused) {
  let source = compiler
  if (fused) {
    source = source
      .replace("case 'br':", "case 'br': b.origin(v.own[0],v)")
      .replace("host('step', '', id)", "if(v.kind!=='br')host('step', '', id)")
      .replace(
        "host('truth', 'i32', operands[0])",
        "host('truth', 'i32', id, operands[0])",
      )
      .replace("'truth', refs(1)", "'truth', ['i32','externref']")
  }
  const counts = {}
  const Original = WebAssembly.Instance
  WebAssembly.Instance = new Proxy(Original, {
    construct(ctor, [code, imports]) {
      const step = imports.host.step
      if (fused)
        imports.host.truth = (site, x) => {
          step(site)
          return Number(!!x)
        }
      for (const [domain, group] of Object.entries(imports))
        for (const [key, fn] of Object.entries(group))
          group[key] = (...args) => {
            const k = domain + '.' + key
            counts[k] = (counts[k] ?? 0) + 1
            return fn(...args)
          }
      return new ctor(code, imports)
    },
  })
  try {
    const data = run(source + '\n' + example)
    return {
      ...data,
      counts,
      total: Object.values(counts).reduce((a, b) => a + b, 0),
    }
  } finally {
    WebAssembly.Instance = Original
  }
}
const current = measure(false),
  trial = measure(true)
require('node:assert/strict').deepEqual(trial.visits, current.visits)
require('node:assert/strict').deepEqual(trial.results, [7, 3])
require('node:assert/strict').ok(
  trial.origins.some((a) => a.join(',') === 'to_boolean,br'),
)
save({ current, trial })
