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
    const assert=require('node:assert/strict')
    const win = t => p.locator('section.window[aria-label="'+t+'"]').last()
    await app('System Inspector')
    await btn('Capture bodies')
    await app('Counter')
    await btn('Increment')
    await btn('Increment')
    await win('Counter').getByText('2',{exact:true}).waitFor()
    await app('Counter')
    await win('Counter').getByText('0',{exact:true}).waitFor()
    await close()
    await win('Counter').getByText('2',{exact:true}).waitFor()
    console.log('Counter · independent hook state, two clicks, close')
    await focus('System Inspector')
    const row=t=>p.locator('.request').filter({hasText:t}).first()
    const listing = p.locator('.expression-listing')
    await row('desktop → ui.mount').click()
    await listing.getByText(/CreateClosure/).first().waitFor()
    await snap('mount')
    await btn('Live UI')
    await listing.getByText(/GetNamedProperty/).first().waitFor()
    await btn('ign IR')
    await p.getByLabel('Listing section').selectOption({index:2})
    await p.locator('summary.ir-line').first().click()
    await p.locator('.ir-origin[open]').waitFor()
    await snap('ign')
    await btn('Calls')
    await p.locator('.monitor tr').filter({hasText:'Counter'}).filter({hasText:'3'}).waitFor()
    await btn('JSX')
    await p.locator('.monitor .cm-content').filter({hasText:'Increment'}).waitFor()
    await btn('Bytecode')
    await btn('YAML')
    await p.locator('.monitor .cm-content').filter({hasText:'ctk-js/1'}).waitFor()
    console.log('Inspector · captured bytecode, ign origin, calls, JSX and YAML')
    await focus('Counter')
    await close()
  } catch(e){
    console.log((await p.locator('body').innerText()).slice(-500))
    throw e
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
