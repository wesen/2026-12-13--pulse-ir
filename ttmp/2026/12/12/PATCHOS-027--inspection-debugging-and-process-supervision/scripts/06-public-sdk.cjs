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
    const source =
      "const {app}=PatchSDK\npublish(app('local.probe').title('Signal Probe').debug()\n .window('main',{title:'Signal Probe',width:420,height:225})\n .require('echo',{iface:'echo/1',source:'builtin:echo',rights:['local']})\n .react('main',`\nfunction Probe({os}){\n const [message,set]=React.useState(\"Idle\")\n async function send(){\n   const reply=await os.call(\"echo\",\"local\",{value:42})\n   throw Error(\"After await \"+reply.value)\n }\n return <div className=\"bar\"><button onClick={()=>send().catch(e=>set(e.message))}>Send</button><output>{message}</output></div>\n}\npublish(Probe)\n`).build())"
    const studio = await launch('App Studio')
    const editor = studio.locator('.cm-content:visible').first()
    await editor.press('Control+a')
    await page.keyboard.insertText(source)
    await click(studio, 'Build & verify')
    await studio.locator('output').filter({ hasText: 'Verified' }).waitFor()
    await click(studio, 'Install')
    await click(page, 'Allow and launch')
    const signal = win('Signal Probe')
    await signal.waitFor()
    const inspector = await launch('System Inspector')
    await click(inspector, 'Debug')
    await click(
      inspector.locator('.bar').filter({ hasText: 'Signal Probe' }).last(),
      'Attach',
    )
    await inspector.getByText('Waiting for async statement').waitFor()
    await click(page.locator('footer'), 'Signal Probe')
    await click(signal, 'Send')
    await click(page.locator('footer'), 'System Inspector')
    await inspector.getByText(/Paused at L/).waitFor()
    await click(inspector, 'Step')
    await inspector.locator('.debug-panel').filter({ hasText: '42' }).waitFor()
    await snap('probe')
    await click(inspector, 'Continue')
    await signal.getByText('After await 42').waitFor()
    await inspector.locator('.debug-log').filter({ hasText: 'throw' }).waitFor()
    console.log(
      'Installed Signal Probe from public SDK. Caught rejection after resume.',
      await signal.locator('output').innerText(),
    )
    await snap('throw')
  },
)
