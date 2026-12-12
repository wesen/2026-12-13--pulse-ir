---
Title: Diary
Ticket: PATCHOS-022
Status: complete
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-022--executable-ctk-javascript-windows-for-patchos/scripts/01-components.cjs
      Note: Offline integration exercise
    - Path: repo://workbench/workstation/apps/Live.tsx
      Note: Program browser and counts
    - Path: repo://workbench/workstation/check.ts
      Note: Transport and translation checks
ExternalSources: []
Summary: Compiler, runtime, application ports and offline Chrome evidence with screenshots.
LastUpdated: 2026-12-12T18:45:23.552905017-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary


## Step 1. Find the boundary between the author and the component

I traced the existing named mount through the desktop and read the previous CTK React experiment. The design keeps the broker and service ownership rules in place, and changes what is transported for executable windows.

### Prompt Context

**User prompt**

> ok, Create a new ticket + design doc, then implement and commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill)

**Assistant interpretation** Implement the CTK JS runtime proposed immediately before this request, including three applications and inspection.

**Inferred user intent** Write normal components and see what crosses the UI service boundary.

**Commit (code)** 6503a67 · Design checkpoint based on dbec3a7.

### What I did

Created PATCHOS-022 with docmgr, added a guide and task list, and tested Sucrase and a synchronous SHA-256 implementation for the browser.

### Why

The previous experiment prepared code in Node. App Studio must compile after the HTML file has been downloaded.

### What worked

Node 24.18.0 with esbuild 0.28.2 bundled Sucrase for the browser. A three-line function returning a JSX div became a three-line React.createElement call. The empty byte array produced the expected e3b0c44298fc digest prefix.

### What didn't work

`cd workbench && pnpm add --offline acorn@8.15.0 sucrase @noble/hashes` reported `ERR_PNPM_NO_OFFLINE_META` for Sucrase. Retried with the registry enabled, which installed Sucrase 3.35.1, Acorn 8.15.0 and @noble/hashes 2.5.0.

### What I learned

CTK already stores per-function bytecode positions, call counts and fuel. The browser dependency is the synchronous hash in program.ts.

### What was tricky to build

The original package names are late-bound to the window. Carrying actual bytecode makes request history more useful, but it must fit the same wire limit.

### What warrants a second pair of eyes

Review the difference between trusted host components and isolated model workers.

### What should be done in the future

Check serialized sizes against actual examples.

### Code review instructions

Read the design first, then desktop.ts, process.ts and the original ticket 021 experiment `scripts/03-ctk-react.mjs`.

### Technical details

The packed starting page is 1,475,464 bytes. The earlier twelve-function Inventory simulation required an explicit JSON binding. Its storage was a test port.

## Step 2. Compile JSX and transport bytecode

I wired the compiler into the offline packaging process. The new author operation records JSX as data. A separate worker transforms that string and invokes CTK. A compact JSON representation preserves function addresses, constants, handler tables and positions.

### Prompt Context

**User prompt** See Step 1.

**Assistant interpretation** Support editing without a Node service.

**Inferred user intent** Capture and inspect an executable object independent of any open desktop window.

**Commit (code)** a9f2cd4 · Compile JSX offline and package CTK JavaScript bytecode.

### What I did

Added `.react`, `jsx.worker.ts`, `jsx.ts` and `bytecode.ts`. Added the compiler worker blob. Added a narrowly scoped browser load hook for CTK program.ts in toolkit.mjs, alongside the existing submodule build integration. The pinned app is private and exposes no browser hash hook. Kept the submodule unchanged.

### Why

The browser needs synchronous function keys. CTK derives them from SHA-256, so the browser build uses the same algorithm with @noble/hashes. The opcode metadata and verification come straight from CTK.

### What worked

`pnpm typecheck` passed. The intermediate `pnpm workstation` packed 1,645,673 bytes before host execution was added. A browser-target esbuild probe using a stub createElement ran a two-function button through compile, JSON stringify/parse, decode, translate and HostRuntime. It returned `["button",null,"Hi"]` in 1,141 bytes of wire JSON. The printed GetNamedProperty identified createElement.

### What didn't work

`cd workbench && pnpm typecheck` first reported `workstation/sdk.ts(243,5): error TS1005: ',' expected.` Fixed the method separator. The next run reported `TS2307: Cannot find module '@go-go-golems/compiler-toolkit'` and `TS2591: Cannot find name 'node:crypto'` in the submodule. Added workbench paths to the linked packages, Acorn and Node declarations. The deliberate unsupported input reported `load at line 1: CTK cannot compile an async function`.

### What I learned

The original experiment could omit the crypto import because compilation took place in Node. A real offline compiler calls functionKey.

### What was tricky to build

Map entries need JSON representations. Position tuples retain the bytecode offset, transformed JS offset and source line. The opcode table supplies operand kinds. The runtime verifies reconstructed functions before translation.

