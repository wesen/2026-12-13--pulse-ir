const { chromium } = require(process.argv[2])
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.stack?.slice(0, 500))
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 200))
  })
  page.setDefaultTimeout(4000)
  try {
    // Exercise the bundled page with a fixture. No Slop credentials or model requests.
    await page.addInitScript(() => {
      window.claude = {
        use: async (name) => {
          if (name !== 'agent') throw Error(name)
          return {
            limits: async () => ({ available: true, allowed: true }),
            open: async (key, { tools }) => ({
              close() {},
              async send(prompt, { context, onText }) {
                if (!JSON.parse(context).source) throw Error('no draft')
                onText({ text: 'Reading example' })
                const source = tools
                  .find((t) => t.name === 'example')
                  .execute({ name: 'Gain' })
                return {
                  text: tools
                    .find((t) => t.name === 'propose')
                    .execute({ source }),
                }
              },
            }),
          }
        },
      }
    })
    await page.goto(
      require('node:url').pathToFileURL('workbench/dist/slop/pulse.html').href,
    )
    await page
      .locator('[role=status]')
      .filter({ hasText: 'Compiled' })
      .waitFor()
    await page.getByText('Agent', { exact: true }).first().click()
    await page.getByPlaceholder('Add a gain slider').fill('Use Gain')
    await page.getByText('Send', { exact: true }).click()
    await page.getByText('Compile preview', { exact: true }).click()
    console.log(
      await page
        .getByText(/Verified ·/)
        .first()
        .innerText(),
    )
    if (errors.length) throw Error(errors.join(', '))
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.log(e.message)
  process.exitCode = 1
})
