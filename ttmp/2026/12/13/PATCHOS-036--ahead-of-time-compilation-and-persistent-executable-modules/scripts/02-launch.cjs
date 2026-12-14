// From workbench, pass the installed Playwright module path.
const { chromium } = require(process.argv[2])
const assert = require('node:assert/strict'),
  fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const local = require('node:module').createRequire(
  process.cwd() + '/package.json',
)
const { buildSync } = local('esbuild')
function edited(n) {
  const result = buildSync({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
 import {examples} from './workstation/apps/examples'
 import {PatchSDK} from './workstation/sdk'
 import {compileComponent} from './workstation/jsx'
 const source=examples.Counter.replace('n + 1','n + ${n}')
 new Function("PatchSDK","publish",source)(PatchSDK,b=>{
    b.programs[0].wire=compileComponent(b.programs[0].wire.jsx)
    globalThis.edited={...b,source}
 })
 `,
    },
    nodePaths: ['node_modules'],
    conditions: ['ctk-source'],
    write: false,
    bundle: true,
  })
  return new Function(
    result.outputFiles[0].text + ';return globalThis.edited',
  )()
}
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({
      viewport: { width: 1500, height: 980 },
    })
    page.setDefaultTimeout(10000)
    page.on('pageerror', (x) => console.error(x.message))
    page.on('console', (x) => {
      if (['warning', 'error'].includes(x.type()))
        console.error(x.text().slice(0, 200))
    })
    const filename = 'workstation/dist/patchos.html'
    const results = {
      chrome: browser.version(),
      bytes: fs.statSync(filename).size,
      runs: [],
    }
    await page.addInitScript(() => {
      window.workers = 0
      window.Worker = new Proxy(Worker, {
        construct(c, a) {
          window.workers++
          return new c(...a)
        },
      })
    })
    const launch = page
      .locator('aside')
      .first()
      .getByRole('button', { name: 'Counter', exact: true })
    const button = (scope, name) =>
      scope.getByRole('button', { name, exact: true }).last()
    const state = page.locator('.ctk-counter strong')
    async function run(mode, value) {
      await page.goto(pathToFileURL(filename).href + '?' + mode)
      await launch.waitFor()
      const at = () => page.evaluate(() => [performance.now(), window.workers])
      const [bootMs, startWorkers] = await at()
      const open = async () => {
        await launch.click()
        if (value !== 1) await button(page, 'Allow and launch').click()
        await button(page, 'Increment').waitFor()
      }
      await open()
      const [visible, workers] = await at()
      await button(page, 'Increment').click()
      await page.waitForFunction(
        (v) =>
          document.querySelector('.ctk-counter strong')?.innerText ===
          String(v),
        value,
      )
      const [updated] = await at()
      if (mode === 'embedded' || mode === 'installed') {
        await open()
        await state.nth(1).waitFor()
        assert.deepEqual(await state.allTextContents(), [String(value), '0'])
      }
      results.runs.push({
        mode,
        bootMs,
        launchMs: visible - bootMs,
        firstUpdateMs: updated - visible,
        startWorkers,
        launchWorkers: workers - startWorkers,
        counts: await state.allTextContents(),
      })
      console.log(results.runs.at(-1))
    }
    const update = async (n) =>
      page.evaluate(
        (b) =>
          new Promise((resolve, reject) => {
            const r = indexedDB.open(
              b ? 'patchos.workstation' : 'patchos.images',
            )
            r.onsuccess = () => {
              const name = b ? 'packages' : 'images'
              const tx = r.result.transaction(name, 'readwrite')
              const s = tx.objectStore(name)
              if (b) s.put(b)
              else {
                const q = s.openCursor()
                q.onsuccess = () => {
                  const c = q.result
                  if (!c) return reject(Error('missing cache record'))
                  const v = c.value
                  v.header.key = 'stale'
                  c.update(v)
                }
              }
              tx.oncomplete = () => {
                r.result.close()
                resolve()
              }
              tx.onabort = () => reject(tx.error)
            }
          }),
        n ? edited(n) : null,
      )
    await run('embedded', 1)
    await update(2)
    await run('installed', 2)
    await run('reload', 2)
    await update()
    await run('stale', 2)
    await update(3)
    await run('edited', 3)
    await page.addInitScript(() => {
      const open = indexedDB.open.bind(indexedDB)
      indexedDB.open = (name, ...args) => {
        if (name === 'patchos.images') throw Error('Fixture disabled image DB')
        return open(name, ...args)
      }
    })
    await run('storage-off', 3)
    const calls = results.runs.map((x) => x.launchWorkers)
    assert.deepEqual(calls, [0, 1, 0, 1, 1, 1])
    fs.writeFileSync(
      __dirname +
        '/../sources/' +
        (process.argv[3] === 'integrated' ? '03-integrated' : '02-launch') +
        '.json',
      JSON.stringify(results, null, 2) + '\n',
    )
  } finally {
    await browser.close()
  }
}
main()
