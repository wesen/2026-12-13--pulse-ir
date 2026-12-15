---
Title: Design diary
Ticket: PATCHOS-038
Status: active
Topics:
    - patchos
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/ctk-js-wasm/session.ts
      Note: session implementation
    - Path: repo://workbench/workstation/apps/Performance.jsx
      Note: Performance implementation
    - Path: repo://workbench/workstation/performance.ts
      Note: performance implementation
    - Path: repo://workbench/workstation/supervision.ts
      Note: supervision implementation
ExternalSources: []
Summary: Measure broker phases and define process attribution
LastUpdated: 2026-12-13T21:40:36.067725015-05:00
WhatFor: ""
WhenToUse: ""
---

# Design diary

## Step 1: Measure broker phases and define process attribution

I observed a delegated service call and a denial in a real kernel instance. The trace showed why a rate derived from the visible history could be wrong. I used that finding to specify per-owner counters, an execution timer and a Performance tab on the existing Inspector.

### Prompt Context

**User prompt (verbatim):** "Ok, make a ticket for 1-3, one for 4 and one for 5. Create a design doc for each. For each: Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable."

**Assistant interpretation:** Give item 5 its own guide covering system-wide preparation, execution, memory, service and audio measurements.

**Inferred user intent:** Let a developer follow a cost from the overview to its process, program and request without collecting private message bodies.

**Commit (code):** Inspected PatchOS `178cff0` and compiler-toolkit `1a6f87b`. This step adds design material and ticket experiments only.

### What I did

- Inspected `Kernel.record`, `supervision`, `Inspect.jsx`, `linkHosted` and the Pulse worklet. Used `Kernel.observe` on a fresh fixture, retained timestamps and route metadata, and counted distinct requests.
- Wrote [Measuring compilation and runtime work across PatchOS](../design-doc/01-measuring-compilation-and-runtime-work-across-patchos.md) and related the source files in docmgr.
- Uploaded the guide with `remarquee upload bundle`. The CLI confirmed delivery to the cloud folder below.

### Why

An event list is bounded and has multiple phases per request. Counting at the producer keeps totals valid when the UI history rolls over.

### What worked

The nested call returned 7. Eight rows represented three attempts, two dispatches, two replies and one denial. The inner request shared its parent's root and ended within the parent's elapsed interval.

### What didn't work

The initial audio source search reported `rg: audio.ts: No such file or directory (os error 2)`. I followed the `instruments` import to `workbench/workstation/instrument.ts` and then located the counters in `workbench/pulse/processor.worklet.mjs`.

### What I learned

The sender can change while the owner stays fixed. Charging nested elapsed durations twice would overstate time. A denied job need never enter a handler.

### What was tricky to build

The current detailed observer disables checked integer dispatch. The design uses a separate timed run boundary, keeps active and waiting time distinct and adds no payload collection.

### What warrants a second pair of eyes

Review the lifetime of the observer, overlapping subscriptions, owner teardown and the narrow agent request view. Check that linear capacity and block rates are labelled with their actual units.

### What should be done in the future

Wire the snapshot into the existing watch stream and compare collection overhead with rendering overhead using identical inputs.

### Code review instructions

Read `workbench/os/kernel.ts` from `send` through `record` and then `workbench/workstation/supervision.ts`. Check ancestry and outcomes in the saved rows. Relative timestamps naturally vary. Run from the repository root. The scripts refresh the JSON under this ticket.

```sh
cd workbench
node ../ttmp/2026/12/13/PATCHOS-038--system-wide-performance-inspector/scripts/01-probe.cjs
```

### Technical details

Request 4 and its child 6 used root 5. The outer turnaround was about 3.82 ms including about 1.61 ms for the child. Request 7 was denied before dispatch. These local fixture timings illustrate overlap only.

[Probe](../scripts/01-probe.cjs) · [Raw evidence](../sources/01-probe.json)

```text
OK: uploaded PATCHOS-038 System wide performance inspector.pdf -> /ai/2026/12/13/PATCHOS-038
```

## Step 2: Inspect shared images, timed execution, broker traffic and audio

I added Performance to System Inspector as a CTK application module. A selected process leads to its live program, preparation phases and the latest retained request. The Desktop row accounts for launch requests and boot verification. The Inspector itself stays visible so its own work can be identified.

### Prompt Context

**User prompt (verbatim):** "Ok, implement, commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill)"

**Assistant interpretation:** Integrate loader and runtime measurements into the live process view and check the displayed numbers.

**Inferred user intent:** Let someone investigating latency follow an observed cost to the program or service that incurred it.

**Commit (code):** `15a1a89` — PATCHOS-038 Show live execution, preparation, traffic, memory and audio by process

### What I did

- Added `performance.ts` to `supervision.ts` and a synchronous timer stack to `linkHosted`. The watch stream owns timing references, and every subscriber computes deltas from its own previous sample.
- Recorded translation and wait time, stamped audio revisions and separated live image bytes from distinct visible linear memories. Image pruning now uses successfully bound packages so malformed stored packages cannot break the walk before validation.
- Added `Performance.jsx`, linked it to Requests and Explorer, and captured [Counter](../sources/performance.png) and [Music Player](../sources/audio.png).

### Why

