const { chromium } = require(process.argv[2])
async function run() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      offline: true,
    })
    page.setDefaultTimeout(4500)
    page.on('pageerror', (e) => console.error(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text().slice(0, 220))
    })
    const click = (t) => page.getByText(t, { exact: true }).first().click()
    await page.goto(
      require('node:url').pathToFileURL('workbench/dist/patchos.html').href,
    )
    try {
      await page.addInitScript(() => {
        window.claude = {
          use: async (name) =>
            name === 'slop'
              ? { visitor: async () => ({ guest: false }) }
              : {
                  limits: async () => ({
                    available: true,
                    models: [
                      { provider: 'lunaroute', id: 'medium', tier: 'default' },
                    ],
                  }),
                  list: async () => [],
                  open: async (key, { tools }) => ({
                    close() {},
                    async send(prompt, { context }) {
                      if (
                        tools.length !== 1 ||
                        tools[0].name !== 'eval' ||
                        JSON.parse(context).language !== 'score'
                      )
                        throw Error('Expected score and only eval')
                      const text = await tools[0].execute({
                        code: `lab.draft.map(s=>JSON.stringify({...JSON.parse(s),bpm:120},null,2)).doc({summary:'Agent tempo'})
 const {plan}=await lab.compile()
 const {metrics}=await lab.profile()
 return {tempo:plan.bpm,blocks:metrics.blocks,requests:lab.os.events.length}`,
                      })
                      return { text }
                    },
                  }),
                },
        }
      })
      await page.goto(
        require('node:url').pathToFileURL(
          'workbench/dist/patchos-slop/patchos.html',
        ).href,
      )
      await click('Agent')
      await page.getByLabel('Message').fill('Change tempo')
      await click('Send')
      await click('Run this step')
      await page.getByText('Agent tempo', { exact: true }).waitFor()
      console.log(await page.locator('.message.assistant').innerText())
      await click('Compile preview')
      await page.getByText('Verified · score', { exact: true }).waitFor()
      await click('Apply to editor')
      await click('Verify')
      await click('Apply')
      await page
        .getByText(/120 BPM/)
        .first()
        .waitFor()
    } finally {
      console.log((await page.locator('body').innerText()).slice(0, 520))
      await page.screenshot({ path: '/tmp/os-11.png' })
    }
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
