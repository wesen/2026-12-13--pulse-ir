// Run with Node from the repository root. Pass the Playwright module path.
const { chromium } = require(process.argv[2])
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1530, height: 980 } })
  page.setDefaultTimeout(6000)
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
    await launch('Terminal')
    const terminal = win('Terminal')
    await terminal.getByTitle('View source and IR').click()
    await button(inspect, 'Processes').click()
    const service = inspect
      .getByRole('row')
      .filter({ hasText: 'Picture Summary' })
    await button(service, 'Explore ↗').click()
    await select('Pictures.js:summarize')
    await button(inspect, 'Execution').click()
    await button(inspect, '● Record').click()
    await button(inspect, '■ Stop').waitFor()
    await button(terminal, 'pictures').evaluate((el) => el.click())
    await terminal
      .getByText(/Picture Summary · request/)
      .last()
      .waitFor()
    await button(inspect, '■ Stop').click()
    const calls = pane('Runtime')
      .locator('.cx-byte')
      .filter({ hasText: 'files.list' })
    await calls.first().waitFor()
    await calls.first().locator('.cx-row').click()
    await pane('ign IR')
      .locator('.cx-selected')
      .filter({ hasText: 'call' })
      .waitFor()
    console.log((await pane('Runtime').innerText()).slice(0, 480))
    await shot(inspect, 'service')
    await calls.first().locator('.cx-link').click()
    await inspect.locator('.request-route').getByText('files.list').waitFor()
    await button(inspect, 'Explore ↗').click()
    await pane('ign IR')
      .locator('.cx-selected')
      .filter({ hasText: 'call' })
      .waitFor()
    await button(inspect, '← Back').click()
    await button(inspect, 'Debug').click()
    await button(
      inspect.locator('.bar').filter({ hasText: 'Picture Summary' }),
      'Attach',
    ).click()
    await button(inspect, 'Detach').waitFor()
    await button(terminal, 'pictures').evaluate((el) => el.click())
    await inspect.getByText(/Paused at L/).waitFor()
    await button(inspect, 'Explore ↗').click()
    await pane('Source').locator('.cx-selected').waitFor()
    assert.match(
      await pane('Source').locator('.cx-selected').innerText(),
      /serial = \+\+requests/,
    )
    console.log(
      'paused',
      await inspect.locator('.cx output').innerText(),
      await pane('Source').locator('.cx-selected').innerText(),
    )
    await shot(inspect, 'paused')
    await button(inspect, '← Back').click()
    await button(inspect, 'Continue').click()
    await button(inspect, 'Detach').click()
    await terminal
      .getByText(/Picture Summary · request 2/)
      .last()
      .waitFor()
    assert.deepEqual(errors, [])
  } catch (e) {
    console.error((await page.locator('body').innerText()).slice(-690))
    throw e
  } finally {
    await browser.close()
  }
}
main()
