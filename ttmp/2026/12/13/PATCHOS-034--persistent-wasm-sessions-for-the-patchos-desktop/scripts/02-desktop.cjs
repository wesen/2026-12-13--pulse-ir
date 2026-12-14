// Run with Node from the repository root. Pass the Playwright module path.
const { chromium } = require(process.argv[2])
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1530, height: 980 } })

  const errors = []
  page.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  const button = (scope, name) =>
    scope.getByRole('button', { name, exact: true }).last()
  const launch = (name) => button(page.locator('aside').first(), name).click()
  const win = (title) =>
    page.locator('section.window[aria-label="' + title + '"]').last()
  const inspect = win('System Inspector')
  const pane = (name) => page.locator('[data-pane="' + name + '"]')
  const tab = (name) =>
    page
      .locator('.dtab .lbl')
      .getByText(name, { exact: true })
      .or(page.locator('.dtab .lbl').filter({ hasText: name }))
      .first()
      .click()
  const shot = (window, name) =>
    window.screenshot({
      path: __dirname + '/../sources/screenshots/' + name + '.png',
    })
  const select = (name) => page.getByLabel('Trace function').selectOption(name)
  const desktop = async () =>
    page.goto(pathToFileURL('workbench/workstation/dist/patchos.html').href)

  const { writeFileSync } = require('node:fs')
  const report = { browser: browser.version(), launches: [] }
  const save = () =>
    writeFileSync(
      __dirname + '/../sources/02-desktop.json',
      JSON.stringify(report, null, 2) + '\n',
    )
  page.on('console', (e) => {
    if (e.type() === 'error') console.error(e.text().slice(-350))
  })
  try {
    await page.addInitScript(() => {
      const modules = new Map()
      window.images = []
      const original = WebAssembly.compile
      WebAssembly.compile = async function (bytes) {
        const start = performance.now()
        const code = await original.call(WebAssembly, bytes)
        const exports = WebAssembly.Module.exports(code).map((x) => x.name)
        if (exports.some((name) => name.startsWith('js:'))) {
          const info = {
            bytes: bytes.byteLength,
            nativeMs: performance.now() - start,
            first: exports.slice(0, 5),
            functions: exports.length,
            instances: 0,
          }
          modules.set(code, info)
          window.images.push(info)
        }
        return code
      }
      WebAssembly.Instance = new Proxy(WebAssembly.Instance, {
        construct(ctor, args) {
          const info = modules.get(args[0])
          if (info) info.instances++
          return Reflect.construct(ctor, args)
        },
      })
    })
    await desktop()
    const start = async (name, count = 1) => {
      const from = Date.now()
      await launch(name)
      if (name === 'Inventory') await button(page, 'Allow and launch').click()
      const window = page
        .locator('section.window[aria-label="' + name + '"]')
        .nth(count - 1)
      await window.locator('.title').waitFor()
      assert.equal(await window.getAttribute('data-engine'), 'WebAssembly')
      const bytes = await window
        .locator('.title small[title^="WebAssembly"]')
        .getAttribute('title')
      report.launches.push({
        name,
        msFromClickIncludingPlaywright: Date.now() - from,
        bytes,
      })
      console.log(report.launches.at(-1))
      return window
    }
    const close = async (w) => {
      await w.getByTitle('Close', { exact: true }).click()
      await w.waitFor({ state: 'detached' })
    }
    const a = await start('Counter')
    await button(a, 'Increment').click()
    const b = await start('Counter', 2)
    const value = (w) => w.locator('.ctk-counter strong').innerText()
    assert.equal(await value(a), '1')
    assert.equal(await value(b), '0')
    await close(b)
    await button(a, 'Increment').click()
    assert.equal(await value(a), '2')
    const images = () => page.evaluate(() => window.images)
    const counters = (await images()).filter((x) =>
      x.first.includes('js:Counter'),
    )
    assert.equal(counters.length, 1)
    assert.equal(counters[0].instances, 2)
    report.counters = [1, 0, 2]
    await close(a)
    const inv = await start('Inventory')
    await inv.getByLabel('New item').fill('MIDI controller')
    await button(inv, 'Add').click()
    await button(inv, 'Save').click()
    await inv.locator('output').filter({ hasText: 'Saved' }).waitFor()
    await close(inv)
    const load = await start('Inventory')
    await button(load, 'Load').click()
    await load.locator('.item').filter({ hasText: 'MIDI controller' }).waitFor()
    report.inventory = await load.locator('output').innerText()
    await shot(load, 'inventory')
    await close(load)
    report.images = await images()
    await page.reload()
    const fresh = await start('Inventory')
    await button(fresh, 'Load').click()
    await fresh
      .locator('.item')
      .filter({ hasText: 'MIDI controller' })
      .waitFor()
    report.persisted = await fresh.locator('output').innerText()
    await close(fresh)
    assert.deepEqual(errors, [])
  } catch (e) {
    console.error((await page.locator('body').innerText()).slice(-850))
    throw e
  } finally {
    report.errors = errors
    report.imagesAfterReload = await page.evaluate(() => window.images)
    save()
    await browser.close()
  }
}
main()
