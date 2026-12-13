---
Title: Implementation diary
Ticket: PATCHOS-023
Status: active
Topics:
    - patchos
DocType: log
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Ship Text Lens as a module package and inspect service turns from compiled async applications."
LastUpdated: 2026-12-12T20:22:28.809789347-05:00
WhatFor: "Exercise the six CTK browser language features in a real workstation."
WhenToUse: "Rebuild the offline workstation or trace application execution."
---

# Implementation diary

## Step 1. Switch the consumer to CTK and remove the scratch patches

The CTK branch closed its six compiler tickets at 5a93168. PatchOS still referenced 3d99208. A local fetch made the new compiler available to the actual workstation without copying source files between repositories.

### Prompt Context

**User prompt (verbatim)**

> ok cool. can i test the updated patchOS, or is this pure ctk. Can you already start (in subagents or so) on the patchos work that benefits from ctk-js work?

**Assistant interpretation** — Integrate the compiler in the application, supply an immediately testable build and exercise source navigation with actual services.

**Inferred user intent** — See the effect of the language work in a real window and understand the requests it generates.

**Commit (code)** — `ca478c1`

### What I did

- Fetched the local compiler branch into the clean submodule and switched its detached checkout to 5a93168.
- Removed the build hooks from the offline page and the three check scripts. Enabled keepOrigins on the Pulse emitter.
- Split independent work across the session implementation, example app and inspector. I owned the dependency, package format, JSX worker, desktop notifications, integration checks and delivery.

### Why

The browser entry already uses portable function keys. The backend now supports instruction origin collection explicitly. Reinserting the old code would duplicate both mechanisms.

### What worked

`pnpm check` in workbench exercised the Pulse presets. The native Sucrase probe transformed a default JSX export into a React.createElement call and preserved the module export.

### What didn't work

From workbench the initial `node --input-type=module` probe calling toolkit() reported `error: patch failed: packages/backend/src/wasm/structure.ts:300`, `error: patch failed: packages/backend/src/wasm/emit.ts:14` and `error: patch failed: packages/backend/src/wasm/pipeline.ts:39`. Inspecting the actual files showed the upstream implementation was already present.

### What I learned

The upstream emitter populates contributors only when requested. The sampling profiler does not use that metadata and keeps its ordinary emission path.

### What was tricky to build

A valid local Git submodule commit can precede its publication. I used the dedicated compiler worktree as the fetch source and kept the configured public origin unchanged.

### What warrants a second pair of eyes

The submodule commit must be available in the CTK remote before publishing a cloneable PatchOS branch. This is a local development build.

### What should be done in the future

Publish the compiler branch for review before sharing the parent repository pin.

### Code review instructions

Review the removed loaders and the call in workbench/pulse/src/ctk.mjs. The compiler itself lives in its own repository.

### Technical details

The parent is on main locally. The compiler branch is ctk-js-async-001/async-await in the js-async-await worktree. The combined gate is r4813. No new compiler gate was started for the consumer.

## Step 2. Carry the compiled module package through the UI server

The application manifest still names the program to mount. A multi-file executable additionally carries its source map by filename and ordered linkage records. Each window links a new module session. Its React component receives the window's existing service API.

### Prompt Context

**User prompt (verbatim)** — See step 1.

**Assistant interpretation** — Preserve source locations and request ownership across awaits. Provide a real package that a developer can read and edit.

**Inferred user intent** — The compiler should make application code simpler without disabling the broker or inspector.

**Commit (code)** — `183a7bc`, `764b993`

### What I did

- Added a named source form to the SDK and transformed each file through Sucrase in the existing compiler worker. The ordinary JSX script form uses compileSource. The package form uses compileModules.
- Recorded module maps as ordered pairs for JSON transfer and kept per-file positions. Source selection during package verification uses the same input extractor as the workstation check.
- Attached runtime observation before application startup. Running activations retain their turns by ID. Suspended ones use weak keys. Closing aborts the signal, drops observer state and stops watches.
- Shipped Text Lens. It lists files through an async generator, displays a selected file with a dynamically loaded class and filters lines in React. Inventory now awaits confirmation, saves and reads.
- Wired activity revisions into the desktop. The inspector filters by action root and navigates from a function and byte offset to JSX, bytecode and ign.

### Why

A direct JSON serialization of a Map discards entries. A fresh turn on every request loses the original service budget. The two changes preserve identity at different times, during package transport and during execution.

### What worked

`pnpm typecheck`, `pnpm check:workstation` and `pnpm workstation` passed from workbench. The final build measured 2,143,899 bytes. Text Lens had 31 functions and 91,767 wire bytes. Inventory had 19 functions and 52,369 bytes. The session probe reported resolve -3, resolve -4, read -3 and read -4 for overlapping calls. A close before continuation rejected the next request with `Window closed`.

