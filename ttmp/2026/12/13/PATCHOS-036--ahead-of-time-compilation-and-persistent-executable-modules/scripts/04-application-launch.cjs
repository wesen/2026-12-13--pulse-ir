// Run from workbench with a Playwright module path. No production test hooks.
// The hosted run uses a fresh guest context. Only disposable file-URL contexts
// receive copies of the repository's original packages in their installed store.
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const { chromium } = require(process.argv[2])
const { unpackText } = require('node:module').createRequire(
  process.cwd() + '/package.json',
)('@go-go-golems/ctk-workbench')
const assert = require('node:assert/strict')
const file = 'workstation/dist/patchos.html'
const local = pathToFileURL(file).href
const live = 'https://apps.slop.f.scapegoat.dev/patchos'
const ready = {
  Counter: '.ctk-counter strong',
  Files: 'input[type=search]',
  'Coding Agent': '.ca-grid',
  'System Inspector': '.monitor',
  'Service Lab': '.sl-shell',
}
async function main() {
  const html = fs.readFileSync(file, 'utf8')
  const catalog = JSON.parse(
    await unpackText(html.split('id="blob-catalog">')[1].split('</script>')[0]),
  )
  const packages = Object.keys(ready).map((title) =>
    catalog.packages.find((p) => p.title === title),
  )
  const apps = packages.map(({ title, headers, bundle }) => {
    const h = Object.values(headers)[0]
    return {
      title,
      functions: h.metadata.functions,
      wireBytes: Buffer.byteLength(
        JSON.stringify(
          bundle.programs.find((p) => p.dialect === 'ctk-js/1').wire,
        ),
      ),
      wasmBytes: h.byteLength,
      key: h.key,
    }
  })
  const browser = await chromium.launch({ channel: 'chrome' })
  const samples = []
  try {
    for (const hosted of [true, false]) {
      const page = await browser.newPage({
        viewport: { width: 1530, height: 980 },
      })
      const ui = hosted ? page.frameLocator('iframe').first() : page
      const errors = []
      page.on('pageerror', (e) => {
        console.error(e.message)
        errors.push(e.message)
      })
      await page.addInitScript(() => {
        window.startedWorkers = 0
        window.Worker = new Proxy(Worker, {
          construct(c, args) {
            window.startedWorkers++
            return new c(...args)
          },
        })
      })
      const launcher = (title) =>
        ui
          .locator('aside')
          .first()
          .getByRole('button', { name: title, exact: true })
      async function boot() {
        await page.goto(hosted ? live : local)
        await launcher('Counter').waitFor()
      }
      async function measure(title, mode, round) {
        const installed = mode === 'miss' || mode === 'stored'
        const item = launcher(title)
        if (installed) await item.click()
        const start = installed
          ? ui.getByRole('button', { name: 'Allow and launch', exact: true })
          : item
        const sample = await start.evaluate(
          (button, { title, selector }) =>
            new Promise((resolve, reject) => {
              const root = 'section.window[aria-label="' + title + '"]'
              const check = new MutationObserver(() => {
                const el = document.querySelector(root)
                if (!el?.querySelector(selector)) return
                const ms = performance.now() - at
                check.disconnect()
                clearTimeout(timeout)
                resolve({
                  ms,
                  workers: window.startedWorkers - workers,
                  engine: el.dataset.engine,
                })
              })
              const timeout = setTimeout(() => {
                check.disconnect()
                reject(Error('No app content for ' + title))
              }, 15000)
              check.observe(document.body, { childList: true, subtree: true })
              const workers = window.startedWorkers,
                at = performance.now()
              button.click()
            }),
          { title, selector: ready[title] },
        )
        const w = ui.locator('section.window[aria-label="' + title + '"]')
        assert.equal(sample.engine, 'WebAssembly')
        const reading = { title, round, mode, ...sample }
        samples.push(reading)
        console.log(mode, title, sample.ms.toFixed(1), sample.workers)
        await w.getByTitle('Close', { exact: true }).click()
        await w.waitFor({ state: 'detached' })
      }
      // One full rotation puts each app first once. Repeat the same order for
      // the in-memory reuse pass. Discard the whole browser context after a run.
      for (let i = 0; i < apps.length; i++) {
        const order = apps.slice(i).concat(apps.slice(0, i))
        await boot()
        if (!hosted) {
          await page.evaluate(
            (bundles) =>
              new Promise((resolve, reject) => {
                const r = indexedDB.open('patchos.workstation')
                r.onerror = () => reject(r.error)
                r.onsuccess = () => {
                  const tx = r.result.transaction('packages', 'readwrite')
                  for (const b of bundles) tx.objectStore('packages').put(b)
                  tx.oncomplete = () => {
                    r.result.close()
                    resolve()
                  }
                  tx.onabort = () => reject(tx.error)
                }
              }),
            packages.map((p) => p.bundle),
          )
          await page.evaluate(
            () =>
              new Promise((resolve, reject) => {
                const r = indexedDB.deleteDatabase('patchos.images')
                r.onerror = () => reject(r.error)
                r.onsuccess = () => resolve()
              }),
          )
          await boot()
        }
        for (const { title } of order)
          await measure(title, hosted ? 'embedded' : 'miss', i)
        if (!hosted) await boot()
        for (const { title } of order)
          await measure(title, hosted ? 'reuse' : 'stored', i)
      }
      assert.deepEqual(errors, [])
      await page.close()
    }
    const summary = apps.map(({ title, functions, wasmBytes }) => {
      const data = { title, functions, wasmBytes }
      for (const mode of ['embedded', 'reuse', 'miss', 'stored']) {
        const group = samples.filter(
          (s) => s.title === title && s.mode === mode,
        )
        const values = group.map((s) => s.ms).sort((a, b) => a - b)
        data[mode] = Number(values[Math.floor(values.length / 2)].toFixed(1))
      }
      return data
    })
    console.table(summary)
    fs.writeFileSync(
      __dirname + '/../sources/04-application-launch.json',
      JSON.stringify(
        {
          chrome: browser.version(),
          compilerId: catalog.compilerId,
          live,
          apps,
          summary,
          samples,
        },
        null,
        2,
      ) + '\n',
    )
  } finally {
    await browser.close()
  }
}
main()
