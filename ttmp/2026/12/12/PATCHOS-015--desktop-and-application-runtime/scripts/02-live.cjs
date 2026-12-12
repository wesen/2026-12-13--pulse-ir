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
      await p.mouse.move(8, 12)
      await p.screenshot({ path: '/tmp/v3-' + n + '.png' })
    }
    await app('Counter')
    await btn('Increment')
    await p.getByTitle('View source and IR').click()
    await btn('Live UI')
    await p
      .locator('.monitor .cm-content')
      .filter({ hasText: 'count: 1' })
      .waitFor()
    await snap('state')
    await btn('Widgets')
    await p
      .locator('.monitor .cm-content')
      .filter({ hasText: '/root/count' })
      .waitFor()
    await snap('widgets')
    await btn('View IR')
    await snap('view')
    await btn('Actions')
    await snap('action')
    await p.locator('footer button').filter({ hasText: 'Counter' }).click()
    await btn('Increment')
    await p
      .locator('footer button')
      .filter({ hasText: 'System Inspector' })
      .click()
    await btn('State')
    await p
      .locator('.monitor .cm-content')
      .filter({ hasText: 'count: 2' })
      .waitFor()
    await app('Terminal')
    await p.getByLabel('Command').fill('ui 1')
    await btn('Run')
    await p.locator('.console').filter({ hasText: 'local.counter' }).waitFor()
    await p.getByTitle('View source and IR').last().click()
    await p
      .locator('.monitor .cm-content')
      .last()
      .filter({ hasText: 'Terminal' })
      .waitFor()
    console.log(
      'Live state 1 → 2, widgets, View and Action IR, UI query and native source verified',
    )
    console.log(b.version(), 'workers', p.workers().length)
  } finally {
    console.log((await p.locator('body').innerText()).slice(-420))
    await p.screenshot({ path: '/tmp/ui3.png' })
    await b.close()
  }
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
