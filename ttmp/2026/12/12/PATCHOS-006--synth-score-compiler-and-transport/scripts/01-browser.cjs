const { chromium } = require(process.argv[2])
async function run() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      offline: true,
    })
    page.setDefaultTimeout(7200)
    page.on('pageerror', (e) => console.error(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text().slice(0, 220))
    })
    page.on('worker', (w) =>
      w
        .evaluate('typeof self.onmessage')
        .then((x) => console.log('handler', x))
        .catch(() => {}),
    )
    const click = (t) => page.getByText(t, { exact: true }).first().click()
    await page.goto(
      require('node:url').pathToFileURL('workbench/dist/patchos.html').href,
    )
    try {
      await click('Play')
      await page.getByText('Playing', { exact: true }).waitFor()
      await page.getByLabel('Tone').fill('0.44')
      await page
        .getByText(/Tone reply/)
        .first()
        .waitFor()
      await click('Stop')
      await page.getByText('Stopped', { exact: true }).waitFor()
    } finally {
      console.log((await page.locator('body').innerText()).slice(0, 520))
      await page.screenshot({ path: '/tmp/os-6.png' })
    }
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
