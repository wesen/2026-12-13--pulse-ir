---
Title: Design diary
Ticket: PATCHOS-036
Status: active
Topics:
    - patchos
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/ctk-js-wasm/artifact.ts
      Note: artifact implementation
    - Path: repo://workbench/workstation/catalog.ts
      Note: catalog implementation
    - Path: repo://workbench/workstation/image-store.ts
      Note: image-store implementation
    - Path: repo://workbench/workstation/wasm.ts
      Note: wasm implementation
ExternalSources: []
Summary: Establish what can be reused across launches
LastUpdated: 2026-12-13T21:40:28.212772594-05:00
WhatFor: ""
WhenToUse: ""
---

# Design diary

## Step 1: Establish what can be reused across launches

I followed Counter from the bundled source catalog to the hosted session. A release resource, a saved package and a freshly generated image need one common identity. I tested the smallest reusable unit on the browser's standalone file origin before specifying a loader.

### Prompt Context

**User prompt (verbatim):** "Ok, make a ticket for 1-3, one for 4 and one for 5. Create a design doc for each. For each: Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable."

**Assistant interpretation:** Group items 1–3 into a single design covering ahead-of-time builds, a persistent cache and executable artifacts for applications and services.

**Inferred user intent:** Reduce repeated startup work while keeping the source, verified wire and executable available for inspection.

**Commit (code):** Inspected PatchOS `178cff0` and compiler-toolkit `1a6f87b`. This step adds design material and ticket experiments only.

### What I did

- Read `main.tsx`, `runtime.ts`, `wasm.ts`, `build.mjs` and the CTK linker. Exercised the saved PATCHOS-033 Counter binary through CTK packing and Chrome IndexedDB.
- Wrote [Building and loading reusable PatchOS executables](../design-doc/01-building-and-loading-reusable-patchos-executables.md) and related the source files in docmgr.
- Uploaded the guide with `remarquee upload bundle`. The CLI confirmed delivery to the cloud folder below.

### Why

An object-keyed preparation cache ends at a reload. Content identity can survive that boundary, and each launch can still bind its own authority and state.

### What worked

Chrome 138.0.7204.168 recovered 2,447 bytes and nine exports before and after reload. Both digests matched. CTK packing produced 1,784 encoded characters and unpacking preserved the bytes.

### What didn't work

No failures observed in the saved round trip. The blank document deliberately excludes desktop boot and cannot establish a startup speedup.

### What I learned

Storage reuse avoids backend emission on a hit. The host still needs translated operation sites. Restored user packages still need their existing source validation.

### What was tricky to build

Choosing the storage unit required separating the bytes, the browser module and the linked instance. The instance closes over host state. Persist bytes, share a prepared module within one document and link once per session.

### What warrants a second pair of eyes

Review the binding between the verified wire, compiler configuration and derived cache. Check that imported archives cannot supply trusted compiled resources.

### What should be done in the future

Implement the release builder and shared preparation path. Compare a fresh load, a reload, an edit and a second window while recording the phases actually executed.

### Code review instructions

Start with `workbench/workstation/wasm.ts` and `workbench/ctk-js-wasm/session.ts`. Substitute the installed Playwright module path if the local path below differs. Run from the repository root. The scripts refresh the JSON under this ticket.

```sh
cd workbench
node ../ttmp/2026/12/13/PATCHOS-036--ahead-of-time-compilation-and-persistent-executable-modules/scripts/01-probe.cjs /home/manuel/.npm/_npx/420ff84f11983ee5/node_modules/playwright
```

### Technical details

SHA-256 was `d08ee25481b02d6e198d9af2194cb7dffb069e3922d5fccddeb30e42bd36574d`. The probe uses a fresh browser context and a dedicated database. It compiles the restored bytes to enumerate exports.

[Probe](../scripts/01-probe.cjs) · [Raw evidence](../sources/01-probe.json)

```text
OK: uploaded PATCHOS-036 Ahead of time compilation and persistent executable modules.pdf -> /ai/2026/12/13/PATCHOS-036
```

## Step 2: Build once and bind each launch to the checked program

I moved the repository builders into the standalone build. The same loader now handles embedded programs, stored installs and transient programs. A fresh Chrome profile ran both the shipped Counter and an edited installed Counter. After a reload the edited version opened without another hosted compiler worker.

### Prompt Context

**User prompt (verbatim):** "Ok, implement, commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill)"

**Assistant interpretation:** Implement the release catalog, durable cache and shared executable loader described in this ticket.

**Inferred user intent:** Keep startup cheap and preserve editable code and independent process state.

**Commit (code):** `52eec34` — PATCHOS-036 Ship compiled app images and reuse verified installed Wasm across reloads

### What I did

- Added `artifact.ts` for the digest and metadata contract, `catalog.ts` for the trusted build and `image-store.ts` for IndexedDB.
- Replaced the launcher's parallel authoring pass with catalog registration. Bound installed slots after existing package verification. Added Settings cache clearing and Live UI origin and link information.

