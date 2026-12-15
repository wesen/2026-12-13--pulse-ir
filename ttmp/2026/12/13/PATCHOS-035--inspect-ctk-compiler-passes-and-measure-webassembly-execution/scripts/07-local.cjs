// Run from the repository root with the Playwright module path as argv[2].
const { chromium } = require(process.argv[2])
const assert = require('node:assert/strict')

async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({
      viewport: { width: 1530, height: 980 },
    })
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    await page.goto('https://apps.slop.f.scapegoat.dev/patchos')
    const ui = page.frameLocator('iframe').first()
    const button = (scope, name) =>
      scope.getByRole('button', { name, exact: true }).last()
    const launch = (name) => button(ui.locator('aside').first(), name).click()
    const win = (title) =>
      ui.locator('section.window[aria-label="' + title + '"]').last()
    await launch('Counter')
    const counter = win('Counter')
    await button(counter, 'Increment').click()
    assert.equal(await counter.getAttribute('data-engine'), 'WebAssembly')
    assert.equal(await counter.locator('.ctk-counter strong').innerText(), '1')
    console.log('Counter · Wasm · 1')
    await counter.getByTitle('View source and IR').click()
    const inspect = win('System Inspector')
    await button(inspect, 'Explore ↗').click()
    await ui.getByLabel('Trace function').selectOption('f0')
    await button(inspect, 'Compiler').click()
    const wasm = ui.locator('[data-pane="Wasm"]')
    await wasm.locator('.cx-row').filter({ hasText: 'i32.add' }).first().click()
    await ui
      .locator('[data-pane="ign IR"] .cx-selected')
      .filter({ hasText: ' = add ' })
      .waitFor()
    const status = await wasm.locator('.cx-module').innerText()
    console.log(status)
    assert.match(status, /Verified against prepared bytes/)
    assert.match(status, /1 i32/)
    await inspect.screenshot({
      path: __dirname + '/../sources/screenshots/live-local.png',
    })
    await launch('Service Lab')
    const lab = win('Service Lab')
    await button(lab, 'Simulate').click()
    await lab
      .locator('.sl-plan')
      .filter({ hasText: '3 selector calls' })
      .waitFor()
    const order = await lab.locator('.sl-task b').allTextContents()
    assert.deepEqual(order, ['mix', 'render', 'export'])
    console.log('Live guest session · scheduler', order)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
