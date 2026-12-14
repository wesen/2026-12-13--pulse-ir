// Run from workbench with an installed Playwright module as argument.
const { build } = require(
  require.resolve('esbuild', { paths: [process.cwd()] }),
)
const { readFileSync, writeFileSync } = require('node:fs')
const assert = require('node:assert/strict')
const { chromium } = require(process.argv[2])
async function run() {
  const out = await build({
    stdin: {
      contents: readFileSync(__dirname + '/06-page.ts', 'utf8'),
      resolveDir: process.cwd(),
      loader: 'ts',
    },
    write: false,
    bundle: true,
    minify: true,
    platform: 'browser',
    conditions: ['ctk-source'],
    nodePaths: ['node_modules'],
  })
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({
      viewport: { width: 880, height: 620 },
    })
    page.on('pageerror', (err) => console.error(err))
    await page.setContent(`<style>
 body{background:#f5f5f2;color:#191919;font:15px system-ui;margin:36px}
 small,h3{font:14px monospace;color:#116555}h1{font-size:24px;margin:4px 0 6px}
 main{display:flex;gap:20px;margin:22px 0}article{flex:1;padding:18px;border:1px solid #c9ccc9;border-radius:6px;background:white}
 article small{font:13px monospace}strong{font-size:36px;display:block;margin:4px 0 12px}
 button{padding:8px 14px;background:white;margin-right:5px;border:1px solid #ddd;border-radius:4px}
 .primary{background:#181818;color:white}table{border-collapse:collapse;width:100%;font:14px monospace;background:white}
 th,td{padding:8px 14px;text-align:left;border-bottom:1px solid #d6d6d6}th{color:#225786}
 </style><h1>Counter · shared Wasm code, isolated state</h1><small></small>
 <main><article></article><article></article></main>
 <h3>Execution counts per export</h3><table><thead><tr><th>Function</th><th>A calls</th><th>B calls</th><th>A int32</th><th>B int32</th></tr></thead><tbody></tbody></table>`)
    await page.addScriptTag({ content: out.outputFiles[0].text })
    await page.waitForFunction(() => !!window.problem || !!window.readResult)
    const err = await page.evaluate(() => window.problem)
    if (err) throw Error(err)
    const clicks = [
      [0, 'Increment'],
      [0, 'Increment'],
      [1, 'Increment'],
      [1, 'Reset'],
    ]
    for (const [i, label] of clicks)
      await page
        .locator('article')
        .nth(i)
        .getByRole('button', { name: label })
        .click()
    const state = await page.locator('article strong').allTextContents()
    assert.deepEqual(state, ['2', '0'])
    const observations = await page.evaluate(() => window.readResult())
    assert.equal(observations.calls[0]['onClick#2'].calls, 2)
    assert.equal(observations.calls[1].onClick.calls, 1)
    assert(observations.calls[0].f0.integer > 0)
    const result = {
      browser: browser.version(),
      state,
      clicks,
      ...observations,
    }
    writeFileSync(
      __dirname + '/../sources/06-browser.json',
      JSON.stringify(result, null, 2) + '\n',
    )
    await page.screenshot({ path: __dirname + '/../sources/counter.png' })
    console.log(
      result.browser,
      state,
      result.value,
      result.budget,
      result.closed,
      result.events,
    )
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
