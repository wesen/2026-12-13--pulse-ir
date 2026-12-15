---
Title: Reproduce the browser Wasm work
Ticket: PATCHOS-033
DocType: reference
Status: complete
Topics: [patchos, pulse]
Summary: Run the compiler baseline and browser fixtures.
---

# Reproduce the browser Wasm work

From the PatchOS repository root, initialize the pinned submodule and install workbench dependencies as described in the root README. Run the following in `workbench/`. The scripts read that directory as the resolution root. Redirect observations to a new path when comparing a different revision.

```sh
T=../ttmp/2026/12/13/PATCHOS-033--browser-wasm-compilation-for-ctk-javascript
node --input-type=module < "$T/scripts/01-census.mjs"
node --conditions=ctk-source --input-type=module - ../compiler-toolkit < "$T/scripts/02-counter.mjs"
node --input-type=module < "$T/scripts/03-host.mjs"
node --input-type=module < "$T/scripts/04-integers.mjs"
```

The second script needs an installed CTK npm workspace, including ctk-run, for its Node engine. Replace `../compiler-toolkit` with another installed CTK checkout if its JS, Mid, toolkit and Wasm backend sources match. At capture time that checkout was `d80413c`. A scoped git diff against `1a6f87b` confirmed equality. The remaining probes resolve the pinned sources using workbench's esbuild configuration.

Baseline observations are under `../sources/` with matching names. The census columns give application name, number of ign functions, generic eligibility, int32 eligibility and up to five names in the union. Count each function once per compiled package. No estimate of dynamic coverage or speed follows from this count. The Counter fixture supplies a state cell and element records to exercise a callback with the application's own JSX. Use the browser check for React semantics.

## Compiled artifacts and browser check

While in `workbench/` with T set as above, run the following. Pass a Playwright installation with its Chrome channel available. The Chrome fixture uses real React, compiled application functions and two instances of the same code. The test page is held in memory and needs no web server.

```sh
node --input-type=module - "$T/sources" < "$T/scripts/05-compile.mjs" > "$T/sources/05-compile.json"
node "$T/scripts/06-browser.cjs" /absolute/path/to/node_modules/playwright
```

The first command writes the exact binary `sources/counter.wasm`. It can be decoded separately, but running it requires the import bindings built from the corresponding CTK program. The second command writes `sources/06-browser.json` and `sources/counter.png`. At the recorded revision the Playwright module was /home/manuel/.npm/_npx/420ff84f11983ee5/node_modules/playwright. The JS bundle built by esbuild includes the React library. The two application roots use separate runtimes.

Static sizes and behavioral traces in this ticket are the starting measurements. They describe compilation coverage and application behavior. The browser comparison in the inspection milestone will measure latency using the actual desktop host.