### What warrants a second pair of eyes

Review browserJS against program.ts on submodule updates. Imported packages compare the stored artifact to a fresh compile of the JSX in a clean worker. The outer builder source is never evaluated during this check.

### What should be done in the future

Connect the transmitted artifact to a window session and exercise the actual React dispatcher.

### Code review instructions

Review `workbench/bytecode.ts` and `compileWindows` in runtime.ts. Run `pnpm typecheck` and `pnpm workstation` in workbench.

### Technical details

The executable wire has root, strict, jsx and functions fields. Instruction tuples contain offset, size, opcode, scale, operands and symbols. Code is pinned to CTK revision 3d99208.

## Step 3. Mount Counter and inspect the executing program

The desktop now submits an executable object on a real ui.mount call. The UI service checks the selected program, decodes it and creates a HostRuntime. Counter uses the resulting React element. Two independent windows kept different hook state.

### Prompt Context

**User prompt** See Step 1.

**Assistant interpretation** Take the program out of the simulation and use the existing service lifecycle.

**Inferred user intent** See real application code and understand what is executing in a window.

**Commit (code)** aa4b93c · Mount CTK React windows and expose bytecode, ign origins and runtime calls.

### What I did

Added ReactSession.tsx, sent the bound executable in desktop.ts and extended the registry with a generation per registration. Added a host warning to permission review for executable packages, including custom packages without requests. Shipped Counter can launch directly. Added JSX, Bytecode, ign IR, Calls and Package tabs to Live UI.

### Why

A bytecode listing by itself does not demonstrate execution. The request body, captured artifact, runtime module and function counters expose separate stages. The registry generation guards against launching a different registration after approval.

### What worked

The first packed Chrome exercise opened Counter, clicked twice, launched another Counter, checked zero, closed it and found two in the first. The next exercise selected the mount request, opened ign, expanded an operation, inspected Calls and read the JSX and YAML views.

### What didn't work

`pnpm typecheck` reported `TS6234: This expression is not callable because it is a 'get' accessor.` Changed fn.size() to fn.size. The first ign capture also inherited 12px padding from the monitor details selector. Scoped it to ordinary details.

### What I learned

CTK already attaches the bytecode instruction and offset to translated SSA operations. The inspector uses those origins and the runtime call map. React state remains owned by React.

### What was tricky to build

A component is mounted once and the stable element stays outside Redux. Each session owns an AbortController for calls, and cancels subscriptions including a late watch response. UI events for model workers remain broker events. Native React callbacks execute directly and generate broker requests when calling os.

### What warrants a second pair of eyes

Review the trust boundary in main.tsx. Generation checks and grants cannot isolate a component from the page. The interpreter fuel applies per invocation. No deadline is claimed for a host call.

### What should be done in the future

Exercise directory streams and live audio using the remaining apps.

### Code review instructions

Read ReactSession.tsx, the two paths in desktop.ts and ComponentProgram in apps/Live.tsx. Run the ticket browser script with a Playwright module path.

### Technical details

The pre-polish build was 2,016,084 bytes. The Counter module produced five functions. Two clicks resulted in eight calls across all functions including render and updater callbacks.

## Step 4. Move application behavior into JSX

Inventory and Synth Studio now use the executable mount path. The earlier View IR scripts remain selectable in App Studio under distinct package IDs. Synth Studio uses the same Frame and Score definitions for both presentations.

### Prompt Context

**User prompt** See Step 1.

**Assistant interpretation** Replace simulated calls with real application work in the desktop.

**Inferred user intent** Exercise storage, streams, audio and editing across the full application lifecycle.

**Commit (code)** 2a53885 · Run Inventory and Synth Studio on CTK and edit embedded JSX in App Studio.

### What I did

Moved the View IR examples into apps/views.ts. Added a hook-based Inventory, a Studio component with a Step child and an App Studio mixed language using Lezer parseMixed. Included bytecode.ts in the workstation source browser. The test package named Proof was written in the editor through Playwright.

### Why

Retaining View programs makes it possible to compare declarative state changes with React execution. The JS component calls the existing files and synth services. It has no storage device or audio graph of its own.

### What worked

`pnpm check:workstation` translated the programs after a JSON round trip. Counter used 7,359 wire bytes for five functions, Inventory 52,822 for 24 and Synth Studio 49,988 for 22. All were below policy.wire. Offline Chrome exercised a create, filtered deletion with a dialog, reload, expected-revision write and two watch notifications. A Play request carried 48 as the first pitch and square as the wave. Its child compiler request contained Pulse instructions. Chrome also exercised Tone and Stop.

### What didn't work

