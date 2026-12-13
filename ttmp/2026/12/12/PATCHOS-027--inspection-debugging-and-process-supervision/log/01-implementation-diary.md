---
Title: Implementation diary
Ticket: PATCHOS-027
Status: active
Topics:
    - patchos
DocType: log
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-027--inspection-debugging-and-process-supervision/scripts/04-step.cjs
      Note: Browser stepping evidence
    - Path: repo://ttmp/2026/12/12/PATCHOS-027--inspection-debugging-and-process-supervision/scripts/05-release.cjs
      Note: Release walkthrough
    - Path: repo://ttmp/2026/12/12/PATCHOS-027--inspection-debugging-and-process-supervision/scripts/06-public-sdk.cjs
      Note: Signal Probe built from the SDK
    - Path: repo://workbench/workstation/apps/Debug.jsx
      Note: Debugger controls and history
    - Path: repo://workbench/workstation/apps/Pictures.js
      Note: Service example
    - Path: repo://workbench/workstation/background.ts
      Note: Service owner lifecycle
    - Path: repo://workbench/workstation/checkpoints.ts
      Note: Opt-in statement probes
    - Path: repo://workbench/workstation/debug.ts
      Note: Attachment and paused activation lifetime
    - Path: repo://workbench/workstation/graphics.ts
      Note: Undo tile exchange
    - Path: repo://workbench/workstation/runtime.ts
      Note: Application and resource validation
    - Path: repo://workbench/workstation/supervision.ts
      Note: Process and telemetry contracts
ExternalSources: []
Summary: Investigation, decisions and evidence for PATCHOS-027
LastUpdated: 2026-12-12T21:44:22.021654229-05:00
WhatFor: ""
WhenToUse: ""
---

# Implementation diary

## Step 1. Measure what an async activation exposes

I ran an actual compiled async module to distinguish existing activation events from the data a source debugger still needs. I then traced the interpreter and the broker to place the missing features in their respective owners.

### Prompt Context

