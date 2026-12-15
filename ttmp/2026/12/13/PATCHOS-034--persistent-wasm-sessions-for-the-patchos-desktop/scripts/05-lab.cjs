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
  const lab = win('Service Lab')
  const click = (label) => button(lab, label).click()
  const service = (name) => button(lab.locator('.sl-sidebar'), name).click()
  const log = async () => console.log((await lab.innerText()).slice(-370))
  const accept = () => button(page, 'Install program').click()
  const ready = async () => {
    await lab.locator('.sl-plan .sl-task').first().waitFor()
    await log()
  }
  page.on('console', (e) => {
    if (e.type() === 'error') console.error(e.text().slice(-240))
  })
  try {
    await desktop()
    await launch('Service Lab')
    console.log('Launcher entries', await page.locator('aside.launcher button').allTextContents())
    await click('Compile')
    await lab
      .locator('.sl-right')
      .getByText(/select/)
      .first()
      .waitFor()
    await click('Simulate')
    await ready()
    const order = () => lab.locator('.sl-task b').allTextContents()
    assert.deepEqual(await order(), ['mix', 'render', 'export'])
    assert.match(await lab.locator('.sl-plan').innerText(), /3 selector calls/)
    await shot(lab, 'weighted')
    await lab.getByLabel('weight', { exact: true }).press('Home')
    await click('Simulate')
    await ready()
    assert.deepEqual(await order(), ['render', 'mix', 'export'])
    await click('Explore ↗')
    await pane('Graph').locator('svg').waitFor()
    await shot(lab, 'trace')
    await button(lab, '← Back').click()
    await click('Install…')
    await button(page, 'Cancel').click()
    await lab.locator('output').filter({ hasText: 'declined' }).waitFor()
    await click('Install…')
    await accept()
    await lab
      .locator('.sl-right')
      .getByText(/export/)
      .first()
      .waitFor()
    await log()
    await shot(lab, 'events')
    await lab
      .getByLabel('Program example')
      .selectOption({ label: 'Shortest job first' })
    await click('Simulate')
    await ready()
    assert.deepEqual(await order(), ['mix', 'export', 'render'])
    await click('Replace…')
    await button(page, 'Replace program').click()
    await click('Unload')
    await service('synth')
    await click('Simulate')
    await ready()
    await shot(lab, 'score')
    await click('Install…')
    await accept()
    await lab
      .locator('.sl-right')
      .getByText(/wasmBytes/)
      .first()
      .waitFor()
    await page.waitForTimeout(550)
    await lab
      .locator('.sl-right')
      .getByRole('button', { name: 'Refresh', exact: true })
      .click()
    await lab
      .locator('.sl-right')
      .filter({ hasText: /blocks:\s*[1-9]/ })
      .waitFor()
    await log()
    await shot(lab, 'audio')
    await click('Unload')
    await lab.getByLabel('Program example').selectOption({ label: 'Score IR' })
    await click('Simulate')
    await ready()
    assert.equal((await order())[0], '440.0 Hz')
    await service('ui')
    await lab.locator('.sl-doc').waitFor()
    assert(!/mount/.test(await lab.locator('.sl-doc').innerText()))
    assert.deepEqual(errors, [])
  } catch (e) {
    console.log((await page.locator('body').innerText()).slice(-840))
    throw e
  } finally {
    await browser.close()
  }
}
main()
