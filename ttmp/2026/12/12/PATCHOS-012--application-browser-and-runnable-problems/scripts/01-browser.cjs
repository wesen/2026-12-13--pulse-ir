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
        .locator('[role=status]')
        .first()
        .filter({ hasText: 'Playing' })
        .waitFor()
      await click('Applications')
      await page.locator('dialog .cm-content[contenteditable=false]').waitFor()
      await page.getByRole('button', { name: /Glass staircase/ }).click()
      await page.screenshot({ path: '/tmp/patchos-012.png' })
      await page.getByRole('button', { name: /Pair counter/ }).click()
      await click('Start application')
      await click('Add pair')
      await page.getByText('Total · 2').waitFor()
      console.log('workers', page.workers().length)
      await click('Applications')
      await page.getByRole('button', { name: /Signal energy/ }).click()
      await click('Start application')
      await page
        .locator('[role=status]')
        .first()
        .filter({ hasText: 'Stopped · 5' })
        .waitFor()
      await click('Play')
      await page
        .locator('[role=status]')
        .first()
        .filter({ hasText: 'Playing' })
        .waitFor()
    } finally {
      console.log((await page.locator('body').innerText()).slice(0, 520))
      await page.screenshot({ path: '/tmp/os-12.png' })
    }
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
