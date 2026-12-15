// Run against the isolated Slop --llm fake development mount only.
require('../../PATCHOS-028--slop-actor-actions-and-model-calls-for-patchos/scripts/live.cjs')(
  async ({ page, frame, login, launch, button, assert, url }) => {
    await login('chat' + Date.now() + '@patchos.test')
    const w = await launch('Coding Agent')
    const snap = (name) =>
      page.screenshot({
        path: __dirname + '/../sources/screenshots/' + name + '.png',
      })
    const send = async (prompt) => {
      await w.getByLabel('Message', { exact: true }).fill(prompt)
      await button(w, 'Send ↑').click()
    }
    const tool = async (code, allow = true) => {
      await send('/tool eval ' + JSON.stringify({ code }))
      await w.locator('.ca-approval').waitFor()
      assert.equal(await w.locator('.ca-approval pre').textContent(), code)
      if (code === edit) await snap('approval')
      await button(w, allow ? 'Allow once' : 'Decline').click()
      await button(w, 'Send ↑').waitFor()
    }
    await w.getByText('Online', { exact: true }).waitFor()
    await w.getByText('local.counter ↗').waitFor()
    await snap('start')
    const capture = await launch('System Inspector')
    await button(capture, 'Capture bodies').click()
    await button(capture, '● Stop capture').waitFor()
    await capture.getByTitle('Close', { exact: true }).click()
    await send('Counter · Increment by two')
    await button(w, 'Send ↑').waitFor()
    const edit = [
      "const p = await os.apps.open('local.counter')",
      "p.file('app.js').edit('n + 1', 'n + 2')",
      "  .doc({summary:'Increment by two'})",
      'const b = await p.build()',
      'return b.preview()',
    ].join('\n')
    await tool('return (await os.apps.open()).files()', false)
    await w
      .getByText(/Step declined/)
      .first()
      .waitFor({ state: 'attached' })
    await tool(edit)
    await snap('diff')
    const win = (title) =>
      frame.locator('section.window[aria-label="' + title + '"]').last()
    const close = async (win) => {
      await win.getByTitle('Close', { exact: true }).click()
      await win.waitFor({ state: 'detached' })
    }
    await w.getByText('Build verified').waitFor()
    assert.match(await w.locator('.ca-add').innerText(), /n \+ 2/)
    await button(w, 'Preview').click()
    await button(frame, 'Allow and launch').click()
    const counter = win('Counter')
    await button(counter, 'Increment').click()
    await counter.getByText('2', { exact: true }).waitFor()
    await snap('preview')
    await close(counter)
    await launch('Counter')
    await button(counter, 'Increment').click()
    await counter.getByText('1', { exact: true }).waitFor()
    await close(counter)
    console.log('Temporary copy adds 2, original adds 1')
    const req = w.locator('.ca-links button').first()
    const id = (await req.innerText()).match(/\d+/)[0]
    await req.click()
    const inspector = win('System Inspector')
    const row = await inspector.locator('.request.selected').innerText()
    console.log('Requested', id, 'selected', row)
    assert.ok(row.includes(id))
    await inspector
      .locator('.cm-content')
      .filter({ hasText: 'private' })
      .first()
      .waitFor()
    assert.doesNotMatch(await inspector.innerText(), /n \+ 2/)
    await snap('trace')
    await close(inspector)
    await button(w, 'Open Studio ↗').click()
    const studio = win('App Studio')
    await studio.waitFor()
    assert.match(await studio.locator('.cm-content').innerText(), /n \+ 2/)
    await studio.getByText('Draft from Coding Agent · Counter').waitFor()
    await snap('studio')
    await studio.getByTitle('Minimize', { exact: true }).click()
    const select = w.getByLabel('Selected project')
    await select.selectOption({ label: 'App Studio' })
    await tool(
      "const p = await os.apps.open(); p.file('labels.js').edit('const caption', 'const ='); return (await p.build()).diagnostic",
    )
    await w.locator('.ca-diff [role=alert]').waitFor()
    await snap('diagnostic')
    await tool(
      "const p=await os.apps.open(); p.file('labels.js').edit('const =', 'const caption').edit('Project files','Workspace files'); return await p.build()",
    )
    await w.getByText('Build verified').waitFor()
    assert.match(await w.locator('.ca-add').innerText(), /Workspace files/)
    await snap('modules')
    console.log(
      'Declined one step, Studio took a draft, named module edit built',
    )
    await select.selectOption({ label: 'Counter' })
    let requests = 0
    page.on('request', (request) => {
      if (request.url().endsWith('/patchos-isolation-probe')) requests++
    })
    await tool(
      "let storage,network; try{indexedDB.open('probe');storage='open'}catch(e){storage=e.name} try{await fetch('http://apps.localhost:18328/patchos-isolation-probe')}catch(e){network=e.name} return [self.origin,typeof self.claude,storage,network]",
    )
    const step = w.locator('.ca-step').last()
    console.log('Opaque worker', await step.locator('pre').last().textContent())
    assert.match(
      await step.locator('pre').last().textContent(),
      /SecurityError/,
    )
    assert.match(await step.locator('pre').last().textContent(), /TypeError/)
    assert.equal(requests, 0)
    page.on('response', (res) => {
      if (res.status() === 410)
        console.log(
          'Late response',
          res.request().method(),
          new URL(res.url()).pathname.replace(/[a-z0-9_-]{14,}/gi, '…'),
        )
    })
    await send('/tool eval ' + JSON.stringify({ code: 'while(true) {}' }))
    await button(w, 'Allow once').click()
    await w.getByText('Running eval…').waitFor()
    await button(w, '■ Stop').click()
    await w.getByText('Stopped', { exact: true }).waitFor()
    await w.locator('textarea:enabled').waitFor()
    assert.equal(await frame.locator('iframe').count(), 0)
    console.log('Stopped an active worker')
    await send('After stop')
    await button(w, 'Send ↑').waitFor()
    assert.match(
      await w.locator('.ca-assistant').last().innerText(),
      /After stop/,
    )
  },
)