### Why

The browser and release builder use the same emitter. The compiler identity uses the actual bundled workers and ABI. The local store repeats some of CTK's `idbKV` access because this path needs transaction completion, blocked-open handling, pruning and an explicit persistent clear. Its memory fallback is the existing prepared-module cache.

### What worked

The SHA-256 probe for 'a' began `ca978112`. The release had 21 packages and 20 images. Chrome observed zero launch workers for embedded and warm installed versions. Installed misses, stale keys, edits and denied image DB access each caused one worker. The first two-window runs yielded [1,0] and [2,0].

### What didn't work

`pnpm typecheck` first reported `../compiler-toolkit/apps/js/src/rtq/syntax.ts(225,21): error TS2345: Argument of type '{ pos: Pos; name: string; index: string | null; type: TypeExpr; }' is not assignable to parameter of type 'never'.` The catalog import pulled the strict compiler into the application configuration. Injecting the compiler from the esbuild entry as in check.mjs restored both passing configurations. The first browser launch reported `setsockopt: Operation not permitted (1)` in the sandbox. The same fixture passed in a disposable Chrome profile outside it.

### What I learned

The first integrated release measured 3,509,374 bytes versus 2,581,010 bytes before AOT. Installed launch took 256.2 ms on a miss and 99.4 ms after reload in one run including UI automation. Verification still spawned one JSX worker at boot. These are observations, not stable speed estimates.

### What was tricky to build

Trusted header references attach to host-owned wire objects. Package overrides never inherit desktop privileges or choose embedded bytes. Epoch and slot checks prevent an obsolete compilation from being saved after a clear or replacement in this document.

### What warrants a second pair of eyes

Review the same-origin storage assumption, archive separation, cache write races between tabs and independent host state. Digests detect accidental mismatches and are not signatures.

### What should be done in the future

Compare the full release after the branch optimization and inspect link times in Performance. The fixture seeds the same package store as an install. It does not automate the App Studio dialog or workspace archive import.

### Code review instructions

Start with `workbench/workstation/main.tsx`, `wasm.ts` and `ctk-js-wasm/artifact.ts`. In workbench run `node workstation/build.mjs` and `node ../ttmp/2026/12/13/PATCHOS-036--ahead-of-time-compilation-and-persistent-executable-modules/scripts/02-launch.cjs /path/to/playwright`.

### Technical details

[Launch script](../scripts/02-launch.cjs) · [Chrome observations](../sources/02-launch.json). The file URL query changes force new documents. The test verifies count updates, second-window independence and worker counts, then prevents access only to the derived database.

## Step 3: Measure larger applications on Slop f and in a disposable workspace

The earlier Counter run established state isolation but said little about startup costs for a multi-file app. I used the deployed launcher for the bundled measurements and the matching release catalog for the installed runs.

### Prompt Context

**User prompt (verbatim):** "what about the larger applications, counter is really small"

**Assistant interpretation:** Quantify launch latency and explain remaining costs on the larger desktop programs.

**Inferred user intent:** Decide how much of startup the current cache addresses and what to optimize next.

### Evidence and commits

Release code at `15a1a89`, Slop f version 6. A Node probe unpacked the catalog and confirmed 170 Inspector functions and 85 Coding Agent functions. In workbench execute each script with Node and an installed Playwright module path. The benchmark seeds only a temporary workspace. It sends no chat messages.

Median milliseconds from launch or permission confirmation to the first matching UI element. Each app came first once in five rotated launch orders. Slop f used built-ins in a fresh guest profile. The installed runs used the same packages in an isolated offline workspace. Compare columns within each pair. These intervals exclude desktop boot, installed package verification, permission deliberation and subsequent network or model activity.

| App | Functions | Slop f first | Slop f reopen | Installed miss | Installed hit |
|---|---:|---:|---:|---:|---:|
| Counter | 5 | 8.7 | 4.2 | 113.4 | 13.5 |
| Files | 41 | 48.1 | 32.2 | 320.9 | 64.5 |
| Service Lab | 52 | 107.5 | 75.3 | 708.9 | 100.4 |
| Coding Agent | 85 | 190.7 | 135.2 | 998 | 216.5 |
| System Inspector | 170 | 316.5 | 271.4 | 1316.3 | 383.4 |

Every installed miss started one worker. None of the other 75 launches started a worker. In a separate live snapshot, translation and runtime construction took 111.7 ms for each of Coding Agent and System Inspector. Neither emitted Wasm. Reusing native code still leaves per-session work.

- [Launch script](../scripts/04-application-launch.cjs) · [All 100 measurements](../sources/04-application-launch.json)
- [Live phase reader](../scripts/05-live-phases.cjs) · [Raw fields](../sources/05-live-phases.json) · [Screenshot](../sources/05-live-phases.png)

### Noteworthy decisions or failures

