// Start with an empty development store, or rerun with fresh synthetic users.
require('./live.cjs')(
  async ({ page, frame, login, launch, button, assert, url }) => {
    const run = Date.now()
    await page.goto(url)
    const guest = await launch('Score Notes')
    await button(guest, 'Sign in').waitFor()
    assert(await button(guest, 'Save copy').isDisabled())
    for (const who of ['first', 'second']) {
      await page.context().clearCookies()
      await login(who + run + '@patchos.test')
      const win = await launch('Score Notes')
      await win.getByText(/Ready · Synth Studio/).waitFor()
      assert.equal(await button(win, 'Morning · r1').count(), 0)
      await button(win, 'Save copy').click()
      await button(win, 'Morning · r1').click()
      await win.getByText('Loaded Morning · revision 1').waitFor()
      await button(win, 'Describe rhythm').click()
      await win
        .locator('pre')
        .filter({ hasText: 'slop is connected.' })
        .waitFor()
      console.log(who, await win.locator('output').innerText())
      if (who === 'first') {
        await page.screenshot({
          path: __dirname + '/../sources/screenshots/score-notes.png',
        })
        await button(win, 'Replace copy').click()
        await button(win, 'Morning · r2').waitFor()
      }
    }
  },
)
