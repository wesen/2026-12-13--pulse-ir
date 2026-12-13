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
    const paint = await launch('Paint')
    await paint.getByText('Ink', { exact: true }).waitFor()
    const c = paint.locator('canvas')
    const box = await c.boundingBox()
    const pixel = () =>
      c.evaluate((canvas) =>
        Array.from(
          canvas
            .getContext('2d')
            .getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data,
        ),
      )
    const drag = async (cancel) => {
      await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2)
      await page.mouse.down()
      await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2, {
        steps: 12,
      })
      if (cancel) await page.keyboard.press('Escape')
      await page.mouse.up()
    }
    const waitPixel = (alpha) =>
      page.waitForFunction((a) => {
        const canvas = document.querySelector('.board canvas')
        return (
          canvas
            .getContext('2d')
            .getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3] ===
          a
        )
      }, alpha)
    await drag(true)
    await drag(false)
    await waitPixel(255)
    console.log('after drag', await pixel())
    await click(paint, 'undo')
    await waitPixel(0)
    await click(paint, 'redo')
    await waitPixel(255)
    await click(paint, 'Save PNG')
    await paint.locator('output').filter({ hasText: 'Saved · r1' }).waitFor()
    await snap('paint')

    const viewer = await launch('Image Viewer')
    await viewer.locator('img').waitFor()
    await click(viewer, 'Edit in Paint')
    await page.locator('section.window[aria-label="Paint"]').nth(1).waitFor()
    await paint.getByText('Ink', { exact: true }).waitFor()
    await click(paint, 'Save PNG')
    await paint.locator('output').filter({ hasText: 'Saved · r2' }).waitFor()
    await close(paint)
    await close(viewer)
    await click(paint, 'Save PNG')
    await paint.locator('output').filter({ hasText: 'Conflict' }).waitFor()
    console.log(await paint.locator('output').innerText())
    await close(paint)
    const terminal = await launch('Terminal')
    await click(terminal, 'Pictures · pipe')
    await terminal.getByText('1 record', { exact: true }).waitFor()
    await click(terminal, 'pictures')
    await terminal.locator('output').filter({ hasText: '1 image ·' }).waitFor()
    console.log(await terminal.locator('output').innerText())
    await close(terminal)
    await click(page.locator('aside'), 'Synth Studio')
    await click(page, 'Allow and launch')
    const synth = win('Synth Studio')
    await click(synth, '▶ Play')
    await click(synth, 'Stop')
    await synth.getByText('Stopped', { exact: true }).waitFor()
    await click(synth, '▶ Play')
    await synth.getByText('Playing', { exact: true }).waitFor()
    await snap('playback')
    await click(synth, 'Stop')
    await synth.getByText('Stopped', { exact: true }).waitFor()
    console.log('Stopped → Playing → Stopped')
  },
)
