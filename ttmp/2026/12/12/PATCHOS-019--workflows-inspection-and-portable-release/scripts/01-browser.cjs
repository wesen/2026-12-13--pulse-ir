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
    await p.screenshot({ path: '/tmp/home.png' })
    await app('Terminal')
    await btn('Run')
    await wait('1 records')
    await btn('Plan')
    await p.locator('.console').filter({ hasText: 'pipe/1' }).waitFor()
    await app('System Inspector')
    await p.locator('.request').first().click()
    await btn('Permissions')
    await app('IR Studio')
    await btn('Compile & measure')
    await p.locator('.ir .rows button').first().click()
    await btn('Wasm')
    await btn('Bytes')
    await p.locator('.ir pre').filter({ hasText: '00 61 73 6d' }).waitFor()
    console.log(await p.locator('.ir output').innerText())
    await btn('Profile')
    await p.locator('.ir output').filter({ hasText: 'Instrumented' }).waitFor()
    await btn('Mid CFG')
    await p.locator('.ir svg').first().waitFor()
    await p.screenshot({ path: '/tmp/ir.png' })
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
      page.getByLabel('Restore workspace').setInputFiles({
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
    console.log('new profile restored')
    console.log(b.version(), 'workers', p.workers().length)
  } finally {
    console.log((await p.locator('body').innerText()).slice(-420))
    await p.screenshot({ path: '/tmp/w19.png' })
    await b.close()
  }
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
