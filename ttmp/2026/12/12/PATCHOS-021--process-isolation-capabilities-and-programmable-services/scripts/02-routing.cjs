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
      await p.screenshot({ path: '/tmp/021-' + n + '.png' })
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
    const row = (t) => p.locator('.request').filter({ hasText: t }).first()
    const route = p.locator('.request-route')
    const trace = (t) => route.filter({ hasText: t }).waitFor()
    await app('Counter')
    await btn('Increment')
    await focus('System Inspector')
    await row('desktop → ui.mount').click()
    await btn('View IR')
    await p
      .locator('.monitor .cm-content')
      .filter({ hasText: 'Live ui.inspect' })
      .waitFor()
    await snap('mount-live')
    await btn('Back to request')
    await route.getByRole('button', { name: /Parent/ }).click()
    await trace('desktop.openWindow')
    await route.getByRole('button', { name: /Parent/ }).click()
    await trace('registry.launch')
    await btn('Live UI')
    await btn('CTK')
    const listing = p.locator('.expression-listing')
    await listing.getByText('ui.formatInt', { exact: true }).waitFor()
    await listing.getByText('ui.add', { exact: true }).click()
    if ((await listing.locator('.linked').count()) !== 3)
      throw Error('Check CTK inputs and uses')
    await snap('listing')
    await btn('YAML')
    await p
      .locator('.monitor .cm-content')
      .filter({ hasText: 'graphs:' })
      .waitFor()
    await snap('yaml')
    await btn('Listing')
    await p.getByLabel('CTK program').selectOption('@main/up')
    if ((await listing.locator('.blockLabel').count()) !== 1)
      throw Error('CTK program filter failed')
    await btn('Requests')
    await focus('Counter')
    await close()
    await btn('Capture bodies')
    await app('Counter')
    await btn('Increment')
    await close()
    await row('local.counter → ui.event').click()
    await row('desktop → ui.mount').click()
    await btn('Trace root')
    await btn('View IR')
    await p
      .locator('.monitor .cm-content')
      .filter({ hasText: 'Captured at mount' })
      .waitFor()
    await snap('mount-trace')
    await p.getByRole('button', { name: /Clear root/ }).click()
    await app('Terminal')
    await btn('Pictures')
    await wait('0 records')
    await close()
    await p.getByLabel('Filter requests').fill('workflow')
    await row('workflow → files.list').click()
    await trace('Terminal')
    await btn('Trace root')
    await snap('delegated')
    await route.getByRole('button', { name: /Parent/ }).click()
    await trace('workflow.run')
    await p.getByRole('button', { name: /Clear root/ }).click()
    await btn('Clear bodies')
    await row('desktop → ui.mount').click()
    await wait('Metadata only')
    if (await p.getByRole('button', { name: 'View IR', exact: true }).count())
      throw Error('detached payload remained')
    console.log(
      'Live and captured bindings, ancestry, delegation, metadata and clear passed',
    )
  } finally {
    console.log((await p.locator('body').innerText()).slice(-520))
    await p.screenshot({ path: '/tmp/021-end.png' })
    await b.close()
  }
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
