---
Title: Measuring compilation and runtime work across PatchOS
Ticket: PATCHOS-038
Status: active
Topics:
    - patchos
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/ctk-js-wasm/session.ts
      Note: Wasm counters and session boundaries
    - Path: repo://workbench/os/kernel.ts
      Note: Request lifecycle and attribution
    - Path: repo://workbench/workstation/ReactSession.tsx
      Note: Async timing and instance lifetime
    - Path: repo://workbench/workstation/apps/Inspect.jsx
      Note: Inspector application
    - Path: repo://workbench/workstation/instrument.ts
      Note: Audio statistics
    - Path: repo://workbench/workstation/supervision.ts
      Note: Current telemetry stream
ExternalSources: []
Summary: Add a Performance view for application sessions, preparation costs, message traffic, retained data and audio activity.
LastUpdated: 2026-12-13T21:40:35.63139624-05:00
WhatFor: ""
WhenToUse: ""
---

# Measuring compilation and runtime work across PatchOS

## 1. The question the Inspector should answer

Suppose Counter takes a moment to appear, responds quickly to the first click and then appears slow while Music Player is running. What did the machine actually do? Opening the window may have caused package verification, a storage lookup, a compilation, a link and a render. The click may have run several small guest functions. Music Player may be rendering audio even while its window is doing no work. A single time attached to each application name would make these cases indistinguishable.

PATCHOS-038 adds a Performance tab to the existing System Inspector. The first row for a process should identify its owner, show where its executable came from, and separate time spent preparing code from time spent running it. Selecting that row should expose the contributing sessions, the requests the process made and any active audio engine. The user can then follow an existing request or open the corresponding program.

This guide describes the system at PatchOS `178cff0` and compiler-toolkit `1a6f87b`. The measurements in section 3 are from that system. The Performance tab and the interfaces marked proposed are implementation work. PATCHOS-036 defines the preparation record. PATCHOS-037 adds a count of calls across the Wasm import boundary. Neither is a prerequisite for recording request traffic.

### Supported domain

Measure one running workstation in one browser document. Include live foreground owners and background tasks, their hosted CTK JS sessions, local broker traffic, known program images and Pulse instruments visible to the workstation. Show available measurements for other process types. A worker can have broker traffic with no hosted session on the main thread. An application can open two windows under one owner. A process that exits while the Inspector is closed need not be reconstructed.

Use elapsed time from a monotonic clock in the realm doing the work. This design does not claim to measure thread CPU cycles, garbage collection by owner, audio deadline margin or the operating system's resident memory. These require attribution the current browser runtime does not provide here. The UI must distinguish a measured zero from a missing observation.

## 2. Trace the existing data path first

Open `workbench/workstation/supervision.ts`. The function `supervision` closes over the desktop's active windows and package catalog. It installs the telemetry and process endpoints on the same broker used by the applications. Its `watch` stream sends an initial snapshot and samples on the existing 500 ms interval. It reuses cloned packages while the catalog identities stay stable. Captured bodies and request metadata already arrive through separate fields.

In `workbench/workstation/apps/Inspect.jsx`, the top-level Inspector subscribes with `ctx.watch('telemetry', 'watch', callback)`. The effect releases the subscription on pause or when a program selection opens Explorer. The Processes component already groups windows by owner. The Requests component can use a request ID. These are the navigation and lifetime conventions to preserve.

```text
Desktop authoring / loader      hosted sessions         Pulse
  preparation and link          stats + run slices      latest stats
             |                         |                     |
             +-------------------------+---------------------+
                                       |
Kernel.record -> observe -> request totals by owner
                                       |
                             supervision.sample()
                                       |
                       telemetry.watch + performance
                                       |
                       Inspector / Performance
                        |                 |
                  Requests by ID     Explorer by owner
```

The simplest UI change would derive everything from the last two snapshots. That is appropriate for rates, but the kernel evicts old rows from a bounded history. A short burst between samples can disappear entirely. Also, a window list cannot reveal how many times a compiled function entered the host. Collect small cumulative counters at the producers and compute differences for each subscriber. Reuse the authorized stream so the UI needs no second polling loop or new endpoint.

## 3. What a request costs and who owns it

