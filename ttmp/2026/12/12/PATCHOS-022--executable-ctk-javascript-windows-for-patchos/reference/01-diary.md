---
Title: Diary
Ticket: PATCHOS-022
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T18:23:50.270853573-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary


## Step 1. Find the boundary between the author and the component

I traced the existing named mount through the desktop and read the previous CTK React experiment. The design keeps the broker and service ownership rules in place, and changes what is transported for executable windows.

### Prompt Context

**User prompt** > ok, Create a new ticket + design doc, then implement and commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill)

**Assistant interpretation** Implement the CTK JS runtime proposed immediately before this request, including three applications and inspection.

**Inferred user intent** Write normal components and see what crosses the UI service boundary.

**Commit (code)** Design checkpoint based on dbec3a7.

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

**Commit (code)** Design 6503a67. Compiler changes are included with this entry.

### What I did

Added `.react`, `jsx.worker.ts`, `jsx.ts` and `bytecode.ts`. Added the compiler worker blob. Added a narrowly scoped browser load hook for CTK program.ts in toolkit.mjs, alongside the existing submodule build integration. The pinned app is private and exposes no browser hash hook. Kept the submodule unchanged.

### Why

The browser needs synchronous function keys. CTK derives them from SHA-256, so the browser build uses the same algorithm with @noble/hashes. The opcode metadata and verification come straight from CTK.

### What worked

`pnpm typecheck` passed. The intermediate `pnpm workstation` packed 1,645,673 bytes before host execution was added. A browser-target esbuild probe using a stub createElement ran a two-function button through compile, JSON stringify/parse, decode, translate and HostRuntime. It returned `["button",null,"Hi"]` in 1,141 bytes of wire JSON. The printed GetNamedProperty identified createElement.

### What didn't work

`cd workbench && pnpm typecheck` first reported `workstation/sdk.ts(243,5): error TS1005: \',\' expected.` Fixed the method separator. The next run reported `TS2307: Cannot find module \'@go-go-golems/compiler-toolkit\'` and `TS2591: Cannot find name \'node:crypto\'` in the submodule. Added workbench paths to the linked packages, Acorn and Node declarations. The deliberate unsupported input reported `load at line 1: CTK cannot compile an async function`.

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

**Commit (code)** Compiler a9f2cd4. This checkpoint adds the component session and Inspector.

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
