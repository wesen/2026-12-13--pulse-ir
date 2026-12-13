const { readFile } = require('node:fs/promises')
require('./workstation.cjs')(async ({ page, launch, win, click, assert }) => {
  const studio = await launch('App Studio')
  const previous = 128 * 1024
  const budget = 2 * 1024 * 1024
  const name = 'Package check'
  // The comments affect the source and wire sizes without changing execution.
  const code = (padding) => `const {app} = PatchSDK
publish(app("local.large").title("Package check")
  .window("main", {title:"Package check"})
  .react("main",{entry:"Large.jsx",files:{
    "Large.jsx":"/*" + ${padding} + "*/\\nexport default function Large(){return <p>Mounted the larger package</p>}"
  }}).build())`
  const build = async (source) => {
    const editor = studio.locator('.editor .cm-content')
    await editor.press('Control+a')
    await page.keyboard.insertText(source)
    await click(studio, 'Build & verify')
  }
  await build(code('"x".repeat(' + budget + ')'))
  await studio
    .locator('output')
    .filter({ hasText: 'Package too large' })
    .waitFor()
  await build(code(JSON.stringify('x'.repeat(previous))))
  await studio
    .locator('output')
    .filter({ hasText: 'Verified · Package check' })
    .waitFor()
  const exported = page.waitForEvent('download')
  await click(studio, 'Export')
  const bytes = await readFile(await (await exported).path())
  const pkg = JSON.parse(bytes)
  const wire = Buffer.byteLength(JSON.stringify(pkg.programs[0].wire))
  const source = Buffer.byteLength(pkg.source)
  assert(source > previous && wire > previous && bytes.length <= budget)
  await studio
    .locator('input[type=file]')
    .setInputFiles({
      name: 'app.json',
      mimeType: 'application/json',
      buffer: bytes,
    })
  await studio.getByRole('button', { name: 'Source', exact: true }).waitFor()
  await click(studio, 'Install')
  await click(page.getByRole('dialog'), 'Allow and launch')
  await win(name).getByText('Mounted the larger package').waitFor()
  console.log({ source, wire, package: bytes.length })
  console.log(
    'Accepted a larger source and executable, verified export/import and launch, rejected oversized package',
  )
})
