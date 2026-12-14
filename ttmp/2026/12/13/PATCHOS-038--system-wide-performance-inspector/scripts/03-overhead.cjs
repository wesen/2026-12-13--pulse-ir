// From workbench with Playwright. Build a test entry in memory, keep the shipped
// catalog and app code. Drive the regular Inspector refresh synchronously.
const local = require('node:module').createRequire(
  process.cwd() + '/package.json',
)
const { buildSync } = local('esbuild')
const { singleHtml } = local('@go-go-golems/ctk-workbench/build')
const { chromium } = require(process.argv[2])
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
async function main() {
  const file = 'workstation/dist/patchos.html'
  const html = fs.readFileSync(file, 'utf8')
  const built = buildSync({
    stdin: {
      resolveDir: process.cwd() + '/workstation',
      loader: 'tsx',
      contents:
        fs.readFileSync('workstation/main.tsx', 'utf8') +
        `
 import {listen} from './runtime'
 window.test={active,broker,listen,flushSync,streamCount}
 `,
    },
    platform: 'browser',
    nodePaths: ['node_modules'],
    conditions: ['ctk-source'],
    jsx: 'automatic',
    write: false,
    bundle: true,
    minify: true,
  })
  const body = singleHtml({
    title: 'Inspector fixture',
    body: '<div id="desktop"></div>',
    connect: "'none'",
    css: html.split('<style>')[1].split('</style>')[0],
    blobs: Object.fromEntries(
      Array.from(
        html.matchAll(/id="blob-([^"]+)">([a-zA-Z0-9+/=]+)<\/script>/g),
        (m) => [m[1], m[2]],
      ),
    ),
    scripts: [built.outputFiles[0].text],
  })
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({
      viewport: { width: 1500, height: 940 },
    })
    page.setDefaultTimeout(10000)
    page.on('pageerror', (e) => console.error(e.message))
    await page.addInitScript(() => {
      const timer = window.setInterval
      window.setInterval = (fn, n, ...args) => {
        if (n !== 500) return timer(fn, n, ...args)
        window.refresh = fn
        return 0
      }
    })
    const url = pathToFileURL(file).href
    await page.route(url, (r) => r.fulfill({ contentType: 'text/html', body }))
    await page.goto(url)
    const button = (p, name) =>
      p.getByRole('button', { name, exact: true }).last()
    const launch = (name) => button(page.locator('aside').first(), name).click()
    await launch('Counter')
    await button(page, 'Increment').waitFor()
    await launch('System Inspector')
    await button(page, 'Performance').click()
    await button(page, 'Pause').click()
    await page.waitForFunction(() =>
      window.test.broker.grants.some(
        (g) =>
          g.to === 'telemetry' &&
          g.methods.includes('watch') &&
          !window.test.streamCount(g.owner.id),
      ),
    )
    const setup = await page.evaluate(async () => {
      const { broker, active, listen, streamCount, flushSync } = window.test
      const grant = broker.grants.find(
        (g) => g.to === 'telemetry' && g.methods.includes('watch'),
      )
      const owner = grant.owner.id
      const counter = [...active.values()].find(
        (w) => w.app.bundle.manifest.id === 'local.counter',
      )
      const { wasm, preparation } = counter.session
      const click = document.querySelector('.ctk-counter .primary')
      const stats = () =>
        [...wasm.stats.values()].reduce((a, v) => a + v.calls, 0)
      const measure = (mode, n) => {
        const calls = stats(),
          before = wasm.crossings
        const start = performance.now()
        for (let i = 0; i < n; i++) {
          flushSync(() => click.click())
          if (mode !== 'paused') flushSync(() => window.refresh())
        }
        return {
          mode,
          n,
          ms: performance.now() - start,
          calls: stats() - calls,
          imports: wasm.crossings - before,
        }
      }
      let tick = 0,
        t = performance.now()
      while (!tick) tick = performance.now() - t
      let n = 1
      while (measure('paused', n).ms < (2 * tick) / 0.01) n *= 2
      const paused = measure('paused', n)
      let snapshot
      const stop = listen(
        owner,
        await broker.send(grant, 'watch', {}),
        (v) => (snapshot = v),
      )
      const consume = measure('consume', n)
      if (JSON.stringify(snapshot.performance).includes('app.js'))
        throw Error('Leaked source')
      if (
        snapshot.performance.owners.find(
          (o) => o.owner === counter.api.owner.id,
        ).sessions[0].integer === 0
      )
        throw Error('Integer disabled')
      stop()
      if (streamCount(owner)) throw Error('Stream leaked')
      window.renderBench = () => measure('render', n)
      window.revokeWatch = () => {
        broker.revoke(grant)
        return streamCount(owner)
      }
      return { tick, preparation, paused, consume }
    })
    await button(page, 'Resume').click()
    await page.waitForFunction(() =>
      window.test.broker.grants.some(
        (g) =>
          g.to === 'telemetry' &&
          g.methods.includes('watch') &&
          window.test.streamCount(g.owner.id),
      ),
    )
    const render = await page.evaluate(() => window.renderBench())
    const afterRevoke = await page.evaluate(() => window.revokeWatch())
    const result = { browser: browser.version(), ...setup, render, afterRevoke }
    console.log(result)
    if (
      afterRevoke ||
      render.calls !== setup.consume.calls ||
      render.calls !== setup.paused.calls ||
      render.imports !== setup.paused.imports ||
      render.imports !== setup.consume.imports
    )
      throw Error('Mismatch')
    fs.writeFileSync(
      __dirname + '/../sources/03-overhead.json',
      JSON.stringify(result, null, 2) + '\n',
    )
  } finally {
    await browser.close()
  }
}
main()
