require('../../PATCHOS-024--migrate-workstation-applications-to-ctk-js/scripts/workstation.cjs')(
  async ({ page, launch, click, win, inspect, close, assert }) => {
    const snap = async (name) => {
      await page.mouse.move(0, 0)
      await page.screenshot({
        path: require('node:path').join(
          __dirname,
          '../sources/screenshots/' + name + '.png',
        ),
      })
    }
    const picture = await launch('Paint')
    await picture.getByText('Ink', { exact: true }).waitFor()
    await picture.locator('canvas').click()
    await click(picture, 'Save PNG')
    await picture.locator('output').filter({ hasText: 'Saved · r1' }).waitFor()
    await close(picture)
    const terminal = await launch('Terminal')
    const run = async (text) => {
      await terminal.getByLabel('Command').fill(text)
      await click(terminal, 'Run')
    }
    await run('ls Pictures | mime image/ | take 1')
    await terminal.getByText('1 record').waitFor()
    await click(terminal, 'Plan')
    await terminal.locator('.console').filter({ hasText: /list/ }).waitFor()
    await snap('terminal')
    await inspect(terminal, 'Terminal.jsx', 'Terminal')
    await run('open Pictures/Study.png')
    const viewer = win('Image Viewer')
    await viewer.locator('img').waitFor()
    await click(viewer, 'Edit in Paint')
    await picture.getByText('Ink', { exact: true }).waitFor()
    await picture.getByTitle('#de493c').click()
    await picture.locator('canvas').click()
    await click(picture, 'Save PNG')
    await picture.locator('output').filter({ hasText: 'Saved · r2' }).waitFor()
    await close(picture)
    await close(viewer)
    await close(terminal)
    const settings = await launch('Settings')
    await click(settings, 'Switch theme')
    await page.locator('[data-theme=dark]').waitFor()
    await inspect(settings, 'Settings.jsx', 'Settings')
    const exported = page.waitForEvent('download')
    await click(settings, 'Export workspace')
    const path = await (await exported).path()
    await settings.getByText('Exported workspace').waitFor()
    await snap('settings')
    const payload = {
      name: 'PatchOS.workspace',
      mimeType: 'application/octet-stream',
      buffer: await require('node:fs/promises').readFile(path),
    }
    const fresh = await page
      .context()
      .browser()
      .newPage({ viewport: { width: 1480, height: 944 } })
    fresh.setDefaultTimeout(8000)
    const faults = []
    fresh.on('pageerror', (e) => faults.push(e.message))
    await fresh.goto(process.argv[3])
    await click(fresh.locator('aside'), 'Settings')
    const input = fresh.getByLabel('Restore workspace')
    fresh.once('dialog', (d) => d.dismiss())
    await input.setInputFiles(payload)
    await fresh.getByText(/Restore cancelled/).waitFor()
    fresh.once('dialog', (d) => d.accept())
    const ready = fresh.waitForEvent('load')
    await input.setInputFiles(payload)
    await ready
    await fresh.locator('[data-theme=dark]').waitFor()
    await click(fresh.locator('aside'), 'Image Viewer')
    const img = fresh.locator('.board img')
    await img.waitFor()
    const pixel = await img.evaluate(async (image) => {
      await image.decode()
      const c = document.createElement('canvas')
      c.width = image.naturalWidth
      c.height = image.naturalHeight
      const g = c.getContext('2d')
      g.drawImage(image, 0, 0)
      return Array.from(g.getImageData(c.width / 2, c.height / 2, 1, 1).data)
    })
    assert.deepEqual(pixel, [222, 73, 60, 255])
    assert.deepEqual(faults, [])
    console.log(
      'Fresh workspace restored theme and image',
      pixel,
      payload.buffer.length,
      'archive bytes',
    )
    await fresh.close()
  },
)
