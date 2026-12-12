const { chromium } = require(process.argv[2])
async function run() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      offline: true,
    })
    page.setDefaultTimeout(4500)
    page.on('pageerror', (e) => console.error(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text().slice(0, 220))
    })
    const click = (t) => page.getByText(t, { exact: true }).first().click()
    await page.goto(
      require('node:url').pathToFileURL('workbench/dist/patchos.html').href,
    )
    try {
      await click('Play')
      await page
        .getByRole('status')
        .first()
        .filter({ hasText: 'Playing' })
        .waitFor()
      await page.getByLabel('Tone').fill('0.44')
      await page.getByLabel('Dialect').selectOption('frame')
      await page.getByLabel('Example').selectOption({ label: 'Bars' })
      await click('Verify')
      await click('Apply')
      await page
        .getByText(/Applied ·/)
        .first()
        .waitFor()
      await page.getByLabel('Dialect').selectOption('pulse')
      await page
        .locator('.ledger button')
        .filter({ hasText: 'Prepare' })
        .first()
        .click()
      await page.locator('.cm-line').filter({ hasText: 'fmul' }).first().click()
      await click('Wasm')
      await page.screenshot({ path: '/tmp/patch-running.png' })
      await page.locator('.cm-content').click()
      await page.keyboard.press('Control+a')
      await page.keyboard.type('{}')
      await click('Verify')
      await page.getByText(/Rejected ·/).waitFor()
      await click('Restore')
      await click('Stop')
      await page
        .getByRole('status')
        .first()
        .filter({ hasText: 'Stopped' })
        .waitFor()
      await click('Grants')
      await click('Revoke Synth')
      await page.getByRole('button', { name: 'Play', exact: true }).click()
      await page
        .getByText(/Authority denied/)
        .first()
        .waitFor()
    } finally {
      console.log((await page.locator('body').innerText()).slice(0, 520))
      await page.screenshot({ path: '/tmp/os-9.png' })
    }
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
