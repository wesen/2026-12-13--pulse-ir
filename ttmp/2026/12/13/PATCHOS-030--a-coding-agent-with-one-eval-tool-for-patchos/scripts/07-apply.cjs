// Real desktop, compiled UI, installer and IndexedDB. Stub only Slop's model.
const { chromium } = require(process.argv[2])
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1480, height: 944 } })
  page.setDefaultTimeout(9000)
  page.on('pageerror', (e) => console.error(e.message))
  try {
    await page.addInitScript(() => {
      const agent = {
        limits: async () => ({ available: true }),
        list: async () => [],
        open: async (key, opts) => ({
          info: { title: opts.title, labels: {} },
          history: async () => [],
          on: () => () => {},
          close() {},
          async send(prompt, { signal }) {
            const n = prompt.includes('three') ? 3 : 2
            const code =
              "const p=await os.apps.open(); p.file('app.js').edit('n + " +
              (n - 1) +
              "', 'n + " +
              n +
              "');return (await p.build()).preview()"
            await opts.tools[0].execute(
              { code },
              { signal, callId: 'step-' + n },
            )
            return { text: 'Increment now adds ' + n + ' in the draft.' }
          },
        }),
      }
      window.claude = {
        use: async (name) =>
          name === 'slop' ? { visitor: async () => ({ guest: false }) } : agent,
      }
    })
    await page.goto(
      pathToFileURL('workbench/workstation/dist/patchos.html').href,
    )
    const b = (scope, name) =>
      scope.getByRole('button', { name, exact: true }).last()
    const win = (title) =>
      page.locator('section.window[aria-label="' + title + '"]').last()
    const app = win('Coding Agent')
    const counter = win('Counter')
    await b(page.locator('aside'), 'Coding Agent').click()
    const apply = b(app, 'Apply & Install')
    const ask = async (prompt) => {
      await app.locator('textarea').fill(prompt)
      await b(app, 'Send ↑').click()
      await b(app, 'Allow once').click()
      await b(app, 'Send ↑').waitFor()
      await app.getByText('Build verified').waitFor()
    }
    await ask('Make Increment add two.')
    await apply.click()
    await b(page, 'Cancel').click()
    await apply.waitFor()
    await ask('Now make it three.')
    assert.match(await app.locator('.ca-remove').innerText(), /n \+ 1/)
    assert.match(await app.locator('.ca-add').innerText(), /n \+ 3/)
    await app.screenshot({
      path: __dirname + '/../sources/screenshots/apply.png',
    })
    await apply.click()
    await b(page, 'Install and launch').click()
    await b(counter, 'Increment').click()
    await counter.getByText('3', { exact: true }).waitFor()
    await app.getByText(/New launches use/).waitFor()
    assert.equal(
      await app.getByLabel('Selected project').inputValue(),
      'Installed · local.counter',
    )
    assert.equal(await apply.count(), 0)
    await page.reload()
    await b(page.locator('aside'), 'Counter').click()
    await b(page, 'Allow and launch').click()
    await b(counter, 'Increment').click()
    await counter.getByText('3', { exact: true }).waitFor()
    console.log(
      'Cancel preserved draft. Cumulative 1 → 2 → 3 installed and relaunched after reload.',
    )
  } catch (e) {
    console.error((await page.locator('body').innerText()).slice(-1050))
    throw e
  } finally {
    await browser.close()
  }
}
main()
