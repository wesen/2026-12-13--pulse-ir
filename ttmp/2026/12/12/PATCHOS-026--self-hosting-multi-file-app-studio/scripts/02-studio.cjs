require('../../PATCHOS-024--migrate-workstation-applications-to-ctk-js/scripts/workstation.cjs')(
  async ({ page, launch, click, win, inspect, close, assert }) => {
    const snap = async (name) => {
      await page.mouse.move(0, 0)
      await page.screenshot({
        path: require('node:path').join(
          __dirname,
          '../sources/screenshots/' + name + '.png',
        ),
      })
    }
    const s = await launch('App Studio')
    const example = s.getByLabel('Example')
    await example.selectOption('App Studio')
    await click(s, 'labels.js')
    const editor = s.locator('.cm-content:visible').first()
    await editor.filter({ hasText: 'caption' }).waitFor()
    await click(s, 'Live build')
    await s
      .locator('output')
      .filter({ hasText: /Verified/ })
      .waitFor()
    await editor.press('Control+End')
    await page.keyboard.insertText('\nexport const broken = (')
    await s
      .locator('output.diagnostic')
      .filter({ hasText: /labels.js/ })
      .waitFor()
    console.log(await s.locator('output').innerText())
    await editor.press('Control+a')
    await page.keyboard.insertText(
      require('node:fs')
        .readFileSync('workbench/workstation/apps/studio-labels.js', 'utf8')
        .replace('Project files', 'Workspace files'),
    )
    await s
      .locator('output')
      .filter({ hasText: /Verified/ })
      .waitFor()
    await snap('studio')
    await click(s, 'Preview')
    await click(page, 'Allow and launch')
    await s.getByText('Workspace files', { exact: true }).waitFor()
    await snap('preview')
    await close(s)
    await click(s, 'Install')
    await click(page, 'Allow and launch')
    await page.getByText('Bundled App Studio', { exact: true }).waitFor()
    console.log(
      'installed',
      await page.locator('.studio-tree small:first-child').allTextContents(),
    )
    const installed = s
    await installed.getByText('Workspace files', { exact: true }).waitFor()
    await example.selectOption('Synth Studio')
    await editor.filter({ hasText: 'Synth Studio' }).waitFor()
    await editor.press('Control+End')
    await page.keyboard.insertText('\n// offline rebuild')
    await click(s, 'Build & verify')
    await s
      .locator('output')
      .filter({ hasText: /Verified.*Synth Studio/ })
      .waitFor()
    const pending = page.waitForEvent('download')
    await click(s, 'Export')
    const downloaded = await pending
    const file = await downloaded.path()
    const bundle = JSON.parse(require('node:fs').readFileSync(file, 'utf8'))
    assert.equal(bundle.manifest.title, 'Synth Studio')
    assert.ok(bundle.source.includes('offline rebuild'))
    assert.ok(bundle.programs.some((p) => p.wire?.functions?.length))
    assert.ok(
      bundle.manifest.requires.some((r) => r.source === 'builtin:synth'),
    )
    const fresh = await page.context().browser().newPage()
    fresh.setDefaultTimeout(8000)
    await fresh.goto(process.argv[3])
    await click(fresh.locator('aside'), 'App Studio')
    const blank = fresh.locator('.studio')
    await blank.getByText('Project files', { exact: true }).waitFor()
    await fresh.context().setOffline(true)
    await blank.locator('input[type=file]').setInputFiles(file)
    await blank
      .locator('output')
      .filter({ hasText: /Verified.*Synth Studio/ })
      .waitFor()
    await click(blank, 'Source')
    await blank.locator('.cm-content:visible').first().press('Control+End')
    await blank
      .getByText(/offline rebuild/)
      .last()
      .waitFor()
    await fresh.close()
    console.log('reopened', bundle.manifest.id)
  },
)
