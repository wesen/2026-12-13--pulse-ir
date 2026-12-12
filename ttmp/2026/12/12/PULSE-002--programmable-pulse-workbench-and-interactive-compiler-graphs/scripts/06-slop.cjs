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
          if (name === 'slop')
            return { visitor: async () => ({ guest: false }) }
          if (name !== 'agent') throw Error(name)
          return {
            list: async () => [
              { key: 'pulse:fixture:quick:auto', title: 'Earlier patch' },
            ],
            limits: async () => ({
              available: true,
              allowed: true,
              models: [
                { provider: 'lunaroute', tier: 'default', id: 'medium' },
              ],
            }),
            open: async (key, { tools }) => ({
              close() {},
              history: async () => [
                { role: 'assistant', text: 'Earlier reply' },
              ],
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
    await page.getByText('Earlier patch').click()
    await page.getByText('Earlier reply').waitFor()
    await page.getByText('＋ New').click()
    await page.getByLabel('LunaRoute').selectOption('medium')
    await page.getByLabel('Message').fill('Use Gain')
    await page.getByText('Send', { exact: true }).click()
    await page.getByText('Compile preview', { exact: true }).click()
    console.log(
      await page
        .getByText(/Verified ·/)
        .first()
        .innerText(),
    )
    await page
      .locator('.conversation')
      .screenshot({ path: '/tmp/pulse-convo.png' })
    if (errors.length) throw Error(errors.join(', '))
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.log(e.message)
  process.exitCode = 1
})
