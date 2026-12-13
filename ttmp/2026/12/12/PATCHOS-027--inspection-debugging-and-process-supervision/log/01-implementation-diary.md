---
Title: Implementation diary
Ticket: PATCHOS-027
Status: active
Topics:
    - patchos
DocType: log
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Investigation, decisions and evidence for PATCHOS-027"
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
