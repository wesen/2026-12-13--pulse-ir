// Use the Music Player migration fixture's generated A4 loop.
const fs = require('node:fs')
process.argv[3] = require('node:url').pathToFileURL(
  'workstation/dist/patchos.html',
).href
require('../../../12/PATCHOS-024--migrate-workstation-applications-to-ctk-js/scripts/workstation.cjs')(
  async ({ launch, click, wav, assert }) => {
    const player = await launch('Music Player')
    await player.getByLabel('Load audio').setInputFiles(wav())
    await player.getByText('Playing · A4.wav').waitFor()
    const inspector = await launch('System Inspector')
    await click(inspector, 'Performance')
    const row = inspector
      .locator('button.perf-row')
      .filter({ hasText: 'Music Player' })
    await row.click()
    await row.locator('span').nth(5).filter({ hasText: /[1-9]/ }).waitFor()
    const blocks = Number(await row.locator('span').nth(5).innerText())
    assert(blocks > 0)
    await inspector.getByTitle('Maximize', { exact: true }).click()
    const detail = await inspector.locator('.perf-detail').innerText()
    assert.match(detail, /Playing/i)
    await inspector.screenshot({ path: __dirname + '/../sources/audio.png' })
    console.log(detail)
    fs.writeFileSync(
      __dirname + '/../sources/05-audio.json',
      JSON.stringify({ blocks, detail }, null, 2) + '\n',
    )
  },
)
