import React from 'react'
import { createRoot } from 'react-dom/client'
import { examples } from './workstation/apps/examples'
import { PatchSDK } from './workstation/sdk'
import { compileComponent } from './workstation/jsx'
import { decode, decodeModules } from './bytecode'
import {
  translate,
  HostRuntime,
  ModuleSession,
} from '../compiler-toolkit/apps/js/src/browser.ts'
import { compileHosted } from './ctk-js-wasm/compile'
import { linkHosted } from './ctk-js-wasm/session'
function check(ok, msg) {
  if (!ok) throw Error(msg)
}
function graph(wire) {
  const { module, skipped } = translate(decode(wire))
  if (skipped.length) throw skipped[0].error
  return module
}
const programs = []
function mount(wire, image, code, host) {
  let Component
  const rt = new HostRuntime(graph(wire), {
    React,
    publish: (f) => {
      Component = f
    },
  })
  const session = linkHosted(rt, image, code)
  programs.push(session)
  rt.main()
  createRoot(host).render(React.createElement(Component))
}
async function main() {
  let pkg
  new Function('PatchSDK', 'publish', examples.Counter)(PatchSDK, (x) => {
    pkg = x
  })
  const wire = compileComponent(pkg.programs[0].wire.jsx)
  const image = compileHosted(graph(wire))
  const code = await WebAssembly.compile(image.bytes)
  for (const el of document.querySelectorAll('article'))
    mount(wire, image, code, el)
  document.querySelector('small').textContent =
    image.functions +
    ' functions  /  ' +
    image.bytes.length +
    ' bytes  /  2 instances'
  const source = {
    entry: 'test.js',
    files: {
      'sum.js':
        'export function sum(n){let r=0; for(let i=0;i<n;i++) r+=i; return r}',
      'test.js': `import {sum} from './sum.js'
        function *sequence(){yield 2;yield 3}
        class Box { #v; constructor(v){this.#v=v} read(){return this.#v} }
        export async function run(os) {
          let result=0
          for(const n of sequence())result+=sum(n)
          const wanted=new Box(result)
          try { await os.fail(wanted) } catch(e) {
            if (e!==wanted) throw Error('identity')
            return await os.add(e.read())
          }
        }
        export function spin(){while(true){}}
      `,
    },
  }
  const modules = new ModuleSession(decodeModules(compileComponent(source)))
  const rt = modules.runtime
  rt.fuel = 20000
  const linked = linkHosted(rt, compileHosted(rt.module))
  const events = []
  rt.onAsync = (e) => events.push([e.fn, e.phase, e.outcome])
  const ns = modules.run()
  const value = await ns.run({
    add: async (n) => n + 1,
    fail: (x) => Promise.reject(x),
  })
  check(value === 5, 'async result ' + value)
  let budget = false
  try {
    ns.spin()
  } catch (e) {
    budget = String(e).includes('budget')
  }
  check(budget, 'loop was not metered')
  linked.close()
  let closed = false
  try {
    ns.spin()
  } catch (e) {
    closed = String(e).includes('Closed')
  }
  check(closed, 'still active')
  window.readResult = () => {
    const calls = programs.map((s) => Object.fromEntries(s.stats))
    const rows = Object.keys(calls[0]).map((name) => [
      name,
      ...calls.map((x) => x[name].calls),
      ...calls.map((x) => x[name].integer),
    ])
    document.querySelector('tbody').replaceChildren(
      ...rows.map((row) => {
        const tr = document.createElement('tr')
        for (const x of row) {
          const td = document.createElement('td')
          td.textContent = String(x)
          tr.append(td)
        }
        return tr
      }),
    )
    return {
      value,
      budget,
      closed,
      events,
      calls,
      modules: Object.fromEntries(linked.stats),
    }
  }
}
main().catch((e) => {
  window.problem = String(e) + '\n' + e.stack
})