Run the saved fixture from the repository root. It bundles the real kernel with the workbench toolchain, creates a fresh owner, registers two endpoints and attaches the public observation hook. It writes a fresh `sources/01-probe.json` in this ticket. The relative clock readings vary on every execution.

```sh
cd workbench
node ../ttmp/2026/12/13/PATCHOS-038--system-wide-performance-inspector/scripts/01-probe.cjs
```

The outer call returns 7. The reader uses its own grant to ask the data service for that value and passes the parent context. The fixture then submits a payload that the data endpoint rejects. Here is the observed sequence, rounded for presentation. Numbers in parentheses are request IDs.

```text
Elapsed ms    window                  reader              data
  1.752       queue (4)  ------------>
  3.449                               dispatch (4)
  3.895                               queue (6)  -------->
  5.109                                                   dispatch (6)
  5.504                               <------------------ reply (6)
  5.569       <---------------------- reply (4)
  5.721                               queue (7)  -------->
  7.199                               <------------------ denied (7)
```

The result has eight rows, three requests, two dispatches, two replies and one denial. Requests 4 and 6 both belong to owner 1 and share root 5. Request 6 has parent 4. Request 7 starts a separate root. Its absence from dispatch is significant. Counting handler entries would miss this attempt. Summing all rows as messages sent would report eight attempts.

Subtract the queue timestamp from the reply timestamp for request 4. Its observed turnaround was about 3.82 ms. Request 6 took about 1.61 ms within that same interval. Adding them would charge part of the wait twice. These numbers illustrate nesting in a local fixture. They are unsuitable as a workstation performance baseline.

### Accounting rules

Read `workbench/os/kernel.ts` in order from `send` to the job's completion path and `record`. The identity on the grant supplies `owner`. The immediate hop determines `from` and `to`. Use the owner for process totals and the hop for request drill-down. The root is a correlation ID and need not equal any request number.

- Count one attempt at the first observed phase for a request. A terminal denial can arrive without a queue event. Count each dispatch, reply and denial at its own transition.
- Keep only timestamps and IDs for in-flight work. Record queue delay for requests that both queued and dispatched. Record turnaround once at completion if the start was observed. Keep the count of observations alongside every sum.
- Keep root turnaround separate from per-hop delay. Determine a root call by absence of `parentRequest`. Never add this duration to execution time.
- Match the existing exclusions for telemetry, trace and UI inspection. Extract the predicate shared with `events()` in `supervision.ts`. Preserve the existing redaction policy. Never read input, result, detail strings or captured messages for counters.

The current `RecordRow` has a sequence number and no timestamp. Read `performance.now()` synchronously in the workstation broker's `observe` callback. The probe exercised this exact hook. Keep the timestamps private to the accumulator. This avoids changing every broker client. Register once when supervision starts, leaving `trace` for capture. The observer is a single function slot. Preserve an existing listener if the same broker already has one.

```text
observe(row, now):
    if excluded(row) or owner has ended: return
    total = counters for row.owner
    p = pending.get(row.request)
    if p is absent:
        total.attempts += 1
        p = { owner: row.owner }
    if queued: p.queuedAt = now
    if dispatch:
        total.dispatches += 1
        if queue time known: add queue delay and its sample count
    if reply or denied:
        count outcome and remember permitted request ID
        if root and queue time known: add root duration and sample count
        pending.delete(row.request)
    else:
        pending.set(row.request, p)
```

Attach this accumulator at desktop setup, before launching apps. Its size follows live owners and outstanding jobs. Drop the owner's entries when it exits. An ID retained for drill-down may have aged out of the history. Only offer the link if the corresponding row is still visible in the current snapshot.

## 4. Collect each cost at the boundary that knows it

### Building and loading code

`workbench/workstation/wasm.ts` handles preparation. PATCHOS-036 separates byte retrieval, Wasm emission, native module construction and instantiation. Forward the actual phases performed, their elapsed durations, image key, origin, sharing flag and byte length. Record package verification in `runtime.ts` separately when it occurs. It may precede creation of the first owner. Give work done at desktop boot its own system row.

One owner can request code another owner is preparing. Charge the operation once to the initiating owner or the desktop. Mark the waiter as sharing the preparation. Expose how long that launch waited as a separate elapsed value. Count links per new session. Retain cumulative phase totals and the latest preparation summary per live session. A single value called compile time would obscure the difference between a storage hit, native compilation and a repeated link.

