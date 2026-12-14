// Run with Node from the repository root. Pass the Playwright module path.
const { chromium } = require(process.argv[2])
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1530, height: 980 } })
  page.on('console', (e) => {
    if (e.type() === 'error') console.error(e.text().slice(-300))
  })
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

  try {
    const fs = require('node:fs')
    await desktop()
    await launch('Counter')
    const w = win('Counter')
    await button(w, 'Increment').click()
    await w.getByTitle('View source and IR').click()
    await button(inspect, 'Explore ↗').click()
    await select('f0')
    await button(inspect, 'Compiler').click()
    const wasm = pane('Wasm'),
      passes = pane('Passes')
    const add = wasm
      .locator('button.cx-row')
      .filter({ hasText: 'i32.add' })
      .first()
    await add.click()
    await pane('Source')
      .locator('.cx-selected')
      .filter({ hasText: 'n + 1' })
      .waitFor()
    await pane('ign IR')
      .locator('.cx-selected')
      .filter({ hasText: ' = add ' })
      .waitFor()
    await wasm.getByText(/Verified against prepared bytes/).waitFor()
    const metadata = await wasm.locator('.cx-module').innerText()
    assert.match(metadata, /1 i32/)
    const options = passes.getByLabel('Compiler pass')
    const stages = await options.locator('option').allTextContents()
    const choose = async (name) =>
      options.selectOption({ label: stages.find((x) => x.includes(name)) })
    assert(stages.some((s) => s.includes('legalize-mid')))
    await choose('TJS / input')
    await passes
      .locator('.cx-selected')
      .filter({ hasText: 'checked_int32_add' })
      .waitFor()
    await shot(inspect, 'updater')
    const waiting = page.waitForEvent('download')
    await wasm.getByTitle('Download full Wasm module').click()
    const path = __dirname + '/../sources/counter.wasm'
    await (await waiting).saveAs(path)
    const bytes = fs.readFileSync(path)
    const checked = await page.evaluate(
      (raw) => {
        const buf = new Uint8Array(raw)
        return {
          valid: WebAssembly.validate(buf),
          exports: WebAssembly.Module.exports(new WebAssembly.Module(buf)).map(
            (x) => x.name,
          ),
        }
      },
      [...bytes],
    )
    assert(checked.valid && checked.exports.includes('i32:f0'))
    await choose('Mid / simplify')
    await shot(inspect, 'simplify')
    await button(passes, 'Timings').click()
    const timings = await passes.innerText()
    assert.match(timings, /verify-mid/)
    await button(wasm, 'General').click()
    await wasm
      .getByText(/ign.add/)
      .first()
      .waitFor()
    await shot(inspect, 'general')
    await select('onClick#2')
    await wasm.getByText(/General only/).waitFor()
    const dynamic = await wasm.locator('.cx-module').innerText()
    await shot(inspect, 'callback')
    fs.writeFileSync(
      __dirname + '/../sources/03-explorer.json',
      JSON.stringify(
        { metadata, dynamic, checked, bytes: bytes.length, stages, timings },
        null,
        2,
      ) + '\n',
    )
    console.log(metadata, dynamic, checked)
    await button(inspect, 'Execution').click()
    await button(inspect, '● Record').click()
    await button(inspect, '■ Stop').waitFor()
    await button(w, 'Increment').evaluate((el) => el.click())
    await button(inspect, '■ Stop').click()
    await pane('Runtime').getByText('setState', { exact: true }).waitFor()
    assert.equal(await w.locator('.ctk-counter strong').innerText(), '2')
    assert.deepEqual(errors, [])
  } catch (e) {
    console.error((await page.locator('body').innerText()).slice(-1350))
    if (await inspect.count()) await shot(inspect, 'diagnostic')
    throw e
  } finally {
    await browser.close()
  }
}
main()
