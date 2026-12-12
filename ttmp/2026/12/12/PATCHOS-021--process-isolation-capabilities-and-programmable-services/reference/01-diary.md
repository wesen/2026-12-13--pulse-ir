---
Title: Diary
Ticket: PATCHOS-021
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T16:37:26.986718613-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Plan Process isolation capabilities and programmable services

Wrote the intern implementation guide and identified ownership changes.

### Prompt Context

**User prompt** “Ok, craet e anew ticket for that, and Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable.

The document is detailed, the design is to the point, straight, effective, elegant, composable.

Then implement, ccommit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill)

Then write a vault report.

Then, the next ticket is all aboutm aking this fully OS like so we remove the last shortcuts. Same process.”

“do counter, inventory, and all that in the first ticket, like, be a bit more ambitious”

**Assistant interpretation** Plan Process isolation capabilities and programmable services.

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

## Step 2. Execute each model in a dedicated worker

Counter, Inventory and Synth ran concurrently with three live model workers.

### Prompt Context

**User prompt** See PATCHOS-020 Step 1.

**Assistant interpretation** Execute each model in a dedicated worker.

**Inferred user intent** Make each ownership boundary directly observable.

**Commit (code)** 90424ad

### What I did

Added model-compiler.worker.ts and process.ts. Each worker returns a presentation and staged effect descriptions over the existing MessageChannel request. Added process controls, CTK analysis, workflow and hypertext delegation.

### Why

The process must be independently stoppable and the grant owner must be selected by the host.

### What worked

The CTK probe built a read/add graph with the shared acyclicTypedSSA pass. Offline Chrome reported 3 workers, then 2 after termination of a playing synth, then 0 after closing both remaining package windows.

### What didn't work

Type inference gave never[] for default graph inputs and the message port tuple was mutable. Explicit input and MessageEvent annotations fixed both.

### What I learned

The CTK module verified successfully but the probe did not expose a functions.length field. Keep inspection nodes from the builder.

### What was tricky to build

A continuation must inherit the original host context. The worker returns an effect ID, never an owner or a usable grant.

### What warrants a second pair of eyes

Check cancellation during program mount and mutable browser-owned adapter resources.

### What should be done in the future

Bind subscriptions and surfaces to grant revocation.

### Code review instructions

Read desktop.ts then process.ts then model-compiler.worker.ts. Compare analysis.ts with pulse/src/ctk-validation.mjs.

### Technical details

The first worker build was 1,436,855 bytes. The preceding suite still ended on 189 events, 61 captured bodies and zero pending requests.
