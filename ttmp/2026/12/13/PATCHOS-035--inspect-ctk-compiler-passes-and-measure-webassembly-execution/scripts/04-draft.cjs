// Run with Node from the repository root. Pass the Playwright module path.
const { chromium } = require(process.argv[2])
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1530, height: 980 } })
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  const button = (scope, name) =>
    scope.getByRole('button', { name, exact: true }).last()
  const launch = (name) => button(page.locator('aside').first(), name).click()
  const win = (title) =>
    page.locator('section.window[aria-label="' + title + '"]').last()
  const inspect = win('System Inspector')
  const pane = (name) => page.locator('[data-pane="' + name + '"]')
  const tab = (name) =>
    page
      .locator('.dtab .lbl')
      .getByText(name, { exact: true })
      .or(page.locator('.dtab .lbl').filter({ hasText: name }))
      .first()
      .click()
  const shot = (window, name) =>
    window.screenshot({
      path: __dirname + '/../sources/screenshots/' + name + '.png',
    })
  const select = (name) => page.getByLabel('Trace function').selectOption(name)
  const desktop = async () =>
    page.goto(pathToFileURL('workbench/workstation/dist/patchos.html').href)
  try {
    await page.addInitScript(() => {
      const agent = {
        limits: async () => ({ available: true }),
        list: async () => [],
        open: async (key, opts) => ({
          info: { title: 'Trace a draft', labels: {} },
          history: async () => [],
          on: () => () => {},
          close() {},
          async send(prompt, { signal }) {
            const code =
              "const p=await os.apps.open();p.file('app.js').edit('n + 1','n + 3'); const b=await p.build(); if(!b.ok) return b.diagnostic; const t=await p.trace('f0');return {pass:t.pass,changes:t.changes,add:t.lines.find(l=>l.text.includes(' = add '))}"
            const result = await opts.tools[0].execute(
              { code },
              { signal, callId: 'trace' },
            )
            return { text: JSON.stringify(result) }
          },
        }),
      }
      window.claude = {
        use: async (n) =>
          n === 'slop' ? { visitor: async () => ({ guest: false }) } : agent,
      }
    })
    await desktop()
    await launch('Coding Agent')
    const w = win('Coding Agent')
    await w
      .locator('textarea')
      .fill('Show the change in the updater when incrementing by three.')
    await button(w, 'Send ↑').click()
    await button(w, 'Allow once').click()
    await w.getByText('Build verified').waitFor()
    const result = await w.locator('.ca-feed').innerText()
    console.log(result.slice(-520))
    assert.match(result, /smi 3/)
    assert.match(result, /smi 1/)
    await button(w, 'Explore ↗').click()
    await select('f0')
    await button(w, 'Compiler').click()
    await pane('Wasm')
      .getByText(/Draft compilation/)
      .waitFor()
    await pane('Wasm')
      .locator('.cx-row')
      .filter({ hasText: 'i32.const 3' })
      .first()
      .waitFor()
    await shot(w, 'compiled-draft')
    console.log('Draft', await pane('Wasm').locator('.cx-module').innerText())
    await tab('Changes')
    await pane('Changes')
      .getByRole('button', { name: /vs build/ })
      .click()
    await pane('Changes')
      .locator('.cx-added')
      .filter({ hasText: 'smi 3' })
      .waitFor()
    await pane('Changes')
      .locator('.cx-removed')
      .filter({ hasText: 'smi 1' })
      .waitFor()
    await shot(w, 'draft')
    await button(w, '← Back').click()
    await button(w, 'Apply & Install').waitFor()
    assert.deepEqual(errors, [])
  } catch (e) {
    console.error((await page.locator('body').innerText()).slice(-690))
    throw e
  } finally {
    await browser.close()
  }
}
main()
