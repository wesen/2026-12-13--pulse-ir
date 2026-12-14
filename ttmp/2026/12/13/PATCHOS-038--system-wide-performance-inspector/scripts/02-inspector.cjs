// From workbench, pass the Playwright module path and optionally "live".
const { chromium } = require(process.argv[2])
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1530, height: 980 } })
  const live = process.argv[3] === 'live'
  const ui = live ? page.frameLocator('iframe').first() : page
  const prefix = live ? 'live-' : ''
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('console', (e) => {
    if (e.type() === 'error') console.error(e.text().slice(0, 220))
  })
  page.setDefaultTimeout(8000)
  try {
    const button = (p, name) =>
      p.getByRole('button', { name, exact: true }).last()
    const launch = (name) => button(ui.locator('aside').first(), name).click()
    const windows = ui.locator('section.window[aria-label="System Inspector"]')
    const panel = windows.last()
    const counter = ui.locator('.ctk-counter strong')
    await page.goto(
      live
        ? 'https://apps.slop.f.scapegoat.dev/patchos'
        : pathToFileURL('workstation/dist/patchos.html').href,
    )
    await launch('Counter')
    await button(ui, 'Increment').click()
    await launch('Counter')
    await counter.nth(1).waitFor()
    await launch('System Inspector')
    await button(panel, 'Performance').click()
    const entries = panel.locator('button.perf-row')
    await entries.filter({ hasText: 'Reused' }).first().waitFor()
    await entries.filter({ hasText: 'Counter' }).first().click()
    await panel
      .locator('.perf-heading')
      .getByText(/Live ·/)
      .waitFor()
    assert.deepEqual(await counter.allTextContents(), ['1', '0'])
    const rows = await entries.allInnerTexts()
    console.log(rows)
    assert.equal(rows.filter((x) => x.includes('Counter')).length, 2)
    assert(rows.some((x) => x.includes('Picture Summary')))
    await panel.screenshot({
      path: __dirname + '/../sources/' + prefix + 'performance.png',
    })
    const detail = await panel.locator('.perf-detail').innerText()
    assert(detail.includes('Bailouts'))
    await button(panel, 'Pause').click()
    const frozen = await panel.locator('.perf').innerText()
    await launch('System Inspector')
    await windows.nth(1).waitFor()
    await button(panel, 'Performance').click()
    await panel
      .locator('.perf-heading')
      .getByText(/Live ·/)
      .waitFor()
    assert.equal(await windows.first().locator('.perf').innerText(), frozen)
    await panel.getByTitle('Close', { exact: true }).click()
    await windows.nth(1).waitFor({ state: 'detached' })
    await button(panel, 'Resume').click()
    await panel
      .locator('.perf-heading')
      .getByText(/Live ·/)
      .waitFor()
    await entries.filter({ hasText: 'Desktop' }).click()
    await panel
      .locator('.perf-detail button')
      .filter({ hasText: 'Request #' })
      .click()
    await button(panel, 'Performance').click()
    await entries.filter({ hasText: 'Picture Summary' }).click()
    await button(panel, 'Open program ↗').click()
    await panel.getByLabel('Trace function').waitFor()
    await button(panel, 'Compiler').click()
    await panel
      .locator('[data-pane="Wasm"]')
      .getByText(/Verified against prepared bytes/)
      .waitFor()
    assert.deepEqual(errors, [])
    fs.writeFileSync(
      __dirname + '/../sources/' + prefix + '02-inspector.json',
      JSON.stringify({ browser: browser.version(), rows, detail }, null, 2) +
        '\n',
    )
  } catch (e) {
    console.error((await ui.locator('body').innerText()).slice(-950))
    throw e
  } finally {
    await browser.close()
  }
}
main()