The existing stream enforces grants and revocation. The sampler enumerates the sessions the workstation already owns. Incremental counts survive history eviction. Separate timing keeps the checked integer path available.

### What worked

`pnpm workstation && pnpm typecheck && pnpm check:workstation` passed in workbench. The final HTML was 3,551,968 bytes. Two Inspectors paused and resumed independently. The service Explorer verified replay against the prepared module. A 48 kHz WAV loop ran at an observed 375 blocks/s. There were no invalid samples, clips or traps in the 536-block reading. The controlled clock fixture attributed 5 and 3 ms to nested sessions, 1 ms to a throwing session and 2 ms to an async session with 50 ms waiting.

### What didn't work

`02-inspector.cjs` timed out after its locator selected the first Inspector before the second one mounted. Chrome reported `<div class="title">…</div> from <section class="window" data-engine="WebAssembly" aria-label="System Inspector">…</section> subtree intercepts pointer events`. Explicitly awaiting window creation and removal fixed the fixture. The selected row inherited white text from the global pressed-button rule. I set its foreground explicitly after checking the screenshot. `05-audio.cjs` reported `AssertionError [ERR_ASSERTION]: The input did not match the regular expression /Playing/.` The CSS capitalizes the label. The case-insensitive assertion passed.

### What I learned

In the synchronous refresh benchmark, 256 Counter actions took 19.1 ms paused, 78.9 ms consuming snapshots and 467.4 ms rendering the tab. Additional collection cost about 0.23 ms per refresh and rendering added about 1.52 ms. This drives a refresh per click instead of the normal 500 ms interval and includes the existing watch snapshot. Each mode executed 768 calls and 27,904 imports. Revocation left zero streams.

### What was tricky to build

The immediate sender can change across calls. The observer charges the grant owner once on first sight and stores a timestamp only for queued jobs. A denied request can complete without dispatch. The timing stack subtracts nested durations and closes in finally. Resumed guest slices begin again at entry.

### What warrants a second pair of eyes

Check that `telemetry.requests` remains limited to request metadata. The performance field omits arguments and memory objects. Compare watcher lifetimes while the first subscriber is paused.

### What should be done in the future

Treat active ms/s as synchronous elapsed time including host work. Worker CPU, JS heap accounting and exact audio deadline margin remain outside this view. Recheck rendering cost if the process limit grows.

### Code review instructions

From workbench run `node ../ttmp/2026/12/13/PATCHOS-038--system-wide-performance-inspector/scripts/04-accounting.cjs`. Run the other fixtures with an installed Playwright module path. The overhead entry manually invokes the 500 ms callback through the existing grant. Measurement controls are confined to the in-memory test build.

### Technical details

[Inspector](../scripts/02-inspector.cjs) · [Observed rows](../sources/02-inspector.json) · [Overhead](../scripts/03-overhead.cjs) · [Raw batches](../sources/03-overhead.json) · [Accounting](../scripts/04-accounting.cjs) · [Counts](../sources/04-accounting.json) · [Audio](../scripts/05-audio.cjs) · [Player readings](../sources/05-audio.json). Node accepted a controlled clock returning 42 before the timing fixture was written. The audio fixture reuses the PATCHOS-024 WAV generator. The JSON field `blocks` is the sampled rate. The detail text records the cumulative block count.

## Step 3: Redeploy the live workstation and verify the guest experience

I published the tested build to the local Slop f app. I ran the Inspector walkthrough inside the hosted frame using a fresh guest browser context. The existing standalone fixture accepts a final `live` argument and keeps separate output files.

### Prompt Context

**User prompt (verbatim):** "redeploy, and PR"

**Assistant interpretation:** Update the same local live deployment and open a pull request against GitHub main.

**Inferred user intent:** Make the compiled workstation available to try and the implementation ready to review.

### Evidence and commits

- Workstation code at `15a1a89`, with integrated results at `0a1216f`. Compared the standalone and live HTML with the live connection policy applied, plus the actor and manifest against source. The live page was 3,551,968 bytes with SHA-256 `a0d6048903ec620a9148336b4b36160e84ebe4b789c2c7e51f00b81de022e628`.
- `slop --server f push workbench/dist/workstation-live --store patchos-live` updated three files at revision 12. `slop --server f app status patchos` returned version 6, live, with an empty broken field. Existing permissions and budgets remain unchanged.
- In workbench, run `node ../ttmp/2026/12/13/PATCHOS-038--system-wide-performance-inspector/scripts/02-inspector.cjs /path/to/playwright live`. Chrome verified two independent counters, embedded and reused images, two Inspector subscriptions, pause and resume, request navigation, and the background service's prepared Wasm against compiler replay. See [observations](../sources/live-02-inspector.json) and [live screenshot](../sources/live-performance.png).

### Noteworthy decisions or failures

The sandboxed status check reported `lookup slop.f.scapegoat.dev: no such host`. Git fetch reported `error: cannot open '.git/FETCH_HEAD': Read-only file system`. Both succeeded with authorized host access. GitHub main was still at the merge of PR 1, so the review branch includes the preceding Slop, agent, service and compiler changes needed by the current release.

### Remaining requirements and next action

Open the pull request from `patchos/wasm-services-inspector`. The Slop f deployment is complete.
