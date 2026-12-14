// From workbench run node ../<ticket>/scripts/01-probe.cjs <Playwright module>
const { chromium } = require(process.argv[2])
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const { createRequire } = require('node:module')
const local = createRequire(process.cwd() + '/package.json')
const { packBlob } = local('@go-go-golems/ctk-workbench/build')
async function probe() {
  const raw = fs.readFileSync(
    __dirname +
      '/../../PATCHOS-033--browser-wasm-compilation-for-ctk-javascript/sources/counter.wasm',
  )
  const unpacked = await local('@go-go-golems/ctk-workbench').unpack(
    packBlob(raw),
  )
  require('node:assert/strict').ok(raw.equals(unpacked))
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage()
    // Use the same file origin as the standalone app without booting the desktop.
    const url = pathToFileURL('workstation/dist/patchos.html').href
    await page.route(url, (r) =>
      r.fulfill({ contentType: 'text/html', body: '<title>Probe</title>' }),
    )
    await page.goto(url)
    const roundtrip = async (payload) =>
      page.evaluate(async (input) => {
        const db = await new Promise((resolve, reject) => {
          const r = indexedDB.open('test-only-ctk-cache', 1)
          r.onupgradeneeded = () => r.result.createObjectStore('images')
          r.onerror = () => reject(r.error)
          r.onsuccess = () => resolve(r.result)
        })
        const tx = db.transaction('images', input ? 'readwrite' : 'readonly')
        const store = tx.objectStore('images')
        const done = new Promise((resolve, reject) => {
          tx.oncomplete = resolve
          tx.onabort = () => reject(tx.error)
        })
        if (input) store.put({ bytes: new Uint8Array(input) }, 'sample')
        const r = store.get('sample')
        await done
        db.close()
        const { bytes } = r.result
        const hash = await crypto.subtle.digest('SHA-256', bytes)
        return {
          length: bytes.length,
          digest: Array.from(new Uint8Array(hash), (x) =>
            x.toString(16).padStart(2, '0'),
          ).join(''),
          exports: WebAssembly.Module.exports(await WebAssembly.compile(bytes))
            .length,
        }
      }, payload)
    const first = await roundtrip([...raw])
    await page.reload()
    const restored = await roundtrip(null)
    require('node:assert/strict').deepEqual(first, restored)
    const data = {
      chrome: browser.version(),
      packedCharacters: packBlob(raw).length,
      first,
      restored,
    }
    fs.writeFileSync(
      __dirname + '/../sources/01-probe.json',
      JSON.stringify(data, null, 2) + '\n',
    )
    console.log(data)
  } finally {
    await browser.close()
  }
}
probe()
