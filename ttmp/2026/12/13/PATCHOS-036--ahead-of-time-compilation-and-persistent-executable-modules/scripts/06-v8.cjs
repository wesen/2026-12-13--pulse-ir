// From workbench run node ../<ticket>/scripts/06-v8.cjs /path/to/playwright
// Both arms use one in-memory desktop. Only shipped benchmark components can
// take the JavaScript path. Never evaluates installed content or writes dist.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { chromium } = require(process.argv[2])
const local = require('node:module').createRequire(
  process.cwd() + '/package.json',
)
const { build } = local('esbuild')
const { unpackText } = local('@go-go-golems/ctk-workbench')
const { singleHtml } = local('@go-go-golems/ctk-workbench/build')
const path = 'workstation/dist/patchos.html'
const ready = {
  Counter: '.ctk-counter strong',
  Files: 'input[type=search]',
  'Service Lab': '.sl-shell',
  'Coding Agent': '.ca-grid',
  'System Inspector': '.monitor',
}
const titles = Object.keys(ready)
const engines = ['JavaScript', 'WebAssembly']
const target = pathToFileURL(path).href

async function factory(wire) {
  const files = wire.files ?? { 'entry.jsx': wire.jsx }
  const entry = wire.entry ?? 'entry.jsx'
  const result = await build({
    entryPoints: [entry],
    write: false,
    bundle: true,
    format: 'cjs',
    platform: 'browser',
    jsx: 'transform',
    minify: true,
    plugins: [
      {
        name: 'shipped-jsx',
        setup(b) {
          b.onResolve({ filter: /.*/ }, ({ path }) =>
            ['react', 'patchos/ui'].includes(path)
              ? { path, external: true }
              : { path: path.replace(/^\.\//, ''), namespace: 'jsx' },
          )
          b.onLoad({ filter: /.*/, namespace: 'jsx' }, ({ path }) => {
            assert(Object.hasOwn(files, path), path)
            return { contents: files[path], loader: 'jsx' }
          })
        },
      },
    ],
  })
  // CommonJS lives inside a per-instance closure. React, the UI namespace,
  // timers and publish come from the same host as the Wasm arm.
  return `function(libs,{React,publish,setTimeout,clearTimeout}) {
   const module={exports:{}},exports=module.exports,require=id=>libs[id]
   ${result.outputFiles[0].text}
   return module.exports
 }`
}
function nativeSession(original, factories) {
  const libraries = original.slice(
    original.indexOf('libraries: {') + 'libraries: '.length,
    original.indexOf(',\n    })\n    runtime = modules.runtime'),
  )
  assert(libraries.includes('patchos/ui') && libraries.endsWith('}'))
  const prelude = original.slice(0, original.indexOf('  const translateStart'))
  // Reuse the session's grant-bound OS API, lifecycle, broker, subscriptions
  // and React.createElement. No CTK tracing/profiling on the JS arm.
  const controls = original.slice(
    original.indexOf('  const controller ='),
    original.indexOf('  const started ='),
  )
  const api = original
    .slice(
      original.indexOf('  async function call('),
      original.indexOf('  // Create listings lazily.'),
    )
    .replace(
      /    const current = runtime.currentAsync\(\)[\s\S]*?\n  }\n  function watch/,
      `
    return api.send(alias,method,args,{...newTurn(api.owner,signal),handler:executable.name})
  }
  function watch`,
    )
  assert(api.includes('...newTurn('))
  const start = prelude
    .slice(prelude.indexOf('export function startProgram'))
    .replace('export function startProgram', 'function startJS')
    .replace(/    __patchTrace: \{[\s\S]*?    React,/, '    React,')
  assert(!start.includes('runtime.currentAsync'))
  return (
    original.replace(
      '  let Component:',
      '  if (ready===null) return startJS(arguments[0])\n  let Component:',
    ) +
    `
 const factories={${factories.join(',')}}
 ${start}
 ${controls}
 function close(){
  if(signal.aborted)return
  for(const timer of timers)clearTimeout(timer)
  controller.abort()
  for(const stop of subscriptions)stop()
  api.cleanup.delete(close)
 }
 const entry=factories[bundle.manifest.title](${libraries},globals)
 if(!Component)globals.publish(entry.default)
 ${api}
 return {element,engine:'JavaScript',close}
 }
 `
  )
}

async function fixture() {
  const html = fs.readFileSync(path, 'utf8')
  const blobs = Object.fromEntries(
    Array.from(
      html.matchAll(/id="blob-([^"]+)">([a-zA-Z0-9+/=]+)<\/script>/g),
      (m) => [m[1], m[2]],
    ),
  )
  const catalog = JSON.parse(await unpackText(blobs.catalog))
  const factories = []
  for (const title of titles) {
    const { bundle } = catalog.packages.find((p) => p.title === title)
    const { wire } = bundle.programs.find((p) => p.dialect === 'ctk-js/1')
    factories.push(JSON.stringify(title) + ':' + (await factory(wire)))
  }
  const result = await build({
    entryPoints: ['workstation/main.tsx'],
    bundle: true,
    write: false,
    platform: 'browser',
    nodePaths: ['node_modules'],
    conditions: ['ctk-source'],
    minify: true,
    jsx: 'automatic',
    plugins: [
      {
        name: 'v8-comparison',
        setup(b) {
          b.onLoad(
            {
              filter: /workstation\/(ReactSession\.tsx|main\.tsx|desktop\.ts)$/,
            },
            ({ path }) => {
              let code = fs.readFileSync(path, 'utf8')
              if (path.endsWith('/ReactSession.tsx'))
                code = nativeSession(code, factories)
              if (path.endsWith('/main.tsx')) {
                code =
                  code.replace('session?.engine &&', 'session?.wasm &&') +
                  '\nwindow.benchFlush=flushSync'
              }
              if (path.endsWith('/desktop.ts')) {
                assert(
                  code.includes(
                    'const ready = await prepareWasm(bound.wire, c)',
                  ),
                )
                code = code.replace(
                  'const ready = await prepareWasm(bound.wire, c)',
                  'const ready=window.benchJS ? null : await prepareWasm(bound.wire,c)',
                )
              }
              return {
                contents: code,
                loader: path.endsWith('tsx') ? 'tsx' : 'ts',
              }
            },
          )
        },
      },
    ],
  })
  return {
    compilerId: catalog.compilerId,
    html: singleHtml({
      title: 'PatchOS engine comparison',
      body: '<div id="desktop"></div>',
      connect: "'none'",
      css: html.split('<style>')[1].split('</style>')[0],
      blobs,
      scripts: [result.outputFiles[0].text],
    }).replace(
      "'wasm-unsafe-eval' blob:",
      "'wasm-unsafe-eval' blob: data:; frame-src data:",
    ),
  }
}
async function main() {
  const { html, compilerId } = await fixture()
  const browser = await chromium.launch({ channel: 'chrome' })
  const samples = [],
    actions = [],
    errors = []
  const v8 = (
    await browser
      .newBrowserCDPSession()
      .then((c) => c.send('Browser.getVersion'))
  ).jsVersion
  try {
    const page = await browser.newPage({
      viewport: { width: 1530, height: 980 },
    })
    page.setDefaultTimeout(10000)
    page.on('pageerror', (e) => {
      console.error(e.message)
      errors.push(e.message)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') {
        errors.push(m.text().slice(0, 200))
        console.error(errors.at(-1))
      }
    })
    await page.route(target, (r) =>
      r.fulfill({ contentType: 'text/html', body: html }),
    )
    async function boot(engine) {
      await page.goto(target)
      await page
        .locator('aside')
        .first()
        .getByRole('button', { name: 'Counter', exact: true })
        .waitFor()
      await page.evaluate((e) => (window.benchJS = e === 'JavaScript'), engine)
    }
    const win = (title) =>
      page.locator('section.window[aria-label="' + title + '"]')
    async function open(title, engine) {
      const sample = await page
        .locator('aside')
        .first()
        .getByRole('button', { name: title, exact: true })
        .evaluate(
          (button, { title, selector }) =>
            new Promise((resolve, reject) => {
              const root = 'section.window[aria-label="' + title + '"]'
              const observer = new MutationObserver(() => {
                const el = document.querySelector(root)
                if (!el?.querySelector(selector)) return
                const ms = performance.now() - at
                observer.disconnect()
                clearTimeout(timeout)
                resolve({ ms, engine: el.dataset.engine })
              })
              const timeout = setTimeout(() => {
                observer.disconnect()
                reject(
                  Error(
                    'No content for ' +
                      title +
                      ' ' +
                      document.querySelector(root)?.innerText?.slice(-140),
                  ),
                )
              }, 10000)
              observer.observe(document.body, {
                childList: true,
                subtree: true,
              })
              const at = performance.now()
              button.click()
            }),
          { title, selector: ready[title] },
        )
      assert.equal(sample.engine, engine)
      return sample
    }
    async function close(title) {
      await win(title).getByTitle('Close', { exact: true }).click()
      await win(title).waitFor({ state: 'detached' })
    }
    // Rotate every title through first position once. Alternate engines.
    for (let round = 0; round < titles.length; round++) {
      for (const engine of round % 2 ? [...engines].reverse() : engines) {
        await boot(engine)
        for (const phase of ['first', 'reopen']) {
          for (const title of titles
            .slice(round)
            .concat(titles.slice(0, round))) {
            const data = await open(title, engine)
            samples.push({ round, phase, title, ...data })
            await close(title)
          }
        }
        console.log(
          engine,
          round,
          samples
            .slice(-10)
            .map((s) => s.ms.toFixed(1))
            .join(' '),
        )
        assert.deepEqual(errors, [])
      }
    }
    for (const engine of engines) {
      for (const title of titles) {
        await boot(engine)
        await open(title, engine)
        const root = win(title)
        if (title === 'System Inspector')
          await root.getByRole('button', { name: 'Pause', exact: true }).click()
        if (title === 'Files') await root.locator('tbody tr').first().waitFor()
        if (title === 'Service Lab')
          await root.locator('.sl-sidebar button.line').first().waitFor()
        const result = await root.evaluate(benchActions, title)
        console.log(title, engine, result.usPerAction)
        actions.push({ title, engine, ...result })
        await close(title)
        assert.deepEqual(errors, [])
      }
    }
    for (const title of titles) {
      const pair = actions.filter((a) => a.title === title)
      assert.deepEqual(
        pair.map((a) => [a.first, a.second])[0],
        pair.map((a) => [a.first, a.second])[1],
      )
    }
    const summary = titles.map((title) => {
      const row = { title }
      for (const engine of engines) {
        for (const phase of ['first', 'reopen']) {
          const times = samples
            .filter(
              (x) =>
                x.engine === engine && x.title === title && x.phase === phase,
            )
            .map((x) => x.ms)
            .sort((a, b) => a - b)
          row[engine + phase] = Number(
            times[Math.floor(times.length / 2)].toFixed(2),
          )
        }
        row[engine + 'ActionUs'] = Number(
          actions
            .find((x) => x.engine === engine && x.title === title)
            .usPerAction.toFixed(2),
        )
      }
      return row
    })
    console.table(summary)
    fs.writeFileSync(
      __dirname + '/../sources/06-v8.json',
      JSON.stringify(
        {
          compilerId,
          chrome: browser.version(),
          v8,
          summary,
          samples,
          actions,
        },
        null,
        2,
      ) + '\n',
    )
  } finally {
    await browser.close()
  }
}

