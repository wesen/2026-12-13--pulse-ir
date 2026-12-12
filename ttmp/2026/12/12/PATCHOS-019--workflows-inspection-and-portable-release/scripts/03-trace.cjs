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
    const snap = async (name) => {
      await p.mouse.move(15, 15)
      await p.screenshot({ path: '/tmp/v3-' + name + '.png' })
    }
    await app('System Inspector')
    await btn('Capture bodies')
    await app('Synth Studio')
    await btn('Allow and launch')
    await btn('▶ Play')
    await wait('Playing')
    await p.getByLabel('Pitch').first().fill('48')
    await p.getByLabel('Wave').selectOption('square')
    await btn('▶ Play')
    await wait('Playing')
    await btn('Stop')
    await p
      .locator('footer button')
      .filter({ hasText: 'System Inspector' })
      .click()
    await p
      .locator('.request')
      .filter({ hasText: 'synth.play' })
      .nth(1)
      .waitFor()
    await p
      .locator('.request')
      .filter({ hasText: 'synth.play' })
      .first()
      .click()
    await btn('Trace root')
    await snap('trace')
    await btn('Reply')
    await snap('reply')
    await btn('Changes')
    await p
      .locator('.monitor .cm-content')
      .filter({ hasText: 'midi' })
      .waitFor()
    await snap('changes')
    await btn('Score')
    await snap('score')
    await p
      .locator('.request')
      .filter({ hasText: 'compiler.compile' })
      .first()
      .click()
    await btn('Input')
    await snap('compile')
    await btn('Inspect Pulse ↗')
    await snap('pulse')
    await btn('Profile')
    await p.locator('.ir output').filter({ hasText: 'Instrumented' }).waitFor()
    await p.getByTitle('Close', { exact: true }).last().click()
    await p
      .locator('.request')
      .filter({ hasText: 'synth.play' })
      .first()
      .click()
    await btn('@main/play ↗')
    await snap('handler')
    await p.getByLabel('Program', { exact: true }).selectOption('source')
    await snap('source')
    await btn('Audio')
    await snap('stats')
    await btn('Clear bodies')
    await p.getByText(/0 in memory/).waitFor()
    console.log(
      'Inspected two Play payloads, child compiler, Score, differences, source and handler',
    )
    console.log(b.version(), 'workers', p.workers().length)
  } finally {
    console.log((await p.locator('body').innerText()).slice(-420))
    await p.screenshot({ path: '/tmp/trace3.png' })
    await b.close()
  }
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
