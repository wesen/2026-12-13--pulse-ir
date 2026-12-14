---
Title: Implementation diary
Ticket: PATCHOS-039
Status: active
Topics:
    - patchos
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Build a shareable description of host operations alongside Wasm, then mount checked applications by content key. Measure repeat and cold launch on the same five applications."
LastUpdated: 2026-12-13T23:43:24.626539493-05:00
WhatFor: ""
WhenToUse: ""
---

# Implementation diary

## Step 1: Measure the existing launch path

The launch path already consumed compiled Wasm on cache hits. Even so, a repeat Inspector window took 409.3 ms in this run. I traced two independent sources of work and scoped the implementation around them.

### Prompt Context

**User prompt (verbatim):**

> ok, create a docmgr ticket for 1 and 2. and another one for the typed frontend / IR to help compile typescript down. For each ticket, Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable.
>
>
> Then, implement the ticket 1 and 2. commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill)

**Scope clarification (verbatim):** "Implement optimizations 1 and 2, design the typed frontend for later"

**Assistant interpretation:** Prepare the runtime and registry design and then implement both optimizations.

**Inferred user intent:** Keep repeated large app launches cheap and preserve the ability to inspect what ran.

**Commit (code):** Design and measurements, base `96bd2db`.

### What I did

- Created PATCHOS-039 and its guide with docmgr.
- Retargeted the PATCHOS-036 launcher to disposable local file contexts, ran `scripts/01-launch.cjs` and recorded 100 samples in `sources/before.json`.
- Measured example operation attributes with `scripts/02-sites.cjs`.

### Why

The earlier work compiled the binary but the host still decoded bytecode and translated ign. The mount handler also compared whole programs as JSON.

### What worked

The launch probe opened and closed each of five apps in all four cache states. The upload reported `OK: uploaded PATCHOS-039 Precompiled host runtime images and executable registry.pdf -> /ai/2026/12/13/PATCHOS-039`.

### What didn't work

A lookup from workbench/workstation for `cat artifact.ts` returned `cat: artifact.ts: No such file or directory`. The artifact codec is in `workbench/ctk-js-wasm`.

### What I learned

A module starts running a generator in the constructor before the old link step. That first resume must see fresh host dispatch.

### What was tricky to build

Checked source, static site data and imported globals have three different lifetimes. I described their ownership separately and checked the existing slot invalidation logic.

### What warrants a second pair of eyes

Inspect function metadata and per-session generator cells, especially the first resume.

### What should be done in the future

Implement the CTK host boundary, then the image codec and registry. Repeat the identical measurement after the changes.

### Code review instructions

Read the guide and `sources/before.json`. Run the two scripts from workbench, passing a Playwright installation and a destination stem to the first.

### Technical details

20 programs contained 44,295 sites including 15,957 without attributes. The browser baseline distribution was 3,551,968 bytes.
