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
    const snap = async (n) => {
      await p.mouse.move(20, 24)
      await p.screenshot({ path: '/tmp/020-' + n + '.png' })
    }
    const close = async () => {
      const count = await p.locator('section.window').count()
      await p.getByTitle('Close', { exact: true }).last().click()
      await p.waitForFunction(
        (n) => document.querySelectorAll('section.window').length < n,
        count,
      )
    }
    const focus = async (title) => {
      await p
        .locator('footer button')
        .filter({ hasText: title })
        .first()
        .click()
      await p.waitForFunction(
        (n) =>
          document
            .querySelector('section.window:last-of-type')
            .getAttribute('aria-label') === n,
        title,
      )
    }
    await app('System Inspector')
    await btn('Capture bodies')
    await app('Counter')
    await btn('Increment')
    await p.locator('.package').filter({ hasText: '1' }).waitFor()
    await app('Counter')
    await p.locator('.package').filter({ hasText: '0' }).waitFor()
    await close()
    await close()
    await app('Inventory')
    await btn('Allow and launch')
    await p.getByLabel('New item').pressSequentially('Phase cable')
    await btn('Add')
    await wait('Phase cable')
    await btn('Save')
    await wait('Saved')
    await p.getByRole('button', { name: 'Remove' }).last().click()
    await p
      .getByText('Phase cable', { exact: true })
      .waitFor({ state: 'detached' })
    await btn('Load')
    await wait('Loaded')
    await wait('Phase cable')
    await snap('inventory')
    await close()
    await app('Art Tools')
    await wait(
      'Launch Paint for the Cross brush or open Terminal and choose Pictures.',
    )
    await close()
    await app('Paint')
    await btn('Cross')
    await close()
    await app('Terminal')
    await btn('Pictures')
    await wait('0 records')
    await close()
    await app('Synth Studio')
    await btn('Allow and launch')
    await p.getByLabel('Pitch').first().fill('48')
    await btn('▶ Play')
    await wait('Playing')
    await p.getByLabel('Tone').press('ArrowRight')
    await btn('Stop')
    await wait('Stopped')
    await close()
    await app('Files')
    await p.getByTitle('Maximize', { exact: true }).last().click()
    await close()
    const row = (t) => p.locator('.request').filter({ hasText: t }).first()
    await row('synth.play').click()
    await btn('Trace root')
    await row('ui.event').waitFor()
    await row('compiler.compile').waitFor()
    await snap('synth')
    await p.getByRole('button', { name: /Clear root/ }).click()
    await row('ui.mount').click()
    await btn('Trace root')
    await row('registry.launch').waitFor()
    await snap('launch')
    await p.getByRole('button', { name: /Clear root/ }).click()
    await row('files.createFile').click()
    await btn('Trace root')
    await row('ui.event').waitFor()
    await snap('save')
    await btn('Live UI')
    await snap('cleanup')
    console.log('SDK suite and native lifecycle complete')
    console.log(b.version(), 'workers', p.workers().length)
  } finally {
    console.log((await p.locator('body').innerText()).slice(-420))
    await p.screenshot({ path: '/tmp/w20.png' })
    await b.close()
  }
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
