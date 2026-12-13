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
    const inspector = await launch('System Inspector')
    await click(inspector, 'Capture bodies')
    await inspector.getByLabel('Filter requests').fill('compiler.compile')
    const ir = await launch('IR Studio')
    await click(ir, 'Compile & measure')
    await ir
      .getByText(/B Wasm/)
      .first()
      .waitFor()
    console.log(await ir.locator('output').innerText())
    await click(ir, 'Wasm')
    await snap('compiled')
    await close(ir)
    await click(inspector, 'Inspect Pulse ↗')
    await click(ir, 'Profile')
    await ir
      .getByText(/Instrumented block counts/)
      .first()
      .waitFor()
    console.log(await ir.locator('output').innerText())
    await snap('profile')
    await close(ir)
    await inspect(inspector, 'Inspect.jsx', 'Processes')
    await click(inspector, 'Processes')
    console.log(await inspector.locator('.process-table').innerText())
  },
)
