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
      console.log(browser.version())
      const state = page.locator('[role=status]').first()
      await click('Play')
      await state.filter({ hasText: 'Playing' }).waitFor()
      await page.getByLabel('Tone').fill('0.44')
      await page.locator('.widgets label').filter({ hasText: '0.44' }).waitFor()
      const download = page.waitForEvent('download')
      await click('Export')
      const path = await (await download).path()
      const data = JSON.parse(require('fs').readFileSync(path))
      console.log('export', Object.keys(data), data.tone)
      await click('Grants')
      await click('Revoke Synth')
      await page.getByLabel('Open project').setInputFiles(path)
      await click('Install silently')
      await state.filter({ hasText: 'Stopped · 5' }).waitFor()
      await click('Play')
      await state.filter({ hasText: 'Playing' }).waitFor()
      await page.getByLabel('Example').selectOption({ label: 'Glass' })
      await click('Verify')
      await click('Apply')
      await page.getByText(/Applied ·/).waitFor()
      await click('Destroy')
      await state.filter({ hasText: 'Destroyed · 0' }).waitFor()
      await click('Reset')
      await page.getByText('Play', { exact: true }).first().waitFor()
      console.log(
        'fresh playback, replacement, destroy and reset passed',
        page.workers().length,
      )
    } finally {
      console.log((await page.locator('body').innerText()).slice(0, 520))
      await page.screenshot({ path: '/tmp/os-10.png' })
    }
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
