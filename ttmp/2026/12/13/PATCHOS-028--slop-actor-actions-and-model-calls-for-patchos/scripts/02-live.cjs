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
      await frame.locator('body').evaluate(async (_, who) => {
        const actor = await window.claude.use('slop')
        if ((await actor.call('listProjects', {})).length)
          throw Error('New member saw another project')
        const name = 'Same'
        await actor.call('saveProject', {
          name,
          project: { code: who, files: {} },
        })
        const sample = await window.claude.use('sample')
        if (!(await sample.json('fixture:json')).ok) throw Error('JSON fixture')
      }, who)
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
      const code = await frame
        .locator('body')
        .evaluate(
          async () =>
            (
              await (
                await window.claude.use('slop')
              ).call('loadProject', { name: 'Same' })
            ).project.code,
        )
      assert.equal(code, who)
      await win.getByLabel('Score excerpt').fill('fixture:json')
      await button(win, 'Suggest tags').click()
      // Fake returns an object, proving that JSON parsing and the app's array check ran.
      await win.getByText(/Expected text tags/).waitFor()
      await win.getByLabel('Score excerpt').fill('fixture:stream')
      await button(win, 'Describe rhythm').click()
      await win.getByText('Generating…').waitFor()
      await win.getByTitle('Close', { exact: true }).click()
      await win.waitFor({ state: 'detached' })
    }
  },
)
