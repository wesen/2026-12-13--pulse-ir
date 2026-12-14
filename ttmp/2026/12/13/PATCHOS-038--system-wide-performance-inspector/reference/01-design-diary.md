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
RelatedFiles: []
ExternalSources: []
Summary: "Measure broker phases and define process attribution"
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
