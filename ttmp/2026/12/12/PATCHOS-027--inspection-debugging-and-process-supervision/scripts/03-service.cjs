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
    const run = async (n) => {
      await click(terminal, 'pictures')
      await terminal
        .locator('output')
        .filter({ hasText: 'request ' + n + ' ·' })
        .waitFor()
      console.log(await terminal.locator('output').innerText())
    }
    await run(1)
    await close(terminal)
    await launch('Terminal')
    await run(2)
    const inspector = await launch('System Inspector')
    await click(inspector, 'Processes')
    const task = inspector.locator('tr').filter({ hasText: 'Picture Summary' })
    const owner = () => task.locator('td').first().innerText()
    const old = await owner()
    console.log('old', old)
    await snap('services')
    await click(task, 'Restart')
    await task.filter({ hasNotText: old }).waitFor()
    console.log('new', await owner())
    assert.notEqual(await owner(), old)
    await close(inspector)
    await click(terminal, 'pictures')
    await terminal
      .locator('output')
      .filter({ hasText: /Permission denied/ })
      .waitFor()
    console.log(await terminal.locator('output').innerText())
    await close(terminal)
    await launch('Terminal')
    await run(1)
    await terminal.getByTitle('View source and IR').click()
    await click(inspector, 'Activity')
    await inspector.getByTitle('Open request').first().click()
    await inspector.getByLabel('Filter requests').waitFor()
    await snap('request')
    await click(inspector, 'Processes')
    await click(task, 'Stop')
    await click(task, 'Start')
    await task.getByText('Restart').waitFor()
  },
)
