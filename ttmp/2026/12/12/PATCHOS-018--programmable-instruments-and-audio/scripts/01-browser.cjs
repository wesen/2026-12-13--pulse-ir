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
    await p.evaluate(() => {
      const proto = CanvasRenderingContext2D.prototype,
        draw = proto.fillText
      proto.fillText = function (value, ...a) {
        if (this.canvas.matches('.scope')) this.canvas.dataset.label = value
        return draw.call(this, value, ...a)
      }
    })
    await app('Synth Studio')
    await btn('Allow and launch')
    await p.getByLabel('Pitch').first().fill('48')
    await p.locator('.matrix button').nth(3).click()
    await p.getByLabel('Wave').selectOption('square')
    await btn('▶ Play')
    await wait('Playing')
    await p.waitForFunction(() => {
      const s = document.querySelector('.scope').dataset.label
      return (
        +s.split('BLOCKS ')[1] > 0 && +s.split('PEAK ')[1]?.split(' ')[0] > 0
      )
    })
    console.log(await p.locator('.scope').getAttribute('data-label'))
    await p.getByLabel('Tone').press('ArrowRight')
    await p.screenshot({ path: '/tmp/live.png' })
    await btn('Stop')
    await wait('Stopped')
    await btn('▶ Play')
    await btn('Stop')
    await wait('Stopped')
    await p.waitForTimeout(400)
    console.log(await p.locator('.scope').getAttribute('data-label'))
    console.log(b.version(), 'workers', p.workers().length)
  } finally {
    console.log((await p.locator('body').innerText()).slice(-420))
    await p.screenshot({ path: '/tmp/w18.png' })
    await b.close()
  }
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
