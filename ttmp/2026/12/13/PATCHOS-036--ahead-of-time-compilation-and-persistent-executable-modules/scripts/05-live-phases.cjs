// Run from workbench with Playwright. Read the public guest Inspector UI.
const { chromium } = require(process.argv[2])
const fs = require('node:fs')
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({
      viewport: { width: 1580, height: 998 },
    })
    const ui = page.frameLocator('iframe').first()
    const apps = [
      'Counter',
      'Files',
      'Service Lab',
      'Coding Agent',
      'System Inspector',
    ]
    await page.goto('https://apps.slop.f.scapegoat.dev/patchos')
    for (const title of apps) {
      await ui
        .locator('aside')
        .first()
        .getByRole('button', { name: title, exact: true })
        .click()
      await ui
        .locator(
          'section.window[aria-label="' +
            title +
            '"][data-engine="WebAssembly"] .content > *',
        )
        .first()
        .waitFor()
    }
    const panel = ui.locator('section.window[aria-label="System Inspector"]')
    await panel
      .getByRole('button', { name: 'Performance', exact: true })
      .click()
    await panel
      .locator('.perf-heading')
      .getByText(/Live ·/)
      .waitFor()
    await panel.getByRole('button', { name: 'Pause', exact: true }).click()
    const observations = []
    for (const title of apps) {
      await panel.locator('button.perf-row').filter({ hasText: title }).click()
      await panel
        .locator('.perf-detail strong')
        .filter({ hasText: title })
        .first()
        .waitFor()
      const session = panel.locator('.perf-session').first()
      const row = await session.evaluate((el) =>
        Object.fromEntries(
          [...el.querySelectorAll('dl:first-of-type div')].map((item) => [
            item.querySelector('dt').textContent,
            item.querySelector('dd').textContent,
          ]),
        ),
      )
      observations.push({ title, ...row })
    }
    console.table(observations)
    await panel.screenshot({
      path: __dirname + '/../sources/05-live-phases.png',
    })
    fs.writeFileSync(
      __dirname + '/../sources/05-live-phases.json',
      JSON.stringify(observations, null, 2) + '\n',
    )
  } finally {
    await browser.close()
  }
}
main()
