// Run from repository root with the Playwright module path and local live URL.
const { chromium } = require(process.argv[2])
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
async function verify() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({
      viewport: { width: 1480, height: 944 },
    })
    page.setDefaultTimeout(8500)
    page.on('pageerror', (err) => console.error(err.message.slice(0, 200)))
    const b = (scope, name) =>
      scope.getByRole('button', { name, exact: true }).last()
    const photo = async (scope, name) =>
      scope.screenshot({
        path: __dirname + '/../sources/screenshots/' + name + '.png',
      })
    await page.goto(process.argv[3])
    const f = page.frameLocator('iframe#app')
    const win = (name) =>
      f.locator('section.window[aria-label="' + name + '"]').last()
    const launch = async (name) => {
      await b(f.locator('aside'), name).click()
      await win(name).waitFor()
      return win(name)
    }
    const inspect = async (scope, name) => {
      const labels = scope.locator('button.blockLabel')
      await labels.nth(4).waitFor()
      const sizes = await labels.evaluateAll((arr) =>
        arr.map((row) => [row.clientWidth, row.clientHeight, row.scrollWidth]),
      )
      console.log(name, sizes)
      assert.ok(sizes.every(([w, , s]) => s <= w))
      // A dialect label is one token, even when the metadata wraps below the name.
      assert.ok(
        await labels.evaluateAll((arr) =>
          arr.every((row) => {
            const dialect = row.querySelector('.ir-dialect')
            return (
              dialect.clientHeight <=
              Math.ceil(parseFloat(getComputedStyle(dialect).lineHeight))
            )
          }),
        ),
      )
      await photo(scope, name)
      await labels.last().click()
      await scope
        .getByText(/AddSmi/)
        .first()
        .waitFor()
      await photo(scope, name + '-detail')
    }
    const agent = await launch('Coding Agent')
    await agent.getByText('Guest', { exact: true }).waitFor()
    await b(agent, 'Bytecode').click()
    await inspect(agent.locator('.ca-view'), 'listing-agent')
    const counter = await launch('Counter')
    await b(counter, 'Increment').click()
    await counter.getByTitle('View source and IR').click()
    const inspector = win('System Inspector')
    await b(inspector, 'Bytecode').click()
    await inspect(inspector.locator('.expression-listing'), 'listing-inspector')
    await page.goto(pathToFileURL('workbench/dist/pulse.html').href)
    await b(page, 'Trace').click()
    await b(page, 'Mid CFG').click()
    const item = page.locator('.graphPane [data-line]').last()
    await item.waitFor()
    const index = await item.getAttribute('data-line')
    await item.click()
    await page.locator('.graphPane .on[data-line="' + index + '"]').waitFor()
    console.log('Selected Mid CFG snapshot line', index)
  } finally {
    await browser.close()
  }
}
verify()
