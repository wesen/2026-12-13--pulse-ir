// Two tabs with one Slop member, using Slop's fake model and durable history.
require('../../PATCHOS-028--slop-actor-actions-and-model-calls-for-patchos/scripts/live.cjs')(
  async ({ page, frame, login, launch, button, assert, url }) => {
    await login('tabs' + Date.now() + '@patchos.test')
    const w = await launch('Coding Agent')
    await w.getByText('Online', { exact: true }).waitFor()
    await w.locator('.ca-settings select').first().selectOption('chat')
    const send = async (text) => {
      await w.locator('textarea').fill(text)
      await button(w, 'Send ↑').click()
    }
    await send('Persistent thread')
    await w
      .locator('.ca-assistant')
      .filter({ hasText: 'Persistent thread' })
      .waitFor()
    const tab = await page.context().newPage()
    tab.setDefaultTimeout(12000)
    const f = tab.frameLocator('iframe#app')
    const watcher = f
      .locator('section.window[aria-label="Coding Agent"]')
      .last()
    async function resume() {
      await tab.goto(url)
      await button(f.locator('aside'), 'Coding Agent').click()
      await watcher
        .locator('.ca-threads button')
        .filter({ hasText: 'Persistent thread' })
        .click()
      await watcher
        .locator('.ca-assistant')
        .filter({ hasText: 'Persistent thread' })
        .waitFor()
    }
    await resume()
    await send('/sleep 2500 two tabs')
    await watcher.getByText('Busy elsewhere', { exact: true }).waitFor()
    assert.equal(await button(watcher, '■ Stop').count(), 0)
    await button(w, '■ Stop').click()
    await watcher.getByText('Online', { exact: true }).waitFor()
    await send('Remote completion')
    const answers = w.locator('.ca-assistant')
    await button(w, 'Send ↑').waitFor()
    await answers.nth(1).waitFor()
    const expected = await answers.last().textContent()
    const verify = async () => {
      await watcher
        .locator('.ca-user')
        .filter({ hasText: 'Remote completion' })
        .waitFor()
      await watcher.locator('.ca-assistant').nth(1).waitFor()
      assert.equal(
        await watcher.locator('.ca-assistant').last().textContent(),
        expected,
      )
    }
    await verify()
    await resume()
    await verify()
    await button(watcher, '＋ New').click()
    assert.equal(await watcher.locator('.ca-assistant').count(), 0)
    console.log(
      'Chat-only thread reopened, remote start, Stop, history refresh, reload, new thread',
    )
  },
)