There were no failed launches. The end marker is DOM insertion. It does not establish when all application data arrived. A separate phase capture avoids running an extra Inspector inside the timed loop. Its timings come from a single session and cannot be subtracted from the medians.

### Remaining requirements and next action

The data supports investigating repeat translation while keeping new state and imports per instance. No additional runtime changes in this measurement.

## Step 4: Compare the same React workload with direct JavaScript in V8

I built a temporary workstation page with two execution paths for the five shipped programs from Step 3. One executes prebundled JavaScript. The other prepares the existing CTK release image and links a fresh hosted Wasm instance. Both run inside Chrome 138.0.7204.168, V8 13.8.258.29. The release and its service contracts remain unchanged.

### Prompt Context

**User prompt (verbatim):** "can you compare numbers to raw JS (v8?)"

**Assistant interpretation:** Run the same five applications in the same browser and distinguish launch time from repeated application work.

**Inferred user intent:** Estimate how much the current execution model costs compared with ordinary bundled React code.

**Commit (code):** Measured the workstation at `b5275b5`. The ticket contains the experiment and measurements.

### What I did

- Extracted the original JSX from the shipped catalog. A small esbuild transform confirmed that classic JSX produced `React.createElement` and external React imports. Bundled each module graph into a per-instance factory.
- Kept the real launcher, package transfer and validation, UI server, React renderer, host libraries, service grants and watches. The JavaScript arm uses the same OS interface without CTK profiles, bytecode execution, activation bookkeeping or metering. Services outside the measured window continue to run normally.
- Timed insertion of the same app-specific DOM markers used in Step 3. Five rotations per engine place each app first once. Alternated engine order between rounds. Reopened each program in the same document. Measured repeated synchronous React commits separately with `flushSync`.

### Why

Keeping the desktop constant isolates the practical cost of the hosted app path. A standalone React component without the launcher and broker would measure a different job. The test page includes both implementations so it does not compare download or desktop boot costs. A JavaScript-only product could also avoid carrying the large CTK package through the broker.

### What worked

All times below are medians in milliseconds. Launch uses five observations per cell. Each action result uses five timed batches with even iteration counts. Both arms reached the same visible states in the action checks.

| Application | First JS | First CTK | Reopen JS | Reopen CTK | UI action | JS per action | CTK per action |
|---|---:|---:|---:|---:|---|---:|---:|
| Counter | 3.3 | 21.3 | 4 | 9.8 | Increment | 0.042 | 0.104 |
| Files | 17.5 | 136.7 | 13.5 | 80.3 | Filter file list | 0.182 | 0.863 |
| Service Lab | 22.5 | 327.3 | 17.8 | 175.4 | Filter services | 1.881 | 6.475 |
| Coding Agent | 43.7 | 526.4 | 34.9 | 332.7 | Switch panels | 0.366 | 2.650 |
| System Inspector | 173.6 | 632.6 | 227.3 | 594.1 | Switch tabs | 0.619 | 2.200 |

### What didn't work

The first temporary page omitted the workstation frame policy. Chrome reported `Refused to frame '' because it violates the following Content Security Policy directive: "default-src 'none'". Note that 'frame-src' was not explicitly set, so 'default-src' is used as a fallback.` I discarded those timings, reused the release CSP substitution in `workbench/document.mjs` and made console errors fail the comparison.

### What I learned

Direct JavaScript still pays for copying and comparing the portable program and for the app's initial service work. Reopening a CTK window avoids emission and reuses native code but still decodes, translates, links and mounts a new session. Use the absolute differences within this run, not ratios to the separate Slop f run in Step 3.

### What was tricky to build

The fixture obtains the UI library bindings and OS API from the existing ReactSession source. It injects only at build time, using a Playwright route for the file URL. This keeps the alternative runtime out of the release and preserves a fresh module scope per window. The test depends on the specific source layout and should be reviewed after session refactors.

### What warrants a second pair of eyes

Inspect the two adapters and the DOM end markers. In particular the agent marker means its UI is present, not that a model answered. The interaction loop includes React reconciliation and DOM changes, excludes painting and network waits, and uses the paused Inspector to avoid unrelated periodic refreshes. Different batch sizes are calibrated to keep two timer ticks within one percent of batch duration. System load and JIT warm-up can still affect these small samples.

### What should be done in the future

Measure preparation and render costs separately before choosing a compiler optimization. Preserve per-instance state and source links if translation is moved out of the launch path.

### Code review instructions

From `workbench` run `pnpm workstation`, then `node ../ttmp/2026/12/13/PATCHOS-036--ahead-of-time-compilation-and-persistent-executable-modules/scripts/06-v8.cjs /path/to/playwright`. Use an installed Chrome channel. The fixture writes the JSON result only.

### Technical details

[Fixture](../scripts/06-v8.cjs) · [Raw launch times, action checks and batches](../sources/06-v8.json). Counter increments, Files and Service Lab alternate matching and empty results, Coding Agent switches Threads and Chat, and System Inspector switches Processes and Requests. No model requests are needed.
