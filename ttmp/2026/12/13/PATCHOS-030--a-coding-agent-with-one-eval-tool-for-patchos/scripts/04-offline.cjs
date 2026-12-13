// Execute from the repository root. Pass Playwright's module path.
const { chromium } = require(process.argv[2])
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { pathToFileURL } = require('node:url')
const output = 'workbench/workstation/dist/patchos.html'
const html = readFileSync(output, 'utf8')
assert.equal(
  html,
  readFileSync('workbench/dist/workstation-slop/patchos.html', 'utf8'),
)
assert.ok(html.includes("connect-src 'none'"))
assert.ok(
  readFileSync('workbench/dist/workstation-live/patchos.html', 'utf8').includes(
    "connect-src 'self'",
  ),
)
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({
      viewport: { width: 1320, height: 850 },
      offline: true,
    })
    page.setDefaultTimeout(12000)
    await page.goto(pathToFileURL(output).href)
    const button = (scope, name) =>
      scope.getByRole('button', { name, exact: true }).last()
    await button(page.locator('aside'), 'Coding Agent').click()
    const app = page.locator('section.window[aria-label="Coding Agent"]')
    await app.getByText('Offline', { exact: true }).waitFor()
    assert.ok(await app.locator('textarea').isDisabled())
    await button(app, 'Bytecode').click()
    const sections = app.locator('.ca-view button.blockLabel')
    await sections.last().click()
    assert.match(await app.locator('.ca-view').innerText(), /AddSmi/)
    await app
      .getByLabel('Selected project')
      .selectOption({ label: 'App Studio' })
    await app.getByText('local.builder ↗').waitFor()
    await button(app, 'Bytecode').click()
    await sections.first().waitFor()
    assert.ok((await sections.count()) > 1)
    // Start the large project, then switch before its author worker can finish.
    const target = app.getByLabel('Selected project')
    await target.selectOption({ label: 'Coding Agent' })
    await target.selectOption({ label: 'Counter' })
    await app.getByText('local.counter ↗').waitFor()
    await page.locator('iframe').first().waitFor({ state: 'detached' })
    assert.equal(await target.inputValue(), 'Counter')
    await app.getByText('local.counter ↗').waitFor()
    assert.equal(await page.locator('iframe').count(), 0)
    console.log(
      'Offline Counter and App Studio compiled. No retained iframe. Static file identical.',
    )
  } finally {
    await browser.close()
  }
}
main()
