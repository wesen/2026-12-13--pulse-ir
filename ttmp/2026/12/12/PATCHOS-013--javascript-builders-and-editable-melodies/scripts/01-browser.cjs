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
      const state = page.locator('[role=status]').first()
      await click('Play')
      await state.filter({ hasText: 'Playing' }).waitFor()
      for (const [i, v] of [
        [2, '43'],
        [1, '40'],
        [4, 'rest'],
      ]) {
        await page
          .getByLabel('Pitch step ' + i, { exact: true })
          .selectOption(v)
        await page
          .locator('.steps select.manual')
          .nth(i === 2 ? 0 : i === 1 ? 1 : 2)
          .waitFor()
        await state.filter({ hasText: 'Playing' }).waitFor()
      }
      await click('JavaScript')
      await page.getByText('notes', { exact: true }).first().waitFor()
      await page.screenshot({ path: '/tmp/patchos-013.png' })
      await click('Applications')
      await page.getByRole('button', { name: /Glass staircase/ }).click()
      await page.screenshot({ path: '/tmp/patchos-js.png' })
      await page.locator('dialog').getByText('Close', { exact: true }).click()
      const cm = page.locator('.cm-content').first()
      await cm.click()
      await page.keyboard.press('Control+a')
      await page.keyboard.insertText(
        'return patch.score().steps(16).bpm(123).wave("square").hit(1).pitch(39).level(0.5).decay(2).transpose(0).mute([]).note(0,60)',
      )
      await click('Build JSON')
      await click('Verify')
      await click('Apply')
      await page
        .getByText(/123 BPM/)
        .first()
        .waitFor()
      await state.filter({ hasText: 'Playing' }).waitFor()
      console.log(
        'built',
        await page.getByLabel('Pitch step 1', { exact: true }).inputValue(),
        page.workers().length,
      )
    } finally {
      console.log((await page.locator('body').innerText()).slice(0, 520))
      await page.screenshot({ path: '/tmp/os-13.png' })
    }
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
