const { chromium } = require(process.argv[2])
;(async () => {
  const b = await chromium.launch({ channel: 'chrome' })
  const p = await b.newPage({
    offline: true,
    viewport: { width: 1440, height: 900 },
  })
  p.setDefaultTimeout(4500)
  p.on('pageerror', (e) => console.log('error', e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') console.log('console', m.text().slice(0, 200))
  })
  const click = (t) => p.getByText(t, { exact: true }).first().click(),
    app = (t) =>
      p.locator('aside button').filter({ hasText: t }).first().click(),
    btn = (t) => p.getByRole('button', { name: t, exact: true }).last().click(),
    wait = (t) => p.getByText(t, { exact: true }).last().waitFor()
  p.on('dialog', (d) => d.accept())
  try {
    await p.goto(
      require('node:url').pathToFileURL(
        'workbench/workstation/dist/patchos.html',
      ).href,
    )
    await p.locator('aside').waitFor()
    await app('Markdown')
    await p.getByLabel('Document name').fill('Field.md')
    await p.locator('.cm-content').click()
    await p.keyboard.insertText('# Field notes\n\nAcross windows 🎹')
    await btn('Save')
    await p.getByText(/Saved · r1/).waitFor()
    await p.reload()
    await app('Files')
    await click('Documents')
    await p.locator('td button').filter({ hasText: 'Field.md' }).dblclick()
    await p
      .locator('.cm-content')
      .filter({ hasText: 'Across windows' })
      .waitFor()
    await p.locator('footer button').filter({ hasText: 'Files' }).click()
    await p.locator('td button').filter({ hasText: 'Field.md' }).dblclick()
    await p.locator('.cm-content').nth(1).waitFor()
    const append = async (text) => {
      await p.locator('.cm-content').last().click()
      await p.keyboard.press('Control+End')
      await p.keyboard.insertText(text)
      await btn('Save')
    }
    await append(' first')
    await p.getByText(/Saved · r2/).waitFor()
    await p
      .locator('footer button')
      .filter({ hasText: 'Markdown' })
      .first()
      .click()
    await append(' losing draft')
    await p
      .getByText(/Conflict/)
      .first()
      .waitFor()
    await btn('Save copy')
    await p
      .getByText(/Saved · r1/)
      .first()
      .waitFor()
    await app('Inventory')
    await btn('Allow and launch')
    await btn('Save')
    await wait('Saved')
    await btn('Load')
    await wait('Loaded')
    console.log(b.version(), 'workers', p.workers().length)
  } finally {
    console.log((await p.locator('body').innerText()).slice(-420))
    await p.screenshot({ path: '/tmp/w16.png' })
    await b.close()
  }
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
