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
    await btn('Capture bodies')
    await app('Counter')
    await btn('Increment')
    await app('Inventory')
    await btn('Allow and launch')
    await wait('Headphones')
    await app('Synth Studio')
    await btn('Allow and launch')
    await btn('▶ Play')
    await wait('Playing')
    await focus('System Inspector')
    await btn('Processes')
    await wait('3 model workers · 4 windows')
    console.log('before', p.workers().length)
    await p
      .getByText(/● Playing/)
      .first()
      .waitFor()
    await snap('processes')
    await btn('Terminate Synth Studio')
    await wait('2 model workers · 3 windows')
    console.log('after', p.workers().length)
    await btn('Live UI')
    await p
      .locator('.program-list button')
      .filter({ hasText: 'Counter' })
      .click()
    await btn('CTK')
    await p
      .locator('.monitor')
      .getByText(/reachable DAG/)
      .first()
      .waitFor()
    await snap('ctk')
    await focus('Counter')
    await btn('Increment')
    await p.locator('.package').filter({ hasText: '2' }).waitFor()
    await close()
    await focus('Inventory')
    await btn('Save')
    await wait('Saved')
    await wait('1 · directory updates')
    await snap('watch')
    await focus('System Inspector')
    await btn('Permissions')
    const files = p
      .locator('.monitor .bar')
      .filter({ hasText: 'local.inventory → files' })
    await files.getByText('Revoke', { exact: true }).click()
    await files.getByText('Revoked', { exact: true }).waitFor()
    await btn('Processes')
    await p
      .locator('.process-table tr')
      .filter({ hasText: 'Inventory' })
      .filter({ hasText: '0 streams' })
      .waitFor()
    await snap('revoked')
    await focus('Inventory')
    await btn('Save')
    await p
      .getByText(/Permission denied: storage/)
      .first()
      .waitFor()
    await close()
    await app('Terminal')
    await btn('Pictures')
    await wait('0 records')
    await close()
    await btn('Requests')
    const row = (t) => p.locator('.request').filter({ hasText: t }).first()
    await row('workflow.run').click()
    await btn('Trace root')
    await row('files.list').waitFor()
    await snap('workflow')
    await close()
    await app('Paint')
    await btn('Ink')
    const c = p.locator('canvas').last(),
      box = await c.boundingBox()
    await p.getByLabel('Picture name').fill('Phase.png')
    await p.getByLabel('Radius').press('Home')
    await p.mouse.move(box.x + 33, box.y + 33)
    await p.mouse.down()
    await p.keyboard.press('Escape')
    await p.mouse.up()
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

    await close()
    await app('Markdown')
    await p.getByLabel('Document name').fill('Session.md')
    await p.locator('.cm-content').click()
    await p.keyboard.insertText(
      '# Phase study\n\nA shared picture from Paint.\n\n',
    )
    await p.getByLabel('Insert image').selectOption('Phase.png')
    await p.locator('article img[src]').waitFor()
    await btn('Save')
    await p.getByText(/Saved · r1/).waitFor()
    await snap('note')
    await close()
    await app('Browser')
    const url = 'patch://workspace/Documents/Session.md'
    await p.getByLabel('Location').fill(url)
    await btn('Go')
    await p.locator('article img[src]').waitFor()

    await snap('browser')
    await close()
    await p.reload()
    await app('Terminal')
    await p.getByLabel('Command').fill('mkdir "Studio Desk"')
    await btn('Run')
    await wait('1 records')
    await app('App Studio')
    await p.getByLabel('Example').selectOption('Art Tools')
    const cm = p.locator('.cm-content').last()
    const code = await cm.innerText()
    await cm.click()
    await p.keyboard.press('Control+a')
    await p.keyboard.insertText(
      code
        .replaceAll('local.art', 'local.custom')
        .replaceAll('Art Tools', 'New Toolkit'),
    )
    await btn('Build & verify')
    await btn('Install')
    await wait('New Toolkit')
    await close()
    await close()
    await close()
    if (p.workers().length) throw Error('Leaked worker after closing windows')
    await app('Settings')
    const downloading = p.waitForEvent('download')
    await btn('Export workspace')
    const file = await (await downloading).path()
    const data = require('node:fs').readFileSync(file)
    const m = JSON.parse(data.subarray(4, 4 + data.readUInt32BE()).toString())
    console.log(m.format, m.packages.length, m.nodes.length)
    if (!m.packages.length) throw Error('Lost package')
    const page = await b.newPage({
      offline: true,
      viewport: { width: 1440, height: 900 },
    })
    page.setDefaultTimeout(5000)
    page.on('dialog', (d) => d.accept())
    page.on('pageerror', (e) => console.log('restore', e.message))
    await page.goto(p.url())
    await page.locator('aside button').filter({ hasText: 'Settings' }).click()
    const upload = (buf) =>
      page
        .getByLabel('Restore workspace')
        .setInputFiles({
          name: 'PatchOS.workspace',
          mimeType: 'application/octet-stream',
          buffer: buf,
        })
    const bad = Buffer.from(data)
    bad[bad.length - 1] ^= 1
    await upload(bad)
    await page.getByText(/hash mismatch/).waitFor()
    await Promise.all([page.waitForEvent('load'), upload(data)])
    await page
      .locator('aside button')
      .filter({ hasText: 'New Toolkit' })
      .waitFor()
    await page.locator('aside button').filter({ hasText: 'Terminal' }).click()
    await page.getByLabel('Command').fill('ls | name "Studio Desk"')
    await page.getByText('Run', { exact: true }).click()
    await page.getByText('1 records', { exact: true }).waitFor()
    await page
      .locator('aside button')
      .filter({ hasText: 'New Toolkit' })
      .click()
    await page
      .getByText(/Launch Paint for the Cross/)
      .first()
      .waitFor()
    await page.screenshot({ path: '/tmp/021-restore.png' })
    await page.close()
    console.log('new profile restored')
    console.log(b.version(), 'workers', p.workers().length)
  } finally {
    console.log((await p.locator('body').innerText()).slice(-420))
    await p.screenshot({ path: '/tmp/w21.png' })
    await b.close()
  }
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
