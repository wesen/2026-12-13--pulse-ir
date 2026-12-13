// Local test server only. Use the fake backend and throwaway visitor accounts.
const { chromium } = require(process.argv[2])
const assert = require('node:assert/strict')
const url = 'http://apps.localhost:18328/patchos'
const button = (scope, name) =>
  scope.getByRole('button', { name, exact: true }).last()
module.exports = async function run(check) {
  const browser = await chromium.launch({ channel: 'chrome' })
  const context = await browser.newContext({
    viewport: { width: 1480, height: 944 },
  })
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) =>
    console.error('Browser:', e.message.slice(0, 240)),
  )
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 220))
  })
  const frame = page.frameLocator('iframe#app')
  const launch = async (name) => {
    await button(frame.locator('aside'), name).click()
    const win = frame
      .locator('section.window[aria-label="' + name + '"]')
      .last()
    if (name === 'Score Notes') await button(frame, 'Allow and launch').click()
    await win.waitFor()
    return win
  }
  const login = async (email) => {
    await page.goto(url)
    await page.locator('#me a').filter({ hasText: 'Sign in' }).click()
    await page.locator('input[name=email]').fill(email)
    await page.locator('form button').click()
    await page.waitForURL((u) => u.href.startsWith(url))
    await frame.locator('aside').waitFor()
  }
  try {
    await check({ page, frame, login, launch, button, assert, url })
  } catch (e) {
    console.error(
      'Shell:',
      (await page.locator('body').innerText()).slice(0, 240),
    )
    if (await page.locator('iframe#app').count())
      console.error(
        'Frame:',
        (
          await frame
            .locator('body')
            .innerText({ timeout: 1500 })
            .catch(() => '')
        ).slice(-700),
      )
    throw e
  } finally {
    await browser.close()
  }
}
