---
Title: Design diary
Ticket: PATCHOS-037
Status: active
Topics:
    - patchos
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Count host imports and measure a branch rewrite"
LastUpdated: 2026-12-13T21:40:32.317040029-05:00
WhatFor: ""
WhenToUse: ""
---

# Design diary

## Step 1: Count host imports and measure a branch rewrite

I compared two emissions of the same selector. The trial moved branch metering inside the truth import, then I counted adjacent tests across the desktop examples. These experiments separate a demonstrated call reduction from the proposed specialization.

### Prompt Context

**User prompt (verbatim):** "Ok, make a ticket for 1-3, one for 4 and one for 5. Create a design doc for each. For each: Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable."

**Assistant interpretation:** Give item 4 a standalone runtime optimization ticket with a narrow first change and reproducible evidence.

**Inferred user intent:** Make the next compiler decision using actual application structure and dynamic import traffic without losing explanations in the program explorer.

**Commit (code):** Inspected PatchOS `178cff0` and compiler-toolkit `1a6f87b`. This step adds design material and ticket experiments only.

### What I did

- Bundled the hosted compiler in memory with esbuild. Counted import entries through a temporary instance wrapper, collected the two execution paths and inspected the emitter origins. Enumerated translated example functions separately.
- Wrote [Reducing host calls in compiled PatchOS programs](../design-doc/01-reducing-host-calls-in-compiled-patchos-programs.md) and related the source files in docmgr.
- Uploaded the guide with `remarquee upload bundle`. The CLI confirmed delivery to the cloud folder below.

### Why

Counting static instructions alone cannot tell us which imports execute. Dynamic counts on one fixture alone cannot tell us whether the compiler pattern occurs in the application catalog.

### What worked

The two results remained 7 and 3. Both versions visited the same 14 metered sites in order. Imports fell from 24 to 22 and the module shrank from 665 to 654 bytes. The catalog contained 1,446 candidate pairs among 3,089 branches across 690 functions.

### What didn't work

No probe failure observed. The instrumented fixture cannot establish a time saving. Static candidates are not a measure of dynamic coverage.

### What I learned

The branch can retain its operation charge even when the standalone step import disappears. CTK can associate both original values with emitted instructions.

### What was tricky to build

The standalone branch step must be removed exactly when the replacement import supplies it. The trial changes the import signature and caller together in memory. Preserve order, source contributors and both charges in the proposed two-site specialization.

### What warrants a second pair of eyes

Review use counts, block adjacency, exception behavior, the CTK evaluator and the ABI change that must invalidate old images. Confirm the textual substitutions in the fixture still match when changing compiler revisions.

### What should be done in the future

Implement the guarded lowering, compare generated artifacts and run equivalent cold and warmed workloads without the counting wrappers.

### Code review instructions

Compare `workbench/ctk-js-wasm/compile.ts` with `session.ts`. Inspect the two visit arrays and origin list before comparing totals. Run from the repository root. The scripts refresh the JSON under this ticket.

```sh
cd workbench
node ../ttmp/2026/12/13/PATCHOS-037--optimize-the-hosted-ctk-javascript-runtime/scripts/01-probe.cjs
node ../ttmp/2026/12/13/PATCHOS-037--optimize-the-hosted-ctk-javascript-runtime/scripts/02-census.cjs
```

### Technical details

The changed call takes an i32 site and an externref value and returns i32. There were two fewer `host.step` imports and both truth calls remained. The proposed combined test and branch is still future work.

[Probe](../scripts/01-probe.cjs) · [Raw evidence](../sources/01-probe.json) · [Census](../scripts/02-census.cjs) · [Counts](../sources/02-census.json)

```text
OK: uploaded PATCHOS-037 Optimize the hosted CTK JavaScript runtime.pdf -> /ai/2026/12/13/PATCHOS-037
```