### Executing guest code

`workbench/ctk-js-wasm/session.ts` creates one runtime binding per `linkHosted` call. The existing `stats` map holds calls, integer successes, bailouts and metered operations for each function. Sum those counters at sample time. Take `crossings` from PATCHOS-037 once per session. Operations are budgeted sites. A checked integer function can complete without visiting the general site's metering import.

Measure active wall time around `module.run`. This boundary includes synchronous host work and excludes time between suspension and resumption. The existing detailed observer changes dispatch eligibility for checked integer code. Turning that observer on for all apps would change the workload being studied. Add a separate optional timing sink at the run boundary. Enable it while there are authorized telemetry watchers. Use the existing detailed recorder only on explicit inspection.

A guest can call a host function that synchronously calls another guest. Time each outer interval exactly once. Use a shared synchronous stack per JavaScript realm because calls can re-enter a different session. A suspended promise is never an entry on this stack.

```text
on entry when timing is enabled:
    frame = { session, start: now(), nested: 0 }
    push frame
try:
    run the existing dispatch unchanged
finally:
    if a frame was opened:
        duration = now() - frame.start
        pop frame
        frame.session.activeMs += duration - frame.nested
        if a caller exists: caller.nested += duration
    restore existing runtime state
```

For example, if A is active for 8 ms including 3 ms in B, the table attributes 5 to A and 3 to B. These illustrative numbers are not benchmark results. Measure each resumed slice afresh. Use `ReactSession.tsx` and `profiling.ts` to understand existing activation and function-level views. Their inclusive durations should remain available for drilling down. Do not sum them into process time.

### Memory and audio

Separate shared storage from instance capacity. Count the byte length of each live program image once by artifact key in the desktop total. Show each owner the images it references, labelled shared where relevant. If an instance exports a `WebAssembly.Memory`, read its current `buffer.byteLength` at sample time through a small accessor on the linked session. Count a shared memory object once by identity. Keep the memory object inside the host. A module without a visible memory has no measured linear capacity. Never derive heap usage from JSON length.

In `workbench/workstation/instrument.ts`, `instruments()` already returns a voice's owner, liveness, bytes and statistics. Read `workbench/pulse/processor.worklet.mjs` to see where blocks, clipped samples, invalid samples and traps are counted. Extend the existing statistics callback to stamp receipt time and include the active revision in the snapshot. Only compare two distinct reports for the same revision. If a scope has stopped reporting, show the last receipt time and leave the rate unavailable. Reuse existing stats messages. Do not send one message per audio block or infer CPU load from the number of samples.

## 5. A compact snapshot contract

Add one field to the data already produced by `supervision.sample`. This is a proposed type sketch for the host, not a replacement for the existing watch protocol. Use plain structured-cloneable values. The first implementation needs no time-series database.

```ts
type Reading = {
  atMs: number
  imageBytes: number
  owners: OwnerRow[]
}
type OwnerRow = {
  owner: number | 'desktop'
  traffic: {
    attempts: number
    dispatches: number
    replies: number
    denied: number
    queueMs: number
    queueSamples: number
    rootMs: number
    rootSamples: number
    lastRequest?: number
  }
  sessions: SessionRow[]
}
type SessionRow = {
  id: number
  key: string
  imageBytes: number
  linearBytes?: number
  activeMs?: number
  calls: number
  integer: number
  bailouts: number
  operations: number
  crossings?: number
  preparation?: PreparationSummary
}
```

Use `PreparationSummary` for the cumulative phase totals and latest origin information described above. Boot preparations can use a separate summary on the desktop row. Link to existing instrument records by owner instead of serializing them a second time. Allocate a session ID at `startProgram` in `ReactSession.tsx`, where both program identity and `api.owner` are known. Attach the reader once after linking. Remove it in the same close path that calls `wasm.close()`. Background services use this same entry point through `background.ts`. No separate service collector is needed.

A broker owner and the session performing work may differ. In particular, `session.invoke` creates an inbound context for a service owner. Attribute each broker row to its recorded owner and execution to the owner of the running session. Join by request ancestry for explanation. Do not copy the service's elapsed time into the caller's active total.

