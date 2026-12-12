const { chromium } = require(process.argv[2])
;(async () => {
  const b = await chromium.launch({ channel: 'chrome' })
  const context = await b.newContext({ viewport: { width: 1440, height: 900 } })
  const p = await context.newPage()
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
    await p.goto('http://127.0.0.1:8173/patchos.html')
    await p.locator('aside').waitFor()
    const snap = async (name) => {
      console.log(name)
      await p.mouse.move(14, 18)
      await p.screenshot({ path: '/tmp/v3-' + name + '.png' })
    }
    const close = () => p.getByTitle('Close', { exact: true }).last().click()
    await snap('desktop')
    await app('Markdown')
    await p.getByLabel('Document name').fill('Session.md')
    await p.locator('.cm-content').click()
    await p.keyboard.insertText(
      '# A study in phase\n\nAn **eight-beat** phrase at 112 BPM. The first step plays MIDI 48, a C one octave below middle C.\n\n',
    )
    await p.getByText(/Edited/).waitFor()
    await p.reload()
    await click('Recover Session.md')
    await p.locator('.cm-content').filter({ hasText: 'A study' }).waitFor()
    await btn('Save')
    await p.getByText(/Saved · r1/).waitFor()
    await close()
    const second = await p.context().newPage()
    await second.goto(p.url())
    await second.locator('aside').waitFor()
    await p.bringToFront()
    console.log('start drawing')
    await app('Paint')
    await btn('Ink')
    const c = p.locator('canvas').last(),
      box = await c.boundingBox()
    await p.getByLabel('Picture name').fill('Phase.png')
    await p.getByLabel('Radius').press('Home')
    for (let j = 0; j < 12; j++) {
      if (j === 7) await p.getByTitle('#de493c').click()
      if (j === 10) await p.getByTitle('#20242a').click()
      for (let k = 0; k <= 44; k++) {
        const t = k / 44
        const x = 0.09 + 0.82 * t,
          y =
            0.5 +
            0.29 *
              Math.sin(t * 4 * Math.PI + j * 0.14) *
              Math.sin(t * Math.PI) +
            (j - 7) * 0.012
        if (!k) {
          await p.mouse.move(box.x + x * box.width, box.y + y * box.height)
          await p.mouse.down()
        } else
          await c.evaluate(
            (c, [x, y]) => {
              const b = c.getBoundingClientRect()
              c.dispatchEvent(
                new PointerEvent('pointermove', {
                  pointerId: 1,
                  pointerType: 'mouse',
                  isPrimary: true,
                  bubbles: true,
                  buttons: 1,
                  clientX: b.x + x * b.width,
                  clientY: b.y + y * b.height,
                }),
              )
            },
            [x, y],
          )
      }
      await p.mouse.up()
    }
    await btn('Save PNG')
    await p.getByText(/Saved · r1/).waitFor()
    await snap('paint')
    await second.getByText('Phase.png', { exact: true }).waitFor()
    console.log('Other tab received Phase.png')
    await second.close()
    await close()
    await click('Session.md')
    await p.locator('.cm-content').click()
    await p.keyboard.press('Control+End')
    await p.getByLabel('Insert image').selectOption('Phase.png')
    await p.locator('article img[src]').waitFor()
    await btn('Save')
    await p.getByText(/Saved · r2/).waitFor()
    await snap('note')
    await close()
    await app('Browser')
    const url = 'patch://workspace/Documents/Session.md'
    await p.getByLabel('Location').fill(url)
    await btn('Go')
    await p.locator('article img[src]').waitFor()
    await btn('☆')
    await p.reload()
    await app('Browser')
    await btn('Session.md')
    await p.locator('article img[src]').waitFor()
    await snap('browser')
    await close()
    await app('App Studio')
    await p.getByLabel('Example').selectOption('Synth Studio')
    await btn('Build & verify')
    await p.getByText(/Verified ·/).waitFor()
    await snap('studio')
    await btn('Wire · YAML')
    await snap('wire')
    await close()
    await app('Synth Studio')
    await snap('permission')
    await btn('Allow and launch')
    await p.getByLabel('Pitch').first().fill('48')
    await btn('▶ Play')
    await wait('Playing')
    await p.waitForTimeout(250)
    await snap('audio')
    await app('System Inspector')
    await p.locator('.request').first().click()
    await snap('events')
    await btn('Audio')
    await snap('audio-live')
    await close()
    await btn('Stop')
    await close()
    await app('Terminal')
    await p.getByLabel('Command').fill('ls | mime image/')
    await btn('Run')
    await wait('1 records')
    await snap('terminal')
    await btn('Pictures')
    await p.locator('.console').filter({ hasText: 'bytes' }).waitFor()
    await close()
    await app('IR Studio')
    await btn('Profile')
    await p.locator('.ir output').filter({ hasText: 'Instrumented' }).waitFor()
    await btn('Mid CFG')
    await p.locator('.ir svg').first().waitFor()
    await snap('graph')
    await btn('Wasm')
    await btn('Values')
    await p.locator('.ir .rows button').nth(4).click()
    await snap('wasm')
    await close()
    await app('Settings')
    await btn('Export workspace')
    await wait('Exported workspace')
    await snap('settings')
    console.log('Gallery complete')
    console.log(b.version(), 'workers', p.workers().length)
  } finally {
    console.log((await p.locator('body').innerText()).slice(-420))
    await p.screenshot({ path: '/tmp/gallery.png' })
    await b.close()
  }
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
