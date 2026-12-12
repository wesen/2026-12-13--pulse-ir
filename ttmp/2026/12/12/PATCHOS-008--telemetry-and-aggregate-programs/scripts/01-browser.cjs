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
      await page.getByText('Playing', { exact: true }).waitFor()
      await page.waitForFunction(() =>
        document
          .querySelector('canvas')
          ?.getContext('2d')
          .getImageData(0, 0, 640, 160)
          .data.some((x) => x),
      )
      await page
        .getByText(/Reduce reply/)
        .first()
        .waitFor()
      await click('Stop')
      await page.getByText('Stopped', { exact: true }).waitFor()
      await page.waitForTimeout(300)
      const before = await page.locator('pre').innerText()
      await page.waitForTimeout(300)
      if ((await page.locator('pre').innerText()) !== before)
        throw Error('Telemetry recursed')
      console.log('canvas drawn, telemetry quiescent')
    } finally {
      console.log((await page.locator('body').innerText()).slice(0, 520))
      await page.screenshot({ path: '/tmp/os-8.png' })
    }
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
