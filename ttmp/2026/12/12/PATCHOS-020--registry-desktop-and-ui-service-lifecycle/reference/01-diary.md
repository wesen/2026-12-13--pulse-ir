---
Title: Diary
Ticket: PATCHOS-020
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T16:37:24.47356962-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Plan Registry desktop and UI service lifecycle

Wrote the intern implementation guide and identified ownership changes.

### Prompt Context

**User prompt** “Ok, craet e anew ticket for that, and Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable.

The document is detailed, the design is to the point, straight, effective, elegant, composable.

Then implement, ccommit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill)

Then write a vault report.

Then, the next ticket is all aboutm aking this fully OS like so we remove the last shortcuts. Same process.”

“do counter, inventory, and all that in the first ticket, like, be a bit more ambitious”

**Assistant interpretation** Plan Registry desktop and UI service lifecycle.

**Inferred user intent** Make each ownership boundary directly observable.

**Commit (code)** Baseline 2348ad7.

### What I did

Compared the service inventory in §2.2 to main.tsx, runtime.ts and the shared kernel.

### Why

The existing desktop can already display IR but local execution is invisible to the broker.

### What worked

The baseline Chrome test inspected Counter at 1 and 2 and read the native renderer source.

### What didn't work

A package lookup alone cannot identify the mounted revision.

### What I learned

Separate a process from its windows and trace only real broker operations.

### What was tricky to build

Keep interactive inputs stable as calls become asynchronous.

### What warrants a second pair of eyes

Review cross-owner rights, cancellation and late replies.

### What should be done in the future

Implement and document the measured path.

### Code review instructions

Read design-doc/01 first and follow its file references.

### Technical details

Supported apps include all four SDK packages and all catalog windows.

## Step 2. Route the entire launcher through services

The four package examples and the trusted desktop now share one launch and release path.

### Prompt Context

**User prompt** See PATCHOS-020 Step 1.

**Assistant interpretation** Route the entire launcher through services.

**Inferred user intent** Make each ownership boundary directly observable.

**Commit (code)** 7ba9d35

### What I did

Added desktop.ts and presentation.ts. Separated View evaluation from React, routed UI events through per-owner grants and retained the parent request through deferred effects.

### Why

The trace needs to identify the actual window allocation, mounted program and handler behind a file write or compilation.

### What worked

Offline Chrome opened independent counters, restored Inventory, selected Cross and Pictures, played Synth and closed Files. The final capture held 189 events and 61 bodies. Typecheck, pack and check:workstation passed.

### What didn't work

Fast typing produced Phase ce instead of Phase cable. An earlier reply replaced newer editing state.

### What I learned

An input needs to retain its draft until the latest issued change settles. View.tsx now does that.

### What was tricky to build

The shell must own mount and the application must own event. Granting both to the shell breaks effect attribution.

### What warrants a second pair of eyes

Inspect cancellation while opening multiple models and late event replies after close.

### What should be done in the future

Move the presentation session to worker execution in PATCHOS-021.

### Code review instructions

Follow registry.launch in desktop.ts, then presentation.ts, runtime.ts and View.tsx. Run scripts/01-browser.cjs with the Playwright module path from repository root.

### Technical details

The packed build measured 1,396,460 bytes. ![Launch](../sources/screenshots/020-launch.png)

![Inventory](../sources/screenshots/020-inventory.png)

![Save](../sources/screenshots/020-save.png)

![Synth](../sources/screenshots/020-synth.png)

![Cleanup](../sources/screenshots/020-cleanup.png)

## Step 3. Publish the illustrated lifecycle report

Published the trace walkthrough with five tracked images in go-go-parc.

### Prompt Context

**User prompt** See PATCHOS-020 Step 1.

**Assistant interpretation** Publish the illustrated lifecycle report.

**Inferred user intent** Make each ownership boundary directly observable.

**Commit (code)** vault e45bc3a

### What I did

Wrote the ticket report and corresponding project note.

### Why

Provide a repeatable investigation of causality and ownership.

### What worked

The vault push advanced main from 6190c71 to e45bc3a.

### What didn't work

No push failure.

### What I learned

Explicitly staging each referenced PNG keeps assets in the same commit.

### What was tricky to build

Ticket and vault have different relative paths.

### What warrants a second pair of eyes

Review the published asset URLs after indexing.

### What should be done in the future

Repeat the workload against isolated model execution.

### Code review instructions

Compare design-doc/02 with the five captures under sources/screenshots.

### Technical details

The report distinguishes logical service calls from physical execution isolation.
