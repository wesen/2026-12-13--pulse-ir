// Run with Node from the repository root. Pass the Playwright module path.
const { chromium } = require(process.argv[2])
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1530, height: 980 } })
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  const button = (scope, name) =>
    scope.getByRole('button', { name, exact: true }).last()
  const launch = (name) => button(page.locator('aside').first(), name).click()
  const win = (title) =>
    page.locator('section.window[aria-label="' + title + '"]').last()
  const inspect = win('System Inspector')
  const pane = (name) => page.locator('[data-pane="' + name + '"]')
  const tab = (name) =>
    page
      .locator('.dtab .lbl')
      .getByText(name, { exact: true })
      .or(page.locator('.dtab .lbl').filter({ hasText: name }))
      .first()
      .click()
  const shot = (window, name) =>
    window.screenshot({
      path: __dirname + '/../sources/screenshots/' + name + '.png',
    })
  const select = (name) => page.getByLabel('Trace function').selectOption(name)
  const desktop = async () =>
    page.goto(pathToFileURL('workbench/workstation/dist/patchos.html').href)
  try {
    await page.addInitScript(() => {
      const agent = {
        limits: async () => ({ available: true }),
        list: async () => [],
        open: async (key, opts) => ({
          info: { title: 'Trace a draft', labels: {} },
          history: async () => [],
          on: () => () => {},
          close() {},
          async send(prompt, { signal }) {
            const code =
              "const s=await os.service('scheduler')\nconst p=s.program(\"policy\")\nconst b=await p.source('javascript','function select(queue,p){return p.flip ? queue.highestPriority() : queue.tasks[0].id}').use(d=>d.param('flip',x=>x.slider(0,1,1,1).doc(x=>({title:x.key})))).doc(x=>({title:x.language})).compile()\nif(!b.ok) return b.diagnostics()\nconst preview=await b.simulate(s.examples()[0].input)\nconst blocks=await b.graph()\nconst audio=(await os.service('synth')).program('score')\nconst score=os.services.score.program(\"Two notes\").doc(x=>({title:x.name})).ticksPerBeat(2).limits({maxTicks:2,maxNotes:2,maxWork:20}).generate(b=>[60,67].forEach((midi,tick)=>b.emitNote({tick,duration:1,midi,wave:\"sine\",velocity:0.6}))).build()\nconst song=await audio.source(\"score/1\",score).compile()\nconst notes=await song.simulate({bpm:120,tone:0.2})\nconst active=await preview.review().install()\nconst metrics=await active.profile()\nawait active.unload()\nreturn {policy:b.doc.title,slider:b.params[0].doc.title,order:preview.plan.order,blocks:blocks.length,notes:notes.plan.events.length,metric:metrics.dialect,tools:(await os.service('builder')).describe().granted}"
            const result = await opts.tools[0].execute(
              { code },
              { signal, callId: 'trace' },
            )
            return { text: String(result) }
          },
        }),
      }
      window.claude = {
        use: async (n) =>
          n === 'slop' ? { visitor: async () => ({ guest: false }) } : agent,
      }
    })
    await desktop()
    await launch('Coding Agent')
    const w = win('Coding Agent')
    await w
      .locator('textarea')
      .fill(
        'Inspect a policy and a score. Review, install and unload the policy.',
      )
    await button(w, 'Send ↑').click()
    await button(w, 'Allow once').click()
    await button(page, 'Install program').click()
    await w.locator('.ca-feed').filter({ hasText: 'ctk-js/1' }).waitFor()
    const result = await w.locator('.ca-feed').innerText()
    console.log(result.slice(-530))
    for (const word of [
      'javascript',
      'flip',
      'render',
      'mix',
      'export',
      '"notes":2',
      '"tools":[]',
      'ctk-js/1',
    ])
      assert(result.includes(word), word)
    await shot(w, 'agent')
    assert.deepEqual(errors, [])
  } catch (e) {
    console.error((await page.locator('body').innerText()).slice(-900))
    throw e
  } finally {
    await browser.close()
  }
}
main()
