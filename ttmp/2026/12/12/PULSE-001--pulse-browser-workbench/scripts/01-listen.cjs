// Run from the repository root, passing the path to a Playwright installation.
const { chromium } = require(process.argv[2])
const { pathToFileURL } = require('node:url')
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage()
    page.on('pageerror', (e) => console.log(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 200))
    })
    console.log(browser.version())
    await page.addInitScript(() => {
      window.peaks = []
      const read = AnalyserNode.prototype.getFloatTimeDomainData
      AnalyserNode.prototype.getFloatTimeDomainData = function (data) {
        read.call(this, data)
        window.peaks.push(Math.max(...data))
      }
    })
    await page.goto(pathToFileURL('workbench/dist/pulse.html').href)
    const play = page.getByRole('button', { name: /Load & play/ })
    await page.waitForFunction(
      () =>
        document
          .querySelector('[role=status]')
          ?.textContent.includes('Compiled'),
      null,
      { timeout: 5000 },
    )
    console.log(await page.locator('[role=status]').innerText())
    await play.click({ timeout: 3000 })
    const audio = page.locator('.monitor .readout')
    await page.waitForFunction(
      () =>
        document.querySelector('.monitor .readout').textContent !== 'Loading',
      null,
      { timeout: 5000 },
    )
    console.log(await audio.innerText())
    await page.getByText('Wet · Pulse').click({ timeout: 3000 })
    console.log(await page.locator('.monitor .tools').innerText())
    // A one-second PCM WAV, generated locally to exercise the file picker.
    const wav = Buffer.alloc(44 + 44100 * 2)
    wav.write('RIFF')
    wav.writeUInt32LE(wav.length - 8, 4)
    wav.write('WAVEfmt ', 8)
    wav.writeUInt32LE(16, 16)
    wav.writeUInt16LE(1, 20)
    wav.writeUInt16LE(1, 22)
    wav.writeUInt32LE(44100, 24)
    wav.writeUInt32LE(88200, 28)
    wav.writeUInt16LE(2, 32)
    wav.writeUInt16LE(16, 34)
    wav.write('data', 36)
    wav.writeUInt32LE(wav.length - 44, 40)
    for (let i = 0; i < 44100; i++)
      wav.writeInt16LE(
        10000 * Math.sin((2 * Math.PI * 440 * i) / 44100),
        44 + 2 * i,
      )
    await page
      .locator('input[type=file]')
      .setInputFiles({ name: 'tone.wav', mimeType: 'audio/wav', buffer: wav })
    await page.getByText('Dry · bypassed').click({ timeout: 3000 })
    await page.evaluate(() => (window.peaks = []))
    await play.click()
    await page.waitForFunction(
      () =>
        document
          .querySelector('.monitor .readout')
          .textContent.includes('Playing'),
      null,
      { timeout: 5000 },
    )
    console.log(
      await audio.innerText(),
      await page.locator('.monitor strong').innerText(),
    )
    await page.waitForFunction(
      () => window.peaks.at(-1) > 0 && window.peaks.at(-2) > 0,
      null,
      { timeout: 3000 },
    )
    console.log(
      'WAV input and output peaks',
      await page.evaluate(() => window.peaks.slice(-2)),
    )
    await page.screenshot({ path: '/tmp/pulse-001.png' })
    await page.getByText('■ Stop').click()
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
