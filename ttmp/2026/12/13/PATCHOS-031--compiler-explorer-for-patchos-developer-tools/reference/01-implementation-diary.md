---
Title: Implementation diary
Ticket: PATCHOS-031
Status: active
Topics:
    - patchos
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Investigation notes for the CTK developer tools integration."
LastUpdated: 2026-12-13T19:32:30.170127199-05:00
WhatFor: ""
WhenToUse: ""
---

# Implementation diary

Reproduction evidence, design changes and review instructions for PATCHOS-031.

## Step 1. Use the CTK interpreter to test an instrumented clone

I traced Counter from its outer builder to the session interpreter. I wanted to test the hardest assumption before writing the implementation guide. An existing closure must obey a change in the runtime module without losing its context.

### Prompt Context

**User prompt (verbatim)**

> for the integration of the workbench for dev tools: Ok, crate a new docmgr ticket and Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable.
>
>
> Then implement, commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill). Then  write a detailed project report for the obsidian vault as a deep dive technical analysis blog post using a textbook writing style (no analogies, see skill).
>  Commit and push the bsidian vault when done (go-go-parc vault).

**Assistant interpretation** Integrate the workbench into the tools that compile and run PatchOS applications.

**Inferred user intent** Make it possible to explain a running application from source through interpreter activity, then publish reproducible technical guidance.

**Commit (code)** Guide and probe in this checkpoint, based on `294b1e0` and toolkit `1a6f87b`.

### What I did

Opened PATCHOS-031, read the JS translation and interpreter paths and built `scripts/01-probe.mjs`. Related the probe and implementation sources to the design document.

### Why

Execution counters for a function cannot identify which branch it took. Inserting CTK operations lets us observe those branches without implementing an interpreter.

### What worked

The probe produced `profile 3 5 restored 4 5` and a five-addition diff. `docmgr doctor --ticket PATCHOS-031 --stale-after 30` passed. `remarquee upload bundle` returned `OK: uploaded PATCHOS-031 Compiler Explorer.pdf -> /ai/2026/12/13/PATCHOS-031`.

### What didn't work

`docmgr doc add --ticket PATCHOS-031 --doc-type reference --title "Implementation diary" --dir log` reported `unknown flag: --dir`. Used the default reference location. Running the probe via `node --input-type=module` first reported `TypeError: patch_hit.index is int, got null` on a resultless operation. Sequential indices fixed it. An extra empty stage then gave `TypeError: Invalid value used as weak map key` from compare. Removed it because CTK supplies the input snapshot.

### What I learned

The public browser compiler already has the required translation. The workbench supplies before and after identity matching within a single compilation.

### What was tricky to build

The interpreter skips arg and phi. Charging hits for these would falsify execution counts. A second operation for each charged instruction requires twice the fuel.

### What warrants a second pair of eyes

Check shared op registration and per-runtime recorder lifetime. Confirm that recording never writes a changed package.

### What should be done in the future

Implement the same insertion pass for static inspection and live recording.

### Code review instructions

Read the guide and run `cd workbench && node --input-type=module < ../ttmp/2026/12/13/PATCHOS-031--compiler-explorer-for-patchos-developer-tools/scripts/01-probe.mjs` from the repository root.

### Technical details

Used Node 24.18.0 and browser-source esbuild conditions. The probe changes only its own in-memory module. The receipt proves cloud delivery.

## Step 2. Build the trace projection and recorder

I implemented the same CTK transformation for the preview of a profiling pass and for recording a live session. The profile is separate from the package and from the module used by normal execution. A caller only sees serializable rows.

### Prompt Context

**User prompt (verbatim)** See Step 1.

**Assistant interpretation** Integrate the workbench into the tools that compile and run PatchOS applications.

**Inferred user intent** Make it possible to explain a running application from source through interpreter activity, then publish reproducible technical guidance.

**Commit (code)** `4e48587` records the design. Service files are part of this checkpoint.

### What I did

Added `trace.ts`, `profiling.ts` and `trace-service.ts`. Registered the service alongside the debugger in supervision. Connected successful builds, process disposal, grant revocation and the request callback. Kept trace payloads out of capture.

### Why

A build is selected by the broker request number plus its owner. A profile must instead name a particular running owner, even if several owners have the same app ID. Sharing a cache by app name would mix revisions or instances.

### What worked

`cd workbench && pnpm check:workstation && pnpm typecheck` passed. Counter and Terminal snapshot tests checked opcode locations, CTK identity matching and a denied cross-owner lookup. Counter also resolved an updater with two add operands.

### What didn't work

`cd workbench && pnpm typecheck` first reported `TS2367` for comparing the narrower ign kind union with phi, then `TS2345` for `string | 0` and `string | false`. Used membership in the skipped-kind list and an explicit undefined branch for the optional source selection.

### What I learned

A switch of HostRuntime.module acts on existing callbacks. Workbench instrumentation tracks identity within the copy. The two measurements answer different questions.

### What was tricky to build

The source ID for a probe is the ordinal in its function. To join a hit to a listing, also count the snapshot header and each block label. Runtime execution temporarily changes only the target module and fuel. Function-entry timing restores the parent site in finally.

### What warrants a second pair of eyes

Review two processes with one app ID, late build replies, stopping at a debugger suspension and cleanup if the inspector dies. Browser runtime verification follows the UI work.

### What should be done in the future

Verify the UI can follow the updater, show entry counts, navigate requests and display an agent-built change.

### Code review instructions

Start at `rememberBuild`, `builtTrace` and `registerTraces`. Follow `instrument` into `profileSession`. Tests live in the existing `workstation/check.ts` example loop.

### Technical details

The recorder binds its counters through a weak map keyed by the interpreter. An extra hit doubles the charged work per original interpreter operation. The private clone runs with exactly double the original fuel. The event history uses the existing byte and count budgets.
