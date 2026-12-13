const { chromium } = require(process.argv[2])
const assert = require('node:assert/strict')
const { join } = require('node:path')

;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1390, height: 880 } })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 240))
  })
  page.on('pageerror', (e) => errors.push(e.message))
  const app = (name) =>
    page.locator('aside button').filter({ hasText: name }).first().click()
  const button = (name) =>
    page.getByRole('button', { name, exact: true }).last().click()
  const ir = page.locator('.expression-listing').last()
  const snap = async (name) => {
    await page.mouse.move(20, 20)
    await ir.locator('.blockLabel').first().waitFor()
    await ir.screenshot({
      path: join(__dirname, '../sources/screenshots/' + name + '.png'),
    })
  }
  const link = (fn) =>
    ir
      .getByRole('button', { name: '→ @' + fn, exact: true })
      .first()
      .click()
  const row = (text) => ir.locator('.ir-line').filter({ hasText: text }).first()
  try {
    await page.goto(process.argv[3] ?? 'http://127.0.0.1:8231/patchos.html')
    await app('Counter')
    await button('Increment')
    assert.equal(await page.locator('.ctk-counter strong').innerText(), '1')
    await app('System Inspector')
    await button('Live UI')
    await link('onClick#2')
    await row('setCount').waitFor()
    await snap('counter-bytecode')
    assert.match(
      await ir.locator('.ir-declaration').innerText(),
      /setCount\(n => n \+ 1\)/,
    )
    await link('f0')
    await row('AddSmi').waitFor()
    await ir.locator('.source-line').first().click()
    assert.match(
      await page.locator('.cm-line.trace-line').last().innerText(),
      /n => n \+ 1/,
    )
    await button('Bytecode')
    await button('← @onClick#2')
    assert.match(await ir.locator('[data-traced]').innerText(), /CreateClosure/)
    await row('CallUndefinedReceiver1').locator('.pc').click()
    assert.equal(await ir.locator('[data-traced]').count(), 2)
    await row(' = call ').locator('.ir-op').click()
    assert.equal(await ir.locator('.linked').count(), 4)
    await snap('counter-ign')
    assert.match(
      await ir.locator('.ir-declaration').innerText(),
      /setCount\(n => n \+ 1\)/,
    )
    await link('f0')
    await row(' = add ').locator('.pc').click()
    assert.match(await ir.locator('[data-traced]').innerText(), /AddSmi/)
    await button('YAML')
    await page.getByLabel('YAML').last().waitFor()
    await button('Listing')
    await row('AddSmi').waitFor()
    await app('App Studio')
    await button('Build & verify')
    await button('Package IR')
    await link('onClick#2')
    await row('CreateClosure').locator('.source-line').click()
    assert.match(await ir.locator('.ir-preview').innerText(), /Increment/)
    await ir.locator('.ir-pool summary').click()
    await ir.locator('.ir-pool .closure').click()
    await row('AddSmi').waitFor()
    // The same pinned compiler defers preview.js evaluation in Text Lens.
    await app('Text Lens')
    await button('Allow and launch')
    await page.getByText(/lines · .*words/).first().waitFor()
    await page.getByLabel('Find in file').fill('Paint')
    await page.locator('mark').first().waitFor()
    assert.deepEqual(errors, [])
    console.log(
      'Counter, closures, JSX, bytecode, ign, inputs and uses, YAML, package links and the lazy Text Lens preview passed',
    )
  } catch (error) {
    console.log(errors, (await page.locator('body').innerText()).slice(-600))
    throw error
  } finally {
    await browser.close()
  }
})()