function benchActions(el, title) {
  const flush = window.benchFlush
  const get = (s) => el.querySelector(s)
  const button = (name) =>
    [...el.querySelectorAll('button')].find(
      (b) => b.textContent.trim() === name,
    )
  let toggle, verify
  if (title === 'Counter') {
    const click = button('Increment')
    toggle = () => click.click()
    verify = () => Number(get('.ctk-counter strong').textContent)
  } else if (title === 'System Inspector') {
    const tabs = [button('Processes'), button('Requests')]
    toggle = (i) => tabs[i].click()
    verify = () =>
      get('.process-table')
        ? 'processes'
        : get('.exchange')
          ? 'requests'
          : 'missing'
  } else if (title === 'Coding Agent') {
    const tabs = [...el.querySelectorAll('.ca-switch button')]
    toggle = (i) => tabs[i].click()
    verify = () => get('.ca').dataset.panel
  } else {
    const input = get(
      title === 'Files'
        ? 'input[type=search]'
        : 'input[aria-label="Find service"]',
    )
    const set = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    ).set
    toggle = (i) => {
      set.call(input, i ? '' : 'zz-no-match')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    verify = () =>
      el.querySelectorAll(
        title === 'Files' ? 'tbody tr' : '.sl-sidebar button.line',
      ).length
  }
  const step = (i) => flush(() => toggle(i))
  step(0)
  const a = verify()
  step(1)
  const b = verify()
  if (a === b) throw Error(title + ' did not change ' + a)
  const time = (n) => {
    const start = performance.now()
    for (let i = 0; i < n; i++) step(i % 2)
    return performance.now() - start
  }
  let tick = 0,
    t = performance.now()
  while (!tick) tick = performance.now() - t
  let n = 2
  while (time(n) < (2 * tick) / 0.01) n *= 2
  const before = verify()
  const ms = Array.from({ length: 5 }, () => time(n))
  const after = verify()
  if (title === 'Counter' ? after - before !== n * ms.length : after !== b)
    throw Error('state mismatch ' + title)
  return {
    first: a,
    second: b,
    n,
    ms,
    tick,
    usPerAction: ([...ms].sort((a, b) => a - b)[2] * 1000) / n,
  }
}
main()
