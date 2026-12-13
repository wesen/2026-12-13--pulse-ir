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
    const terminal = await launch('Terminal')
    const inspector = await launch('System Inspector')
    await click(inspector, 'Debug')
    await click(
      inspector.locator('.bar').filter({ hasText: 'Picture Summary' }).last(),
      'Attach',
    )
    await inspector.getByText('Waiting for async statement').waitFor()
    const task = (name) => click(page.locator('footer'), name)
    await task('Terminal')
    await click(terminal, 'pictures')
    await task('System Inspector')
    const paused = async (line) => {
      await inspector
        .locator('.debug-state')
        .filter({ hasText: 'Paused at L' + line })
        .waitFor()
      console.log(
        'line',
        line,
        (await inspector.locator('.debug-panel').innerText()).slice(0, 153),
      )
    }
    await paused(9)
    await click(inspector, 'Step')
    await paused(10)
    await click(inspector, 'Step')
    await paused(11)
    await inspector
      .locator('.debug-panel')
      .filter({ hasText: 'listing' })
      .waitFor()
    await click(inspector, 'Step')
    await paused(12)
    await click(inspector, 'Step')
    await paused(13)
    await inspector
      .locator('.debug-panel')
      .filter({ hasText: 'bytes' })
      .waitFor()
    await inspector
      .locator('.trace-line')
      .filter({ hasText: 'return' })
      .waitFor()
    await snap('step')
    await click(inspector, 'Previous')
    await snap('locals')
    await click(inspector, 'Continue')
    await terminal.locator('output').filter({ hasText: 'request 1' }).waitFor()
    await inspector.getByText(/ms active.*ms suspended/).waitFor()
    await click(inspector, 'Break next')
    await inspector.getByText('Waiting for async statement').waitFor()
    await task('Terminal')
    await click(terminal, 'pictures')
    await task('System Inspector')
    await paused(9)
    await close(inspector)
    await terminal.locator('output').filter({ hasText: 'request 2' }).waitFor()
    console.log(
      'closing Inspector resumed caller',
      await terminal.locator('output').innerText(),
    )
  },
)
