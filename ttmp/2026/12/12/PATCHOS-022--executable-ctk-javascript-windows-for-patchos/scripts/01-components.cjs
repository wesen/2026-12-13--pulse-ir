const { chromium } = require(process.argv[2])
;(async () => {
  const b = await chromium.launch({ channel: 'chrome' })
  const p = await b.newPage({
    offline: true,
    viewport: { width: 1440, height: 900 },
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') console.log('console', m.text().slice(0, 200))
  })
  const app = (t) =>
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
      await p.screenshot({ path: '/tmp/022-' + n + '.png' })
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
    const assert = require('node:assert/strict')
    const win = (t) =>
      p.locator('section.window[aria-label="' + t + '"]').last()
    await app('System Inspector')
    await btn('Capture bodies')
    await app('Counter')
    await btn('Increment')
    await btn('Increment')
    await win('Counter').getByText('2', { exact: true }).waitFor()
    await app('Counter')
    await win('Counter').getByText('0', { exact: true }).waitFor()
    await close()
    await win('Counter').getByText('2', { exact: true }).waitFor()
    console.log('Counter · independent hook state, two clicks, close')
    await focus('System Inspector')
    const row = (t) => p.locator('.request').filter({ hasText: t }).first()
    const listing = p.locator('.expression-listing')
    await row('desktop → ui.mount').click()
    await listing
      .getByText(/CreateClosure/)
      .first()
      .waitFor()
    await snap('mount')
    await btn('Live UI')
    await listing
      .getByText(/GetNamedProperty/)
      .first()
      .waitFor()
    await btn('ign IR')
    await p.getByLabel('Listing section').selectOption({ index: 2 })
    await p.locator('summary.ir-line').first().click()
    await p.locator('.ir-origin[open]').waitFor()
    await snap('ign')
    await btn('Calls')
    await p
      .locator('.monitor tr')
      .filter({ hasText: 'Counter' })
      .filter({ hasText: '3' })
      .waitFor()
    await btn('JSX')
    await p
      .locator('.monitor .cm-content')
      .filter({ hasText: 'Increment' })
      .waitFor()
    await btn('Bytecode')
    await p.getByLabel('Listing section').selectOption({ index: 2 })
    await p.locator('summary.ir-line').first().click()
    await listing.getByText(/JSX L/).first().waitFor()
    await snap('bytecode')
    await btn('YAML')
    await p
      .locator('.monitor .cm-content')
      .filter({ hasText: 'ctk-js/1' })
      .waitFor()
    console.log(
      'Inspector · captured bytecode, ign origin, calls, JSX and YAML',
    )
    await focus('Counter')
    await close()
    await app('Inventory')
    await btn('Allow and launch')
    const inventory = win('Inventory')
    await inventory.getByLabel('New item').fill('Bass')
    await btn('Add')
    await btn('Save')
    await wait('Saved')
    await inventory.getByText(/1 directory update/).waitFor()
    await inventory.getByLabel('Filter').fill('bass')
    await btn('Remove')
    await wait('No matching items')
    await btn('Load')
    await wait('Loaded')
    await inventory.getByText('Bass', { exact: false }).first().waitFor()
    await inventory.getByLabel('Filter').fill('')
    await btn('Save')
    await wait('Saved')
    await inventory.getByText(/2 directory updates/).waitFor()
    await snap('inventory')
    await close()
    console.log(
      'Inventory · create, filter, confirm removal, load, revisioned save, watch',
    )
    await btn('Requests')
    await row('local.inventory → files.write').click()
    await app('Synth Studio')
    await btn('Allow and launch')
    const studio = win('Synth Studio')
    await studio.getByLabel('Pitch').first().fill('48')
    await studio.getByLabel('Wave').selectOption('square')
    await studio.getByRole('button', { name: '4', exact: true }).click()
    await btn('▶ Play')
    await wait('Playing')
    await studio.getByLabel('Tone', { exact: false }).press('ArrowRight')
    await studio.getByText('0.23', { exact: true }).waitFor()
    await snap('studio')
    await btn('Stop')
    await wait('Stopped')
    await focus('System Inspector')
    const line = (t) =>
      listing.locator('.ir-line').filter({ hasText: t }).first().waitFor()
    await row('local.studio → synth.play').click()
    await line('score.emitNote')
    await line('midi: 48')
    await line('square')
    await snap('score')
    await row('synth → compiler.compile').click()
    await line('p.repeat')
    await btn('Live UI')
    await btn('Assets')
    await line('draw.line')
    await line('score.emitNote')
    await btn('Calls')
    await p.locator('.monitor tr').filter({ hasText: 'Step' }).first().waitFor()
    await snap('calls')
    await btn('Step')
    await listing.locator('.blockLabel').filter({ hasText: 'Step' }).waitFor()
    assert.equal(await listing.locator('.blockLabel').count(), 1)
    console.log(
      'Synth · pitch, gate, waveform, play, tone, stop, score, compiler, Frame and function counters',
    )
    await focus('Synth Studio')
    await close()
    await btn('● Stop capture')
    await app('Art Tools')
    await win('Art Tools')
      .getByText(/Cross brush/)
      .waitFor()
    await close()
    await app('App Studio')
    const builder = win('App Studio')
    const editor = builder.locator('.cm-content')
    await editor.filter({ hasText: 'Increment' }).waitFor()
    await snap('builder')
    await editor.click()
    await p.keyboard.press('Control+a')
    const source =
      'publish(PatchSDK.app("local.proof").title("Proof").window("main",{title:"Proof"}).react("main",`function Proof({os}) { const [value,set]=React.useState(7);return <button onClick={()=>os.call("absent","read").catch(()=>set(9))}>Value {value}</button> } publish(Proof)`).build())'
    await p.keyboard.insertText(source)
    await btn('Build & verify')
    await builder.getByText(/Verified · Proof/).waitFor()
    const download = p.waitForEvent('download')
    await btn('Export')
    const json = require('node:fs').readFileSync(await (await download).path())
    const saved = JSON.parse(json)
    assert.equal(saved.programs[0].dialect, 'ctk-js/1')
    const altered = structuredClone(saved)
    altered.programs[0].wire.jsx = altered.programs[0].wire.jsx.replace(
      'useState(7)',
      'useState(2)',
    )
    const upload = (buffer) =>
      builder
        .locator('input[type=file]')
        .setInputFiles({
          name: 'component.json',
          mimeType: 'application/json',
          buffer,
        })
    await upload(Buffer.from(JSON.stringify(altered)))
    await builder.getByText(/does not match JSX/).waitFor()
    await upload(json)
    await builder.getByText(/Verified · Proof/).waitFor()
    await btn('Install')
    await p.getByText(/Trusted JavaScript/).waitFor()
    await snap('trust')
    await btn('Cancel')
    assert.equal(await win('Proof').count(), 0)
    await btn('Install')
    await btn('Allow and launch')
    await btn('Value 7')
    await wait('Value 9')
    await win('Proof').getByTitle('View source and IR').click()
    await win('System Inspector')
      .locator('.cm-content')
      .filter({ hasText: 'function Proof' })
      .waitFor()
    await p.reload()
    await app('Proof')
    await btn('Allow and launch')
    await wait('Value 7')
    assert.deepEqual(errors, [])
    console.log(
      'Studio · edit, compile, export, reject mismatch, import, cancel, allow, deny absent grant, inspect JSX, restore',
    )
  } catch (e) {
    console.log((await p.locator('body').innerText()).slice(-500))
    throw e
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
