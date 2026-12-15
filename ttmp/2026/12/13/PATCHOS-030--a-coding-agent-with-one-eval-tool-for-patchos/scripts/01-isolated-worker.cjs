// Run from the repository root with Node and a Playwright module path.
// Use a synthetic origin. No real Slop account or project data are served.
const { chromium } = require(process.argv[2])
const { readFileSync } = require('node:fs')
async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage()
    const html = readFileSync('workbench/workstation/dist/patchos.html','utf8')
    const policy = html.match(/Content-Security-Policy" content="([^"]+)/)[1]
      .replace("connect-src 'none'", "connect-src 'self'") + "; frame-src data:"
    await page.route('https://probe.test/**', r => r.fulfill({
      contentType: 'text/html',
      body: '<meta http-equiv="Content-Security-Policy" content="'+policy+'">'
    }))
    await page.goto('https://probe.test/')
    const observed = await page.evaluate(async () => {
      const code = `(async () => {
        let db, network
        try { indexedDB.open("probe"); db = "requested" } catch(e) { db = e.name }
        try { await fetch("https://probe.test/"); network = "response" }
        catch(e) { network = e.name }
        postMessage({origin:self.origin, runtime:typeof self.claude, db, network,
                     value:await Promise.resolve(40+2)})
      })()`
      const url = (type, text) => 'data:' + type + ',' + encodeURIComponent(text)
      const boot = `addEventListener('message', e => {
        const port = e.ports[0]
        const worker = new Worker(URL.createObjectURL(
          new Blob([e.data],{type:'text/javascript'})))
        worker.onmessage = event => {port.postMessage(event.data); worker.terminate()}
        worker.onerror = event => port.postMessage({error:event.message})
      }, {once:true})`
      const frame = document.createElement('iframe')
      frame.sandbox = 'allow-scripts'
      const channel = new MessageChannel()
      const result = new Promise(resolve => {
        channel.port1.onmessage = e => resolve(e.data)
        setTimeout(() => resolve('no reply'),5000)
      })
      frame.onload = () => frame.contentWindow.postMessage(code,'*',[channel.port2])
      frame.src = url('text/html',
        `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src data:; worker-src blob:; connect-src 'none'"><script src="`+
        url('text/javascript',boot)+'"></script>')
      document.body.append(frame)
      const answer = await result
      frame.remove()
      return answer
    })
    console.log(browser.version(),observed)
  } finally { await browser.close() }
}
main().catch(e=>{console.error(e);process.exitCode=1})
