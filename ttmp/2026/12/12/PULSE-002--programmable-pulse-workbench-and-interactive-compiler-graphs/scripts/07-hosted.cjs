const { chromium } = require(process.argv[2])
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.stack?.slice(0, 500))
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 200))
  })
  page.setDefaultTimeout(4000)
  try {
    for (const url of [
      'http://apps.localhost:18300/pulse',
      'https://apps.slop.yolo.scapegoat.dev/pulse',
    ]) {
      console.log(url)
      await page.goto(url)
      const f = page.frameLocator('iframe').first()
      try {
        await f
          .locator('[role=status]')
          .filter({ hasText: 'Compiled' })
          .waitFor({ timeout: 12000 })
        await f.getByText('▶ Load & play', { exact: true }).click()
        await f
          .locator('.monitor .readout')
          .filter({ hasText: 'Playing' })
          .waitFor()
        console.log(await f.locator('.monitor .readout').innerText())
        await f.getByText('Agent', { exact: true }).first().click()
        await f.getByText('Sign in to chat').waitFor()
        console.log(
          (await f.locator('.conversation').innerText()).slice(0, 330),
        )
      } catch (e) {
        console.log(e.message)
        for (const frame of page.frames())
          console.log((await frame.locator('body').innerText()).slice(0, 220))
        process.exitCode = 1
      }
    }
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.log(e.message)
  process.exitCode = 1
})
