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
      const shot = async (n) => {
        await page.waitForTimeout(250)
        if (n === 1 || n === 7)
          await page
            .waitForFunction((n) => {
              let ctx = document.querySelector('canvas').getContext('2d')
              return ctx
                .getImageData(0, 0, 640, n === 1 ? 60 : 120)
                .data.some((v) => v)
            }, n)
            .catch(() => {})
        await page.screenshot({
          path: '/tmp/patchos-' + String(n).padStart(3, '0') + '.png',
        })
      }
      const dialect = (value) => page.getByLabel('Dialect').selectOption(value)
      await page.getByRole('button', { name: 'Play', exact: true }).waitFor()
      await dialect('pulse')
      await shot(2)
      await dialect('ui')
      await click('Count')
      await shot(4)
      await dialect('score')
      await click('Play')
      await page
        .getByRole('status')
        .first()
        .filter({ hasText: 'Playing' })
        .waitFor()
      await page.getByLabel('Tone').fill('0.44')

      await page.waitForTimeout(600)
      await shot(1)
      await click('Perf')
      await click('Profile')
      await page.waitForTimeout(700)
      await shot(5)
      await click('Graph')
      await click('Trace')
      await shot(6)
      await click('Studio')

      await page.getByLabel('Dialect').selectOption('frame')
      await page.getByLabel('Example').selectOption({ label: 'Bars' })
      await click('Verify')
      await click('Apply')
      await page
        .getByText(/Applied ·/)
        .first()
        .waitFor()

      await shot(7)
      await dialect('aggregate')
      await click('Include feeds')
      await shot(8)
      await dialect('score')

      const state = page.locator('[role=status]').first()
      const download = page.waitForEvent('download')
      await click('Export')
      const path = await (await download).path()
      const data = JSON.parse(require('fs').readFileSync(path))
      console.log('export', Object.keys(data), data.tone)
      await click('Grants')
      await click('Revoke Synth')
      await page.getByLabel('Open project').setInputFiles(path)
      await shot(10)
      await click('Install silently')
      await state.filter({ hasText: 'Stopped · 5' }).waitFor()
      await click('Play')
      await state.filter({ hasText: 'Playing' }).waitFor()
      await page.getByLabel('Example').selectOption({ label: 'Glass' })
      await click('Verify')
      await click('Apply')
      await page.getByText(/Applied ·/).waitFor()
      await click('Destroy')
      await state.filter({ hasText: 'Destroyed · 0' }).waitFor()
      await click('Reset')
      await page.getByText('Play', { exact: true }).first().waitFor()
      console.log(
        'fresh playback, replacement, destroy and reset passed',
        page.workers().length,
      )
      await click('Grants')
      await click('Revoke Synth')
      await page.getByRole('button', { name: 'Play', exact: true }).click()
      await page
        .getByText(/Authority denied/)
        .first()
        .waitFor()
      await shot(3)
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
      await shot(11)
      await click('Apply to editor')
      await click('Verify')
      await click('Apply')
      await page
        .getByText(/120 BPM/)
        .first()
        .waitFor()
    } finally {
      console.log((await page.locator('body').innerText()).slice(0, 520))
      await page.screenshot({ path: '/tmp/os-1.png' })
    }
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
