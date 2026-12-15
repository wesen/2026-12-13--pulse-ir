// Run from workbench. Read only public UI and use a disposable guest page.
const { chromium } = require(process.argv[2])
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const target = process.argv[3] || 'local'
const url = {
  f: 'https://apps.slop.f.scapegoat.dev/patchos',
  yolo: 'https://site.slop.yolo.scapegoat.dev/patchos',
  local: pathToFileURL('workstation/dist/patchos.html').href,
}[target]
const dest = __dirname + '/../sources/' + target
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1530, height: 980 } })
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  try {
    await page.addInitScript(() => {
      const copy = structuredClone
      window.mounts = []
      window.structuredClone = function (value, ...rest) {
        if (
          value &&
          Object.hasOwn(value, 'executableKey') &&
          Object.hasOwn(value, 'program')
        )
          window.mounts.push(JSON.stringify(value))
        return copy(value, ...rest)
      }
    })
    await page.goto(url)
    const ui = (await page.locator('#desktop').count())
      ? page
      : page.frameLocator('iframe').first()
    const open = (name) =>
      ui
        .locator('aside')
        .first()
        .getByRole('button', { name, exact: true })
        .click()
    const inspector = ui.locator(
      'section.window[aria-label="System Inspector"]',
    )
    const button = (root, name) =>
      root.getByRole('button', { name, exact: true })
    await open('System Inspector')
    await button(inspector, 'Capture bodies').click()
    await inspector.getByText(/Stop capture/).waitFor()
    await open('Counter')
    const windows = ui.locator('section.window[aria-label="Counter"]')
    await button(windows.first(), 'Increment').click()
    await open('Counter')
    const values = ui.locator('.ctk-counter strong')
    await values.nth(1).waitFor()
    const states = await values.allTextContents()
    assert.deepEqual(states, ['1', '0'])
    const messages = await ui
      .locator('#desktop')
      .evaluate(() => window.mounts.map((s) => JSON.parse(s)))
    assert.equal(messages.length, 3)
    for (const m of messages) {
      assert.deepEqual(Object.keys(m).sort(), [
        'executableKey',
        'id',
        'program',
      ])
      assert.match(m.executableKey, /^[a-f0-9]{64}$/)
    }
    assert.equal(messages[1].executableKey, messages[2].executableKey)
    assert.notEqual(messages[0].executableKey, messages[1].executableKey)
    for (let i = 0; i < 2; i++)
      await windows.last().getByTitle('Close', { exact: true }).click()
    await windows.first().waitFor({ state: 'detached' })
    await inspector.getByLabel('Filter requests').fill('ui.mount')
    const rows = inspector.locator('button.request')
    await rows.nth(2).waitFor()
    await rows.first().click()
    await inspector
      .getByText('executableKey', { exact: false })
      .first()
      .waitFor()
    await inspector.screenshot({ path: dest + '-mount.png' })
    await button(inspector, 'View IR').click()
    await inspector
      .locator('button.blockLabel')
      .filter({ hasText: '/ f0' })
      .click()
    await inspector
      .getByText(/AddSmi/)
      .first()
      .waitFor()
    await inspector.screenshot({ path: dest + '-resolved.png' })
    assert.deepEqual(errors, [])
    const result = {
      target,
      states,
      messages,
      requestBytes: messages.map((m) => Buffer.byteLength(JSON.stringify(m))),
      capturedAfterClose: true,
    }
    fs.writeFileSync(
      dest + '-mount.json',
      JSON.stringify(result, null, 2) + '\n',
    )
    console.log(result)
  } catch (e) {
    console.error(errors)
    for (const f of page.frames())
      console.error(
        (
          await f
            .locator('body')
            .innerText({ timeout: 1200 })
            .catch(() => '')
        ).slice(-640),
      )
    throw e
  } finally {
    await browser.close()
  }
}
main()
