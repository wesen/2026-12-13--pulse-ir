const { chromium } = require(process.argv[2])
const assert = require('node:assert/strict')
const { join } = require('node:path')

;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1480, height: 940 } })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 240))
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('dialog', (d) => d.accept())
  const app = (name) =>
    page.locator('aside button').filter({ hasText: name }).first().click()
  const button = (name) =>
    page.getByRole('button', { name, exact: true }).last().click()
  const snap = async (name) => {
    await page.mouse.move(20, 20)
    await page.screenshot({
      path: join(__dirname, '../sources/screenshots/' + name + '.png'),
    })
  }
  try {
    await page.goto(process.argv[3] ?? 'http://127.0.0.1:8231/patchos.html')
    await page
      .locator('aside button')
      .filter({ hasText: 'Text Lens' })
      .first()
      .waitFor()
    await app('Text Lens')
    await button('Allow and launch')
    const lens = page
      .locator('section.window')
      .filter({ hasText: 'Text Lens' })
      .last()
    await lens
      .getByText(/lines · .*words/)
      .first()
      .waitFor()
    console.log('Text Lens', (await lens.innerText()).slice(0, 290))
    await page.getByLabel('Find in file').fill('Paint')
    await lens.locator('mark').first().waitFor()
    await snap('text-lens')
    await page.getByLabel('Find in file').fill('')
    await page
      .getByRole('button', { name: /Refresh/ })
      .last()
      .click()
    await lens
      .getByText(/lines · .*words/)
      .first()
      .waitFor()
    await app('System Inspector')
    await button('Live UI')
    await button('Activity')
    const panel = page.locator('.live-activity')
    const row = (text) =>
      panel.locator('tbody tr').filter({ hasText: text }).first()
    await row('storage.readText').waitFor()
    await row('storage.readText').locator('button').first().click()
    await row('storage.list').waitFor()
    console.log('Activity', (await panel.innerText()).slice(0, 650))
    await snap('activity')
    const pause = panel
      .locator('tbody tr')
      .filter({ hasText: 'storage.js:pages' })
      .filter({ hasText: 'suspend' })
      .first()
    await pause.getByText(/^L\d+/).click()
    assert.equal(
      await page.getByLabel('Source file').inputValue(),
      'storage.js',
    )
    await page
      .locator('.cm-content')
      .filter({ hasText: 'async function' })
      .first()
      .waitFor()
    await snap('source')
    await button('Activity')
    await pause.getByText(/^@\d+/).click()
    await page
      .locator('.expression-listing .ir-line')
      .filter({ hasText: 'SuspendGenerator' })
      .first()
      .waitFor()
    await snap('bytecode')
    await button('Activity')
    await pause.getByText('storage.js:pages', { exact: false }).last().click()
    await page
      .locator('.ir-line')
      .filter({ hasText: 'frame_save' })
      .first()
      .waitFor()
    await snap('ign')
    // Inventory's sibling storage requests have distinct request IDs on one turn.
    await button('Requests')
    await button('Capture bodies')
    await app('Inventory')
    await button('Allow and launch')
    const inv = page
      .locator('section.window')
      .filter({ hasText: 'Inventory.json' })
      .last()
    await inv.getByLabel('New item').fill('Bass')
    await button('Add')
    await button('Save')
    await inv.getByText('Saved', { exact: true }).waitFor()
    await inv.getByLabel('Filter').fill('bass')
    await button('Remove')
    await inv.getByText('No matching items').waitFor()
    await button('Load')
    await inv.getByText('Loaded', { exact: true }).waitFor()
    await inv.getByText(/Bass/).first().waitFor()
    await page
      .locator('footer button')
      .filter({ hasText: 'System Inspector' })
      .first()
      .click()
    const request = (name) =>
      page
        .locator('.request')
        .filter({ hasText: 'local.inventory → files.' + name })
        .first()
    await request('readText').click()
    await button('Trace root')
    await request('resolve').waitFor()
    const requests = await page.locator('.request').allInnerTexts()
    assert.equal(requests.length, 2)
    assert.notEqual(requests[0].split(' · ')[0], requests[1].split(' · ')[0])
    console.log('Inventory load', requests.join(' | '))
    await snap('inventory-load')
    assert.deepEqual(errors, [])
    console.log(
      'Passed scoped storage, matching, refresh, root, JSX, bytecode and ign',
    )
  } catch (error) {
    console.log('errors', errors)
    console.log((await page.locator('body').innerText()).slice(-1350))
    await page.screenshot({ path: '/tmp/patchos-023-failure.png' })
    throw error
  } finally {
    await browser.close()
  }
})()