For each paired sample compute `rate = (current - previous) * 1000 / elapsedMs`. Use actual sample timestamps even though the nominal refresh interval is 500 ms. Compute session deltas before grouping by owner so that closing one window cannot introduce a negative rate. Start a fresh baseline on subscribe, restart, newly visible session or changed voice revision. For a queue average divide the change in the delay sum by the change in its observation count. Display an em dash if there is no denominator.

The existing `watch` is privileged. Keep this additional field confined to it. Check the manifest in `apps/desktop-apps.ts` and the authorization in `runtime.ts`. The coding agent gets the narrower `telemetry.requests` view, which must continue to expose only the allowed request fields. The Performance tab requires no new application permission. Reference-count active watch subscribers at the host to turn timing on and off. Release that reference through the same disposer as the timer, including grant revocation. A second Inspector must never reset the first one's baseline.

## 6. Build the view around an investigation

```text
Performance   | Live | Last interval | Pause
PID   Application   Active ms/s   Calls/s   Requests/s   Image bytes
  >   Counter       ...           ...       ...          ...
      Music Player  ...           ...       ...          ...
      Inspector     ...           ...       ...          ...

Counter / session / program                       Open program
  Preparation    Origin   Shared   Lookup   Emit   Native   Link
  Execution      Integer calls   Bailouts   Operations   Imports
  Traffic        Outcomes   Mean queue   Root latency   Last request
  Storage        Image bytes   Linear capacity
  Audio          Revision   Blocks/s   Clips   Invalid   Traps
```

Use the existing process table style, numeric alignment and row selection. Keep expensive detail rendering scoped to the selected owner. Show the unit in the column header, put the latest origin beside the program, and distinguish cumulative counts from interval rates in the detail labels. Pin Inspector's own row with an explicit label so measuring a running Inspector does not hide its cost. On narrow windows keep the summary compact and put secondary columns in the detail view.

Use `trace(id)` to open Requests and `explore({ owner })` for Explorer. Reuse `paused` and the subscription cleanup in `Inspect.jsx`. On resume, discard the old rate baseline. The existing Clear bodies action should affect captured payloads alone. Changing capture state should not control timing or remove counters.

## 7. Implementation order and completion criteria

1. Start with `workbench/workstation/supervision.ts` and the broker fixture. Extract the shared filter, accumulate transition counts, expose the initial field and verify three attempts, two dispatches and one denial. Run the same fixture after discarding displayed history. Already recorded totals should remain.
2. Add the run timer in `workbench/ctk-js-wasm/session.ts` and its lifetime binding in `workbench/workstation/ReactSession.tsx`. Exercise nested synchronous calls, an exception and one suspended callback. Compare the disjoint totals against the outer interval. Check that integer dispatch remains available with only the summary open.
3. Connect `wasm.ts` and `instrument.ts`. Open Counter twice and compare the two session IDs, links and one shared image. Open a service, replace an audio program and close the owner. Check revision changes and cleanup in the next snapshot.
4. Render Performance in `apps/Inspect.jsx`. Open two Inspectors, pause one, follow a request from the other and revoke its watch grant. Confirm each disposer releases its own resources. With capture off, inspect the new field for payloads and confirm `telemetry.requests` has the same shape as before.
5. Measure cost with the same compiled workload and inputs in three conditions. Run with no watcher, with a subscriber consuming the snapshot without rendering, and with the tab visible. Save raw elapsed samples, call totals, image identity and browser build in this ticket. Report the difference attributable to collection separately from rendering. If collection changes dispatch counts for identical guest inputs, fix that discrepancy before interpreting timings.

The practical acceptance test is to answer three questions from one desktop session. Did opening Counter again emit code? Which process executed a service call? Was the player still rendering while its UI was idle? Every displayed answer must lead to the preparation record, request ID or instrument report from which it was derived.

## Later

- Persistent historical traces need a retention policy and are unnecessary for live process inspection.
- Worker execution timing needs measurements in each worker realm. Main-thread waits cannot substitute for them.
- Browser heap allocation and native CPU profiling belong in an explicit browser profiler integration.
- Audio deadline measurements require timing support in the rendering environment. Block counts alone cannot supply it.
