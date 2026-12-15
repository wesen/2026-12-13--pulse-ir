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
  try {
    await page.goto('https://apps.slop.f.scapegoat.dev/patchos', {
      timeout: 30000,
    })
    console.log(
      page.url(),
      page.frames().map((f) => f.url().split('?')[0].slice(0, 110)),
    )
    const ui = page.frameLocator('iframe').first()
    await button(ui.locator('aside').first(), 'Counter').click({
      timeout: 15000,
    })
    await ui.getByTitle('View source and IR').last().click()
    await button(
      ui.locator('section.window[aria-label="System Inspector"]').last(),
      'Explore ↗',
    ).click()
    await ui.getByLabel('Trace function').selectOption('onClick#2')
    console.log(
      'Explorer online',
      await ui
        .locator('[data-pane="Bytecode"]')
        .getByText('setCount', { exact: true })
        .first()
        .innerText(),
      errors,
    )
    await button(ui.locator('aside').first(), 'Service Lab').click()
    const lab = ui.locator('section.window[aria-label="Service Lab"]').last()
    await button(lab, 'Simulate').click()
    await lab.locator('.sl-task').first().waitFor()
    const order = await lab.locator('.sl-task b').allTextContents()
    assert.deepEqual(order, ['mix', 'render', 'export'])
    await shot(lab, 'live')
    console.log('Service Lab online', order)
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
