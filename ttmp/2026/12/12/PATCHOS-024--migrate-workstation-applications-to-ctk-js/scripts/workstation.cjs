const { chromium } = require(process.argv[2])
const { join } = require('node:path')
const assert = require('node:assert/strict')
function wav() {
  // One second at the Web Audio sample rate. A4 makes complete cycles.
  const rate = 48000
  const pcm = Buffer.alloc(44 + rate * 2)
  pcm.write('RIFF')
  pcm.writeUInt32LE(pcm.length - 8, 4)
  pcm.write('WAVEfmt ', 8)
  pcm.writeUInt32LE(16, 16)
  pcm.writeUInt16LE(1, 20)
  pcm.writeUInt16LE(1, 22)
  pcm.writeUInt32LE(rate, 24)
  pcm.writeUInt32LE(rate * 2, 28)
  pcm.writeUInt16LE(2, 32)
  pcm.writeUInt16LE(16, 34)
  pcm.write('data', 36)
  pcm.writeUInt32LE(rate * 2, 40)
  for (let i = 0; i < rate; i++)
    pcm.writeInt16LE(
      Math.round(8192 * Math.sin((2 * Math.PI * 440 * i) / rate)),
      44 + 2 * i,
    )
  return { name: 'A4.wav', mimeType: 'audio/wav', buffer: pcm }
}
module.exports = async function run(check) {
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1480, height: 944 } })
  page.setDefaultTimeout(6500)
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      console.error(m.text().slice(0, 260))
      errors.push(m.text().slice(0, 160))
    }
  })
  const win = (name) =>
    page.locator('section.window[aria-label="' + name + '"]').last()
  const click = (root, name) =>
    root.getByRole('button', { name, exact: true }).last().click()
  const launch = async (name) => {
    await click(page.locator('aside'), name)
    const w = win(name)
    await w.waitFor()
    return w
  }
  const snap = async (name) => {
    await page.mouse.move(0, 0)
    await page.screenshot({
      path: join(__dirname, '../sources/screenshots/' + name + '.png'),
    })
  }
  const close = async (w) => w.getByTitle('Close', { exact: true }).click()
  const inspect = async (w, file, fn) => {
    await w.getByTitle('View source and IR').click()
    const inspector = win('System Inspector')
    await inspector
      .locator('.cm-content')
      .filter({ hasText: fn })
      .first()
      .waitFor()
    assert.equal(await inspector.getByLabel('Source file').inputValue(), file)
    await click(inspector, 'Bytecode')
    await inspector
      .locator('.blockLabel')
      .filter({ hasText: fn })
      .first()
      .waitFor()
    if (file === 'Files.jsx') await snap('files-bytecode')
    await click(inspector, 'Calls')
    await inspector.locator('tr').filter({ hasText: fn }).first().waitFor()
    console.log(
      file,
      (await inspector.locator('output').first().innerText()).slice(0, 140),
    )
    await close(inspector)
  }
  try {
    await page.goto(process.argv[3])
    await check({ page, win, click, launch, snap, close, inspect, wav, assert })
    assert.deepEqual(errors, [])
  } catch (e) {
    console.log((await page.locator('body').innerText()).slice(-650))
    throw e
  } finally {
    await browser.close()
  }
}
