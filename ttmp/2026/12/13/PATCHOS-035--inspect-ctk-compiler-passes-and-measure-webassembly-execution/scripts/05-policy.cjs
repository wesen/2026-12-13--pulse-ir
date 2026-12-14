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
    await desktop()
    await launch('Service Lab')
    const w = win('Service Lab')
    await button(w, 'Simulate').click()
    await w
      .locator('.sl-plan')
      .filter({ hasText: '3 selector calls' })
      .waitFor()
    await button(w, 'Explore ↗').click()
    await select('select')
    await button(w, 'Compiler').click()
    await pane('Wasm')
      .getByText(/Verified against prepared bytes/)
      .waitFor()
    await pane('Wasm')
      .locator('.cx-row')
      .filter({ hasText: 'call ' })
      .first()
      .waitFor()
    const meta = await pane('Wasm').locator('.cx-module').innerText()
    console.log(meta)
    assert.match(meta, /General only/)
    await shot(w, 'policy')
    assert.deepEqual(errors, [])
  } catch (e) {
    console.error((await page.locator('body').innerText()).slice(-1100))
    throw e
  } finally {
    await browser.close()
  }
}
main()
