const { chromium } = require(process.argv[2])
const { mkdtempSync, writeFileSync } = require('node:fs')
const { pathToFileURL } = require('node:url')
const root = mkdtempSync('/tmp/patchos-014-')
const path = root + '/probe.html'
const html = '<title>Storage probe</title>'
writeFileSync(path, html)
const local = 'http://127.0.0.1:8119/probe.html'
async function check() {
  for (const write of [true, false]) {
    const browser = await chromium.launchPersistentContext(root + '/profile', { channel: 'chrome' })
    try {
      console.log(browser.browser().version(), write ? 'write' : 'restart')
      const page = await browser.newPage()
      await page.route(local, route => route.fulfill({contentType:'text/html',body:html}))
      for (const url of [pathToFileURL(path).href, local]) {
        await page.goto(url)
        console.log(url, await page.evaluate(write => new Promise((resolve, reject) => {
          const req = indexedDB.open('workspace', 1)
          req.onupgradeneeded = () => req.result.createObjectStore('files')
          req.onerror = () => reject(req.error)
          req.onsuccess = () => {
            const db = req.result
            const tx = db.transaction('files',write ? 'readwrite' : 'readonly')
            const files = tx.objectStore('files')
            if (write) files.put(new Blob([location.protocol]), 'note')
            const read = files.get('note')
            tx.onabort = () => reject(tx.error)
            tx.oncomplete = async () => {
              db.close()
              resolve(await read.result?.text() ?? 'missing')
            }
          }
        }), write).catch(e=>e.message))
      }
    } finally { await browser.close() }
  }
}
check().catch(e=>{console.error(e);process.exitCode=1})