`cd workbench && pnpm typecheck` reported `Editor.tsx(206,58): error TS2322: Type 'SyntaxNode | null' is not assignable to type 'SyntaxNode'.` after adding the direct Lezer dependency. Explicitly allowed null while walking to the root. The ticket script initially timed out waiting for the exact name Stop capture. The UI included the recording dot. Corrected the browser selector to `● Stop capture`.

### What I learned

Highlighting the template contents only needs an overlay using the existing JSX parser. The language probe resolved Hello in a nested paragraph as JSXElement.

### What was tricky to build

The stored CTK package must agree with its component. The browser exercise edited a local package, exported it, altered its JSX without updating bytecode and observed the mismatch rejection. The original file was accepted. A cancelled launch created no window. Allowing launch ran the component. An undeclared service call rejected and the component handled it. Reload restored the package and asked for trust again.

### What warrants a second pair of eyes

Check the handling of asynchronous results when a user presses Stop during compilation, or closes a window waiting for a stream. The transport token prevents stale Play replies from changing the visible status.

### What should be done in the future

Add the final browser evidence and registration details to the guide.

### Code review instructions

Run `node ttmp/2026/12/12/PATCHOS-022--executable-ctk-javascript-windows-for-patchos/scripts/01-components.cjs /path/to/playwright` from the root after building. The test uses an offline browser context with its own IndexedDB.

### Technical details

The runtime counts function invocations. For the observed Studio run React invoked the Studio function nine times and Step 144 times. Sixteen controls per render explain the relationship. The table does not measure CPU time.

## Step 5. Trace execution back to the JSX and close the ticket

The last pass makes the larger programs navigable. The shared printer can start a new section for each function and attach an origin to an instruction. The browser check follows those links from live calls to ign and from bytecode to JSX.

### Prompt Context

**User prompt** See Step 1.

**Assistant interpretation** Leave a browsable demonstration and an exact path to reproduce it.

**Inferred user intent** Review the source and behavior of a running program without reading every field in the wire format.

**Commit (code)** 2a53885 · Inventory, Synth Studio and JSX editing. 82c4ae7 · Instruction and function navigation.

### What I did

Added function-level sections to bytecode, click-through from the call table, and inline source disclosure. Marked an imported package as such in the selector. Validated the single-file page and recorded nine captures from its offline Chrome run.

### Why

The initial listing contained every function together. A named function filter shortens the route from a high call count to the corresponding code. An origin attaches explanatory text only to rows for which CTK actually recorded a position.

### What worked

`pnpm typecheck`, `pnpm workstation`, `pnpm check:workstation` and `pnpm check:os` passed. The ticket script passed all five groups and reported no page exceptions. The final Inventory wire is 53,142 bytes after the update count label change. The three apps translated 51 functions altogether. The local URL served the same bytes as the packed page.

### What didn't work

The first permission screenshot showed the previous Counter selector after importing Proof. I changed the selector to display Imported package. The final browser run repeated the export and import, rejection, approval, grant and restore checks.

### What I learned

Function invocation counts include updater closures, component invocations and iterator callbacks. A call to Step is a render of one cell. It does not count an output audio sample.

### What was tricky to build

CTK stores source locations on individual instructions. The viewer shows those exact locations where present. An ign instruction identifies the originating bytecode offset within a named function. Some synthetic instructions have no additional detail.

### What warrants a second pair of eyes

The application receives native React and other host objects. Only launch trusted packages. CTK fuel and the broker support bounded individual operations, while this shared-thread model cannot preempt arbitrary host execution.

### What should be done in the future

Keep the browser bundle hook and the serialization contract in review together during CTK upgrades. Native async functions remain future compiler work.

### Code review instructions

Start with the guide and the package examples. Launch a fresh Counter while recording bodies. Inspect the actual Input and try a function from Calls. Rebuild with `pnpm workstation` in workbench and run the browser exercise from Step 4.

### Technical details

The final HTML measured 2,037,568 bytes. `curl -fsS http://127.0.0.1:8173/patchos.html | cmp - workbench/workstation/dist/patchos.html` returned success. SHA-256 was `45c871ed425dfadea8cbbe2daec2c2b1d53c46c43a032a777aba298c07b92cca`. Rebuilds can change the packed bytes.

#### Source and execution

![App Studio highlights JSX inside the package](../sources/screenshots/022-builder.png)

![Launch consent for an imported executable](../sources/screenshots/022-trust.png)

![Captured mount input with its executable](../sources/screenshots/022-mount.png)

![Bytecode row expanded to show the JSX line](../sources/screenshots/022-bytecode.png)

![An ign operation and its originating bytecode](../sources/screenshots/022-ign.png)

#### Service behavior

![Inventory after two observed directory writes](../sources/screenshots/022-inventory.png)

![Synth Studio playing the edited sequence](../sources/screenshots/022-studio.png)

![The captured Score sent to the synth](../sources/screenshots/022-score.png)

![Live per-function counts for Synth Studio](../sources/screenshots/022-calls.png)
