require('./workstation.cjs')(
  async ({ page, click, launch, snap, close, inspect, wav, assert }) => {
    const music = await launch('Music Player')
    await music.getByLabel('Load audio').setInputFiles(wav())
    await music.getByText('Playing · A4.wav').waitFor()
    await music.getByLabel('Tone').press('ArrowRight')
    await page.waitForFunction(() => {
      const c = document.querySelector('canvas.scope')
      const g = c.getContext('2d')
      return g
        .getImageData(0, c.height / 2 + 1, c.width, c.height / 2 - 1)
        .data.some((x, i) => i % 4 === 1 && x > 160)
    })
    await snap('music')
    await click(music, 'Stop')
    await music.getByText('Stopped').waitFor()
    await inspect(music, 'Music.jsx', 'Music')
    await close(music)
    const browser = await launch('Browser')
    await browser.getByRole('link', { name: 'Welcome' }).click()
    await browser.getByText('Welcome to PatchOS', { exact: true }).waitFor()
    await click(browser, 'Bookmark')
    await click(browser, '←')
    await browser.getByText('PatchOS field guide', { exact: true }).waitFor()
    await click(browser, '→')
    await browser.getByText('Welcome to PatchOS', { exact: true }).waitFor()
    await snap('browser')
    await inspect(browser, 'Browser.jsx', 'Browser')
    await close(browser)
    const next = await launch('Browser')
    await click(next, 'Welcome.md')
    await next.getByText('Welcome to PatchOS', { exact: true }).waitFor()
    assert.equal(
      await next.getByLabel('Location').inputValue(),
      'patch://workspace/Documents/Welcome.md',
    )
    await click(next, 'Home')
    await next.getByRole('link', { name: 'Applications' }).click()
    await next.locator('pre').filter({ hasText: 'Music Player' }).waitFor()
    await click(next, 'Home')
    await next.getByRole('link', { name: 'Programs' }).click()
    await next.locator('pre').filter({ hasText: 'ctk-js/1' }).waitFor()
    console.log(
      'Real WAV, scope, tone, stop, history, bookmarks, registry pages and inspection passed',
    )
  },
)