### What didn't work

At first `pnpm typecheck` reported `TS2307: Cannot find module '@noble/hashes/sha2.js' or its corresponding type declarations.` It reported the same issue for utils.js. The dependency was already installed under workbench. Added an explicit TypeScript path for the sibling compiler's imports. The earlier in-progress check also reported `TS2305: Module "../bytecode" has no exported member 'decodeModules'` before the codec landed.

### What I learned

Module initialization can first be visible to the observer at resume because the session linked earlier. The observer allocates a turn when no paused entry is present. The storage alias in the component resolves to the files endpoint in Requests.

### What was tricky to build

The editor expects lines, the worker emits character offsets, and the runtime reports instruction byte offsets. The translation key needs to include the function identifier and file. Counts alone cannot reveal a resumed activation, so a coalesced revision wakes the inspector.

### What warrants a second pair of eyes

The desktop still executes trusted React code. A directory grant controls broker operations. It does not sandbox that JavaScript. A pending host promise is not guaranteed to settle on abort.

### What should be done in the future

Add file tabs to the authoring editor and a direct navigation link from an activity call to the corresponding broker request.

### Code review instructions

Read workbench/workstation/jsx.ts, workbench/bytecode.ts and ReactSession.tsx, then open apps/text-lens.ts and apps/Live.tsx. Follow the same service call in Activity and Requests.

### Technical details

The activation history applies the kernel history and wire bounds. The code uses the same request counter object across a parent and its active descendants. A fresh opening has independent state.

## Step 3. Exercise real storage in Chrome and document the trace

The browser run used a fresh profile. It opened the shipped example with a real Documents grant, searched Welcome.md and traced refresh. A second part of the walkthrough saved an Inventory entry, removed it from the in-memory list and restored it by loading the saved file.

### Prompt Context

**User prompt (verbatim)** — See step 1 and the earlier request to commit and push a technical report after each ticket.

**Assistant interpretation** — Verify the new workstation path and deliver a preview with supporting evidence.

**Inferred user intent** — Inspect running code immediately without waiting for an upstream checkpoint.

**Commit (code)** — `764b993` with vault report `96f1158`.

### What I did

- Started the local server in tmux session patchos-023. Verified HTTP 200 on http://127.0.0.1:8231/patchos.html.
- Ran `node scripts/01-text-lens.cjs <playwright-module-path>` using the ticket script from the project, then passed the absolute file URL as its second argument for the standalone run.
- Wrote the go-go-parc report and copied all six images under Projects/2026/12/12/_assets. Checked links, fenced blocks, metadata and image bytes. Pushed the vault main branch and checked its remote commit and file tree.

### Why

The actual browser crosses the worker, IndexedDB and React boundaries. A session probe alone cannot establish that a grant can read a document from the desktop or that an inspector link selects the right editor line.

### What worked

The file run logged 26 events for root -5. The selected generator site was storage.js L5 at offset 91. Inventory emitted #38 files.resolve and #39 files.readText on root -9 for PID 30. Both had replies. The automation saw no console or page error.

### What didn't work

The first `curl -sSI http://127.0.0.1:8231/patchos.html` raced startup and returned `curl: (7) Failed to connect to 127.0.0.1 port 8231 after 0 ms: Couldn't connect to server`. Inspecting tmux showed the listener and a second request succeeded. `node -e 'console.log(require.resolve("playwright"))'` reported `Error: Cannot find module 'playwright'`. The existing ticket script convention takes the installed Playwright path as a command argument. I used the cached installation.

### What I learned

A single source line can have two suspensions. Line 5 awaits the delivered value at byte 82 and yields it at byte 91. Showing both coordinates lets a developer distinguish those events.

### What was tricky to build

Trace root in Requests groups actual messages. The matching root in Live UI groups application events. Their IDs line up even when a source alias differs from the service endpoint.

### What warrants a second pair of eyes

The server uses a new origin on port 8231. A prior workspace on a different origin has its own IndexedDB.

### What should be done in the future

Use the same browser walkthrough when adopting the public CTK revision.

### Code review instructions

Compare the [Text Lens result](../sources/screenshots/text-lens.png), [activity](../sources/screenshots/activity.png), [source](../sources/screenshots/source.png), [bytecode](../sources/screenshots/bytecode.png), [ign](../sources/screenshots/ign.png) and [Inventory requests](../sources/screenshots/inventory-load.png).

### Technical details

The verified vault commit is 96f115807a0ccd042f8e0f48d198c0e2c7cd376e. The local parent and compiler implementation commits were not pushed as part of the vault publication.
