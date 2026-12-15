// Run from the repository root with Playwright's module path after pnpm workstation.
const { chromium } = require(process.argv[2])
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({
      viewport: { width: 1480, height: 944 },
    })
    page.setDefaultTimeout(8000)
    page.on('pageerror', (e) => console.error(e.message))
    await page.goto(
      pathToFileURL('workbench/workstation/dist/patchos.html').href,
    )
    const button = (scope, name) =>
      scope.getByRole('button', { name, exact: true }).last()
    await button(page.locator('aside'), 'Counter').click()
    const win = page.locator('section.window[aria-label="Counter"]')
    const bar = win.locator('.title')
    const start = await bar.boundingBox()
    const move = (dx, dy) =>
      page.mouse.move(start.x + 65 + dx, start.y + 16 + dy)
    await move(0, 0)
    await page.mouse.down()
    await move(3, 2)
    await page.mouse.up()
    await move(55, 42)
    assert.deepEqual(await bar.boundingBox(), start)
    await move(0, 0)
    await page.mouse.down()
    await move(60, 43)
    await page.mouse.up()
    await move(97, 75)
    const after = await bar.boundingBox()
    assert.equal(after.x, start.x + 60)
    assert.equal(after.y, start.y + 43)
    await move(60, 43)
    await page.mouse.down()
    await move(72, 54)
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    const blurred = await bar.boundingBox()
    await move(117, 96)
    await page.mouse.up()
    assert.deepEqual(await bar.boundingBox(), blurred)
    console.log(
      'No drift on click, deliberate drag moves exactly, release and blur end drag',
    )
  } finally {
    await browser.close()
  }
}
main()
