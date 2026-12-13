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

## Step 4. Follow a callback through its lexical binding, closure and updater

Counter displayed two functions named onClick in the constant pool. The Increment handler also displayed a bare at sign for the anonymous arrow it passes to React. I traced the compiled program and found that the address already identifies the correct function. The listing now resolves that address and the live inspector can follow the same function across bytecode, ign and JSX.

### Prompt Context

**User prompt (verbatim)**

```text
ok, improve the views for IRs
```

**Assistant interpretation** — Make the relationship between the button, its captured setter and the increment expression visible directly in the inspector. Reuse it for program listings in App Studio and requests.

**Inferred user intent** — Follow how a specific user action executes without manually matching constants or losing the function when switching representations.

**Commit (code)** — `b977c62` pins [CTK PR 87](https://github.com/go-go-golems/compiler-toolkit/pull/87) at `67d4027` after review. `605aa14` implements the inspector changes.

### What I did

- Probed the actual Counter example through the existing esbuild and CTK browser entry. The two event handlers had addresses `src@336` and `src@437`. The nested arrow had address `src@452` with zero instruction positions.
- In `workbench/bytecode.ts`, resolved function constants through the address table. Saved the declaration line during encoding, when the transformed source is still available. Printed compact literals in a folded pool.
- Used the guard on the loaded accumulator for bytecode binding labels. In `ReactSession.tsx`, used the ign value's own uses for the same evidence and kept the actual SSA identifiers and arguments.
- In the shared viewer, scoped function navigation by envelope path and dialect. Added a link back to the instruction that creates the closure. Package inspection can preview JSX without mounting the app.
- In Live UI, linked only offsets with real translations. The selected function's source preview and invocation count survive switching between bytecode and ign.

### Why

A closure can have an anonymous body or share an inferred name with another closure. The function address and CTK's unique ID remove both ambiguities. A lexical slot can belong to different bindings in different scopes, so the viewer uses only names substantiated by a guard.

### What worked

From `workbench`, `pnpm typecheck`, `pnpm check:workstation` and `pnpm workstation` passed with the reviewed compiler. Counter contained five functions and its serialized executable was 7,439 bytes. The final standalone page was 2,153,497 bytes.

The [Chrome walkthrough](../scripts/02-counter-ir.cjs) clicked Increment once and saw 1. It followed the handler into the updater, verified the highlighted JSX, returned to the creation site and selected the call at offset 10. The viewer traced two operations at that offset. Selecting the call linked its three inputs and its return use. The walkthrough verified the reverse jump from the ign addition, YAML switching, inline JSX and a constant-pool jump in App Studio. Text Lens also loaded its dynamically imported preview and highlighted Paint. The page reported no console errors or exceptions.

### What didn't work

The initial sandboxed `tmux list-sessions` printed `error connecting to /tmp/tmux-1000/default (Operation not permitted)`. The sandboxed `curl -sSI http://127.0.0.1:8231/patchos.html` also failed to connect. The approved local preview returned HTTP 200 and Chrome ran against it. The compiler review diary in CTK-JS-ASYNC-001 step 6 records the two evaluation order regressions and the separate coverage failure.

### What I learned

A bytecode register move may have no corresponding ign operation. One instruction can also produce several operations. At byte 10 the receiver is constructed as an undefined constant and the call consumes it.

### What was tricky to build

The updater has no exact instruction source position. The declaration uses CTK's source address while the transformed code is available, before the JSON round trip. This gives the precise declaration line without claiming that every instruction has an independent source coordinate.

### What warrants a second pair of eyes

A module package may contain the same local name in several files, and a captured message may contain multiple executables. Verify the file-qualified ID and enclosing path together. Binding hints deliberately omit unguarded loads.

### What should be done in the future

If CTK emits full lexical debug names, the viewer can label unguarded loads and stores from the same compiler data.

### Code review instructions

Compare the [bytecode screenshot](../sources/screenshots/counter-bytecode.png) and [ign screenshot](../sources/screenshots/counter-ign.png). Start with `bytecodeListing`, then `presentations`, `Listing` and `ComponentProgram`. Run `node scripts/02-counter-ir.cjs /path/to/playwright` from this ticket with the workstation served on port 8231.

### Technical details

The closure chain is Counter → onClick#2 → f0. In ign, %3 reads the captured setter, %4 creates f0, %5 supplies the undefined receiver and %6 is the call. This interaction uses React state in the local UI session.

## Step 5. Publish the workstation on Slop's static host

The [public workstation](https://site.slop.yolo.scapegoat.dev/patchos/) is running on Slop yolo. Snapshot 2 of patchos-app supplies the page for instance patchos. The anonymous response matched the standalone build byte for byte.

### Prompt Context

**User prompt (verbatim)**

```text
ok, publish to slop.yolo.scapegoat.dev
```

```text
with slop CLI
```

```text
what's the issue ? what did you do wrong?
```

```text
gotya.. it rejected because it doesn't have any actor?
```

**Assistant interpretation** — Publish the current desktop, verify guest access and explain what determined host selection.

**Inferred user intent** — Share the same browser demo and understand how Slop classifies the application.

### What I did

I used `slop --server yolo` throughout. The CLI reported no existing PatchOS store or mount. I added a dedicated manifest beside the workstation entry. The build helper now selects the manifest beside each entry and changes the connection policy only for the two earlier applications that use the Slop runtime.

### Why

Pulse and the older desktop both declare agent access. The current workstation has no server capability or actor. The static host serves its complete document with its original network policy. Local browser state belongs to each visitor and origin.

### What worked

I ran the following commands from the project root to correct the deployment.

```sh
slop --server yolo push workbench/dist/workstation-slop --store patchos-app --ifAt 1 -m "Serve the standalone workstation unchanged on Slop's static host"
slop --server yolo mount set site.slop.yolo.scapegoat.dev /patchos patchos
slop --server yolo grant set patchos @guest view
slop --server yolo app status patchos
```

The status showed snapshot 2, an empty broken field and live false. The guest Chrome walkthrough exercised Increment, source links, the bytecode and ign cross-references, the Package IR view in App Studio and the dynamically loaded Text Lens preview. No sign-in was required.

### What didn't work

I attempted `slop --server yolo mount set apps.slop.yolo.scapegoat.dev /patchos patchos` after status already reported live false. Slop returned `invalid_argument: patchos is plain content (its app.json declares no capabilities and no actor): mount it on a static host, or add capabilities to app.json and push`. The first mount never became public. I tried `slop --server yolo host ls`, which returned `unknown command "host" for "slop"`. The correct command was `slop --server yolo server hosts`.

### What I learned

Check the manifest's classification and server hosts together. Either an actor or any declared capability selects the live host. The page-only manifest selects the static host. This distinction also determines whether the hosted document needs to talk to a Slop runtime.

### What was tricky to build

All three builds used the same packaging helper. A name check sent any page other than Pulse to the old desktop manifest. That would have declared an unused agent and made the wrong application title visible. Resolving the manifest by the entry directory removes this ambiguity.

### What warrants a second pair of eyes

A future application that adds a Slop capability needs a live host. Changing browser origins also changes which IndexedDB workspace is visible. Export before moving.

### What should be done in the future

The CLI could suggest the server's configured static host directly when it refuses a static application on a live host.

### Code review instructions

Inspect `workbench/document.mjs`, `workbench/workstation/build.mjs` and `workbench/workstation/app.json`. From the ticket directory, repeat `node scripts/02-counter-ir.cjs /path/to/playwright https://site.slop.yolo.scapegoat.dev/patchos/` in an anonymous browser context.

### Technical details

The 2,153,497-byte page had SHA-256 `0cd7390dbf0fb87dc42e0bee92ec0a9676ee105b529ccfe64b66d492e7e4be3b`. The app store contains exactly app.json and patchos.html. `slop --server yolo mount ls -o table` showed the separate live Pulse mount intact.