**User prompt (verbatim)** — See the [original request](../../PATCHOS-025--desktop-graphics-terminal-and-settings-in-ctk-js/log/01-implementation-diary.md#step-1-publish-the-starting-build-and-measure-the-current-launch-paths).

**Assistant interpretation** — Design and deliver this guide. Leave the implementation open.

**Inferred user intent** — Debug service calls and supervise running applications from compiled tools.

**Commit (code)** — Design based on `38928d1`.

### What I did

Read the timeline, capture, process controls, CTK interpreter loop and HostRuntime. Ran node < ../ttmp/2026/12/12/PATCHOS-027--inspection-debugging-and-process-supervision/scripts/01-probe.cjs from workbench.

### Why

A call count cannot tell a user where execution stopped or what the live locals contain.

### What worked

The compiled entry returned 42. Activation 2 reported enter, suspend, resume and leave with offset 8 at suspension and resumption.

### What didn't work

No failing command. The observed event records contained no local values, a missing feature to implement.

### What I learned

Broker root IDs group actions. The debugger also needs the individual request ID.

### What was tricky to build

Yielding control back to the inspector without blocking a synchronous React render.

### What warrants a second pair of eyes

Review cross-owner cancellation, capability lifetimes and the precise CTK support required for suspension.

### What should be done in the future

Implement the remaining tasks in this ticket once authorized.

### Code review instructions

Run the reproducer, then compare the measured event or emitted program with the guide before reviewing the proposed interfaces.

### Technical details

The probe uses the installed workbench esbuild and CTK browser entry. The steps for the new features are designs, not implementation claims.

## Step 2. Compile both inspection tools and inspect their execution

The shell launches packages through the registry for every application. I exercised the migration by capturing a Pulse request from IR Studio and loading that request into a second IR Studio. I then inspected Inspector itself.

### Prompt Context

**User prompt (verbatim)** — See Step 1. Additional direction

> ok, so then let's first wrap up all the apps and tickets we have, to call patchos a day

**Assistant interpretation** — Remove the last two direct application mounts.

**Inferred user intent** — Make the applications that explain PatchOS available to the same editing and inspection tools as the rest of the desktop.

**Commit (code)** — ba0eb4b

### What I did

- Probed esbuild TSX transformation with JSX preserved. It removed the type and kept the component. Used that once to turn the old sources into plain authored modules.
- Replaced injected application callbacks with explicit service requests, exposed the existing views via patchos/ui and moved supervision into its own service.
- Cloned the telemetry snapshots. The immutable installed package graph is copied once per changed generation per subscription. Filtered telemetry and UI inspection calls from the displayed stream.

### Why

Inspectors consume considerably more program data than ordinary tools. Reusing the host listing avoids passing DOM state through the kernel.

### What worked

Chrome reported 180 bytes of Wasm and 375 blocks. Reopening the captured wire returned the same byte count, block count and peak of 0.480. The second inspector displayed its peer’s JSX, bytecode and counts.

![Compile](../sources/screenshots/compiled.png)

![Offline profile](../sources/screenshots/profile.png)

### What didn't work

The first test searched for Inspector outside the CodeMirror viewport. I switched it to Processes. Then the console showed “run Live.jsx:ComponentProgram: out of fuel (ctx.fuel) in block b1145_67”. Indexing the entire ign graph in the interpreted function exceeded the per-call budget. Rendering all 107 functions at once also caused a Chrome locator timeout.

### What I learned

The UI is most useful when a program opens at a list of functions. Selecting a row renders one body. Established presentation helpers can index ign origins without increasing the interpreter fuel limit.

### What was tricky to build

A selected window can be the active inspector. Automatic self-refresh would call ui.inspect recursively. Self inspection reads once, while the second inspector can observe its peer.

### What warrants a second pair of eyes

Check the privilege warning for tools requesting telemetry and process control. Inspect the ownership of the stream on close.

### What should be done in the future

Retain explicit function selection when extending the listing to new executable formats.

### Code review instructions

Run scripts/02-compile.cjs against the standalone desktop and inspect apps/Inspect.jsx, apps/Live.jsx, apps/IR.jsx and supervision.ts.

### Technical details

The 48 kHz A4 input is created in the compiler service. The wire and profile flag are still explicit broker inputs. The initial timing is an offline measurement, not a live device load estimate.

## Step 3. Follow the call into a headless service

The first service counts pictures using its own files grant. The service module persists after a caller exits. Terminating or replacing the service retires the endpoint and disconnects its clients.

### Prompt Context

**User prompt (verbatim)** — See Step 1. Additional direction

> ok, so then let's first wrap up all the apps and tickets we have, to call patchos a day

**Assistant interpretation** — Finish the existing supervision ticket in this release.

**Inferred user intent** — Make an ordinary app-to-app request observable across a process boundary.

**Commit (code)** — d66fa5a and a68f9c5

### What I did

- Added app.service(name, {entry, files, methods}) and one shared startProgram path for CTK entry modules. Service exports receive input and an object exposing call.
- Created a service: namespace, a supervised endpoint and an owner with its own cleanup set. The receiving activation uses the caller's cancellation and causal work budget but pays its own owner credits.
- Added process list, start, stop, restart and revoke operations. Linked the broker request number from Live UI → Activity using an onRequest callback in the trusted parent context.

### Why

A server needs a lifetime independent of a window and a stable identity while serving multiple clients. A method grant from an old generation must expire.

### What worked

scripts/03-service.cjs observed requests 1 and 2 across two Terminals. Restart changed the owner from 7 to 53. An old client then received “Permission denied: pictures.summarize”. Opening a new Terminal returned serial 1 from the new module.

![Owners and services](../sources/screenshots/services.png)

![Request selected from activity](../sources/screenshots/request.png)

### What didn't work

The first typecheck reported TS2339 on holdDeadline. The request context was inferred as an object literal. I annotated it with the existing Context type. A service can be stopped while a client is still open. The original import remains invalid by design.

### What I learned

The inbound parent already carries the depth, root, request ID and signal. A receiver can use the same values with a new charged owner. This avoids handing the caller's grant to guest code.

### What was tricky to build

Link the first async activation to the inbound context only during synchronous entry. After suspension the CTK activation carries the correct context independently of other calls.

### What warrants a second pair of eyes

Check the owner cleanup path on install, restart, stop and workspace restore. Check that a missing grant fails at call time even when another generation later registers the same name.

### What should be done in the future

Persistent jobs across reloads remain outside the local desktop prototype.

### Code review instructions

Read apps/Pictures.js and apps/Terminal.jsx first, then follow ReactSession.tsx, background.ts, supervision.ts and ../os/kernel.ts. Exercise scripts/03-service.cjs in a disposable profile.

### Technical details

The same service registration helper used for built-ins registers the background methods. The terminal's services command sees them. Retiring the endpoint revokes all grants targeting that name before deletion.

## Step 4. Pause async handlers without freezing the desktop

I used CTK’s merged async implementation to stop a running handler at a source statement. The interpreter already preserves local state across an await. The desktop can therefore keep handling input while an authorized debugger holds one continuation.

### Prompt Context

**User prompt (verbatim)** — See Step 1. Additional direction

> ok, so then let's first wrap up all the apps and tickets we have, to call patchos a day

**Assistant interpretation** — Make live stepping and recorded history distinct and useful in this prototype.

**Inferred user intent** — See the returned value of a service call, follow the next statement and inspect a thrown exception.

**Commit (code)** — 1197bd5

### What I did

- Probed Acorn with an async function and confirmed it returned a variable declaration followed by a return, with source locations. Checked Array.findLast against [1, 2, 3] with an even predicate and received 2.
- Added optional .debug() after app(id). The compiler adds same-line calls before the direct statements of block-bodied functions. The existing CTK await path handles async suspension. Synchronous functions record only. Expression-bodied arrows, generators and inner control-flow statements have no extra stops.
- Attached one debugger to one owner through grants. Frame snapshots contain scalars, array lengths and shallow own properties. The host holds the waiting request deadlines only during a pause. Closing either process detaches and clears the snapshots.
- Added activation wall times for active and suspended intervals. These are inclusive elapsed times. Suspension includes user pause time and scheduler latency.

### Why

The design proposed a general resumable interpreter change upstream. CTK's async frame already solves the case that motivated this work, a handler waiting on a service. This implementation uses that path and leaves the upstream compiler at merged main.

### What worked

scripts/04-step.cjs stopped on Pictures.js lines 9 through 13. After files.list resolved, the local listing showed Array(5). History recorded totals at lines 3, 4 and 5. Closing Inspector released the second request. scripts/06-public-sdk.cjs installed Signal Probe from a new SDK-only builder, stepped through echo.local and saw a thrown exception after the await with the returned value 42.

![Paused source and locals](../sources/screenshots/step.png)

![History inside the nested function](../sources/screenshots/locals.png)

![Handler after await](../sources/screenshots/probe.png)

![Rejected activation](../sources/screenshots/throw.png)

### What didn't work

Adding probes unconditionally increased the serialized Inspector wire from 388,941 to 557,007 bytes and Studio from 146,632 to 253,573. I restricted probes to explicit debug builds. The first screenshot highlighted only the ordinary editor cursor because trace-line styling was scoped to .programs. I widened that selector and checked the marked return statement.

### What I learned

The cost is mainly extra instructions and local binding references. Terminal and Picture Summary ship as debug builds so the demonstration works immediately. Regular inspection of bytecode, ign, counts and requests does not require them.

### What was tricky to build

A debugger must release its waiting promise and timer hold on revocation and closure. The snapshot is associated with the observing owner, and source comes from the running package generation.

### What warrants a second pair of eyes

Review the restricted set of statement boundaries in checkpoints.ts. The generated identifier __patchTrace is host-reserved in a debug build. Verify that no live object is retained in the recorded history.

### What should be done in the future

A general arbitrary-instruction debugger would require a CTK frame driver. Neither single stepping arbitrary synchronous code nor CPU profiling is claimed here.

### Code review instructions

Start in System Inspector → Debug. Attach to Picture Summary. Run pictures in Terminal. Use Step, Previous, Continue and Detach, then follow a request number. Review debug.ts alongside ReactSession.tsx.

### Technical details

The recorder charges serialized rows against policy.wire and policy.history. Activation timings use performance.now. Normal builds skip the Acorn rewrite entirely.

## Step 5. Reconcile the workstation milestones and publish snapshot 4

The final pass connected the remaining work on earlier workstation tickets to the compiled desktop and verified the release on the guest site. PATCHOS-014, 016, 017 and 018 are complete. I archived the superseded 015 and 019 records with the remaining independent acceptance items explicitly unchecked.

### Prompt Context

**User prompt (verbatim)** — See Step 1. Additional direction

> ok, so then let's first wrap up all the apps and tickets we have, to call patchos a day

**Assistant interpretation** — Finish the working prototype, publish it and account for prior open records.

**Inferred user intent** — Leave one usable release with a clear statement of its limits.

**Commit (code)** — a68f9c5

### What I did

- Replaced whole-layer snapshots in Paint with first-write tile copies. Reused the supported brush radius as the tile side. Cancel restores originals. Undo and redo exchange regions in place. The existing history byte budget now counts the pixel data actually retained.
- Verified direct bounded Score indices against declared note arrays, added a one-note timing fixture, checked known Action result kinds and shared verification between package pipelines and the command runner. Registered service methods through the existing service helper so Terminal can list them.
- Updated the README and roadmap and repaired docmgr links to the moved source files. Ran pnpm typecheck, pnpm check:workstation and pnpm workstation from workbench.
- Published the generated standalone folder with slop --server yolo push dist/workstation-slop --store patchos-app. Confirmed the serving instance with slop --server yolo app status patchos.

### Why

A small stroke previously copied a complete 960 × 600 RGBA layer, 2,304,000 bytes. A single interior 64 × 64 tile is 16,384 bytes. The retained size depends on how many tiles the actual stroke touches.

### What worked

scripts/05-release.cjs read [40, 91, 205, 255] after the drag. Undo returned the center alpha to zero. Redo restored 255. A second writer saved revision 2. The first writer got “Conflict · save a copy or reload”. The Pictures pipeline returned one record. The supervised module counted one image and 11,773 bytes. Synth Studio reached Stopped → Playing → Stopped.

![Tiled drawing and save](../sources/screenshots/paint.png)

![Instrument playback](../sources/screenshots/playback.png)

Slop returned snapshot 4, revision 8, two files and an empty broken field. A new Chrome profile loaded https://site.slop.yolo.scapegoat.dev/patchos/ as a guest. Request 30 showed desktop → ui.mount, parent 29, local.browser, @main/react and the Browser.jsx executable. Debug listed Picture Summary.

### What didn't work

The A4 fixture initially assumed four beats. The score defines 3,840 ticks at 480 ticks per beat, so the period is four seconds at 120 bpm. I fixed the expectation for the fifth step to one second. The first two-window test clicked Save on the previous window before the second appeared. The test now waits for two Paint windows.

### What I learned

The real app launcher, UI service and debugger all operate in the public static artifact. No server-side actor runs PatchOS services. Each guest gets browser-local state.

### What was tricky to build

Two prior milestones asked for independent developer acceptance and full handbook acceptance evidence. An SDK-only app run by this implementation team demonstrates the public surface but cannot constitute independent sign-off. Both limitations remain visible in the archived checklists.

### What warrants a second pair of eyes

Review touched-tile clipping at the image edge, scope lifetime on grant revocation and the Score proof for a direct repeat index. The runtime retains bounds checks on actual parameters.

### What should be done in the future

Independent acceptance, a full static proof for dynamically typed data and isolated execution of untrusted code remain outside this release.

### Code review instructions

From workbench run the three package commands above. Use the ticket scripts from the repository root with the Playwright package path and full standalone URL as arguments. Open README.md for the public walkthrough.

### Technical details

CTK pin d15191e4e420bc666db0993eaec32fa7a174e94a. The final standalone HTML was 2,269,069 bytes. The timing fixture validates the scheduled MIDI 69 event at 440 Hz. The Chrome test exercises the audio engine without assessing the physical output.
