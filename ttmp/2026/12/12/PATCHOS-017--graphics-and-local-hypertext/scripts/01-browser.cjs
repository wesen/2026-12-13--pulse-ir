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
    await app('Paint')
    const c = p.locator('canvas').last(),
      box = await c.boundingBox()
    await p.waitForTimeout(150)
    for (const [i, n] of ['Ink', 'Mist', 'Cross'].entries()) {
      await btn(n)
      await p.mouse.move(box.x + 80, box.y + 90 + i * 90)
      await p.mouse.down()
      await p.mouse.move(box.x + 420, box.y + 170 + i * 90, { steps: 16 })
      await p.mouse.up()
      console.log(await p.locator('output').last().innerText())
    }
    await btn('undo')
    await btn('redo')
    await btn('Save PNG')
    await p.getByText(/Saved · r1/).waitFor()
    await p.screenshot({ path: '/tmp/paint.png' })
    await p.reload()
    await app('Image Viewer')
    await p.locator('.board img').waitFor()
    console.log(await p.locator('.board img').evaluate((i) => i.naturalWidth))
    await app('Browser')
    await p.getByLabel('Location').fill('patch://workspace/../secret')
    await btn('Go')
    await wait('Error: Outside grant')
    await btn('Home')
    await click('Welcome')
    await wait('Welcome to PatchOS')
    await app('Markdown')
    await p.getByLabel('Insert image').selectOption('Study.png')
    await p.locator('article img[src]').waitFor()
    console.log(b.version(), 'workers', p.workers().length)
  } finally {
    console.log((await p.locator('body').innerText()).slice(-420))
    await p.screenshot({ path: '/tmp/w17.png' })
    await b.close()
  }
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
