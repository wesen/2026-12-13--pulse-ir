---
Title: Implementation diary
Ticket: PATCHOS-035
Status: active
Topics:
    - patchos
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Execution evidence for PATCHOS-035."
LastUpdated: 2026-12-13T21:09:12.319353456-05:00
WhatFor: ""
WhenToUse: ""
---

# Implementation diary

All paths are relative to the PatchOS repository unless noted.

## Step 1. Measure what the emitter can actually explain

The first probe used the installed Counter source and selected its anonymous increment updater. It collected both paths from the real optimizer.

### Prompt Context

**User prompt (verbatim)**

> /goal do me proud.
>
>   ok, Create a new docmgr ticket + Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose
>   paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable.
>
>   Every time a new significant milestone/feature needs to be built as you go, create a new tickeet.
>
>   Then, implement, commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill)
>   after each ticket completed,  write a detailed project report for the obsidian vault as a deep dive technical analysis blog post using a textbook writing style (no analogies, see skill).
>   Commit and push the bsidian vault when done (go-go-parc vault).   › make sure to keep all scripts and other important data to retrace your steps / keep track of benchmarks as we go, so we don't forget that information

**Assistant interpretation** Compile the JavaScript used by PatchOS applications to WebAssembly, including interactive callbacks, and preserve the evidence.

**Inferred user intent** Use the existing CTK compiler to produce real browser executables and make the compilation, performance and limitations reproducible.

**Commit (code)** This ticket checkpoint

### What I did

Inspected CTK Tracer, instrText and emitModule. Saved `scripts/01-origins.cjs` and `sources/01-origins.json`. Uploaded the detailed guide to reMarkable.

### Why

The original Passes panel only changes a copy for inspection. It cannot describe emitted code.

### What worked

Bit-for-bit equality held between the two modules. The general Mid body had 16 events, with distinct input and simplify snapshots. The checked Mid body also changed at legalization.

### What didn't work

Synthetic operations such as local.get have no contributor in the trace. The checked arithmetic overflow logic also has unpositioned rows. Guessing an adjacent offset would lead to misleading jumps.

### What I learned

CTK already retains Mid contributors and a verified instruction formatter. Use them directly.

### What was tricky to build

The Tracer records timing over the module, while change events belong to individual functions.

### What warrants a second pair of eyes

Review the unit labels and ensure the selected body and downloaded artifact correspond.

### What should be done in the future

Wire the worker through existing trace authorities and add a dedicated compiler layout.

### Code review instructions

From workbench run `node ../ttmp/2026/12/13/PATCHOS-035--inspect-ctk-compiler-passes-and-measure-webassembly-execution/scripts/01-origins.cjs`. Check `identical` and the location for i32.add.

### Technical details

CTK browser package conditions, keepOrigins, Tracer and tk.instrument. The reMarkable CLI confirmed /ai/2026/12/13/PATCHOS-035.

## Step 2. Replay real compiler work and measure execution

The entry path and the inspection path now call one emitter. The instrumented path retains only the requested function variants. A browser fixture compares closures without mixing in component render time.

### Prompt Context

**User prompt (verbatim)** See Step 1.

**Assistant interpretation** Compile the JavaScript used by PatchOS applications to WebAssembly, including interactive callbacks, and preserve the evidence.

**Inferred user intent** Use the existing CTK compiler to produce real browser executables and make the compilation, performance and limitations reproducible.

**Commit (code)** This compiler checkpoint

### What I did

Added `inspectHosted`, reused `emitHosted` and the worker and tied replay to the resolved live, receipt and policy program. Kept only the latest replay per wire. Recorded `02-compare.cjs` with raw JSON.

### Why

Traces for all 690 original functions would impose work even on ordinary launches. Module-level replay retains program context and byte equality detects divergence.

### What worked

Both TypeScript targets passed. Chrome measured Counter medians of 4547, 1006 and 769 ns per closure call for interpreter, general Wasm and normal dispatch respectively. The property reader measured 4810 and 1196 ns. Every batch produced the expected checksum. The deliberate overflow triggered exactly one checked bailout.

### What didn't work

The object reader has no integer variant. Counter timing varied from 30.6 to 53.6 ms for checked runs, so precision and application-level speedup claims would be unwarranted.

### What I learned

Excluding only i32 exports in the test module makes general execution measurable without observer overhead or a second production dispatcher.

### What was tricky to build

Warm compiler timings describe a replay. They cannot be silently combined with application preparation or browser execution measurements.

### What warrants a second pair of eyes

Check the private receipt lookup before and after replay, matching bytes on prepared programs, and the use of structuredClone before returning results.

### What should be done in the future

Connect the dock, verify emitted instructions against source and retain a browser download.

### Code review instructions

Read `ctk-js-wasm/inspect.ts`, `workstation/wasm.ts` and `trace-service.ts`. Run `node ../ttmp/2026/12/13/PATCHOS-035--inspect-ctk-compiler-passes-and-measure-webassembly-execution/scripts/02-compare.cjs /path/to/playwright` from workbench.

### Technical details

Chrome 138.0.7204.168. An observed 0.1 ms tick led to a nominal 20 ms calibration target for a 1% rounding budget. The runs rotate each implementation through every order position. Raw samples and total invocations including calibration are in sources/02-compare.json.
