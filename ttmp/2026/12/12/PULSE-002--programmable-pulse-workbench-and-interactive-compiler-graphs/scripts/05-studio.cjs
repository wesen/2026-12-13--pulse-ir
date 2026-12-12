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
  const status = page.locator('[role=status]')
  const click = async (text) =>
    page.getByText(text, { exact: true }).first().click()
  const ready = () =>
    page.waitForFunction(() =>
      document.querySelector('[role=status]')?.textContent.includes('Compiled'),
    )
  try {
    await page.goto(
      require('node:url').pathToFileURL('workbench/dist/pulse.html').href,
    )
    await ready()
    console.log(
      await status.innerText(),
      await page.locator('.trace-line').allTextContents(),
    )
    await click('▶ Load & play')
    await page.waitForFunction(() =>
      document
        .querySelector('.monitor .readout')
        .textContent.includes('Playing'),
    )
    await page.locator('[aria-label="feedback"]').fill('0.44')
    await page.screenshot({ path: '/tmp/pulse-studio.png' })
    await page.locator('[aria-label="delay"]').selectOption('256')
    await ready()
    console.log(
      'structural',
      await status.innerText(),
      await page.locator('.monitor .readout').innerText(),
    )
    await click('Trace')
    await page
      .locator('.cm-line')
      .filter({ hasText: 'const old' })
      .first()
      .click()
    await page.waitForFunction(
      () =>
        document.querySelector('.formula')?.textContent.includes('read') ||
        document.querySelector('.rows .selected')?.textContent.includes('read'),
    )
    console.log(
      'click',
      await page.locator('.rows .selected').allTextContents(),
    )
    await click('← Back')
    await click('Wasm')
    console.log('linked', await page.locator('.rows .linked').allTextContents())
    await page.locator('.rows .linked').last().click()
    await click('Perf')
    await click('Profile blocks')
    await page.locator('.metric').filter({ hasText: 'calls' }).first().waitFor()
    console.log(await page.locator('article').last().innerText())
    await click('Benchmark')
    await page
      .getByText(/× realtime/)
      .first()
      .waitFor()
    console.log(await page.locator('.big').innerText())
    await click('■ Stop')
    const preset = page.getByLabel('Processor preset')
    await preset.selectOption({ label: 'Gate' })
    await ready()
    await click('Pulse CFG')
    await page.locator('.graphPane [data-ref]').first().click()
    console.log('CFG', await page.locator('.graphPane .on').count())
    await preset.selectOption({ label: 'Batch / 512' })
    await ready()
    await page
      .locator('.rows button')
      .filter({ hasText: 'p.fmul' })
      .first()
      .click()
    console.log('JSON', await page.locator('.trace-line').allTextContents())
    await preset.selectOption({ label: 'Gain' })
    await ready()
    await click('Agent')
    await page.getByPlaceholder('Add a gain slider').fill('add gain')
    await click('Run')
    await click('Compile preview')
    await page.getByText(/Verified ·/).waitFor()
    await click('Apply to editor')
    await click('Compile')
    await ready()
    await click('Code')
    await page.locator('.cm-content').click()
    await page.keyboard.press('Control+End')
    await page.keyboard.type(' // edit')
    await page.keyboard.press('Control+Enter')
    await ready()
    console.log('edited', await status.innerText())
    if (errors.length) throw Error(errors.join(', '))
  } finally {
    console.log(await status.allTextContents())
    await page.screenshot({ path: '/tmp/pulse-last.png' })
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
