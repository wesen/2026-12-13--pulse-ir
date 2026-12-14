---
Title: Implementation diary
Ticket: PATCHOS-034
Status: active
Topics:
    - patchos
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Execution evidence for PATCHOS-034."
LastUpdated: 2026-12-13T20:51:02.576348484-05:00
WhatFor: ""
WhenToUse: ""
---

# Implementation diary

All paths are relative to the PatchOS repository unless noted.

## Step 1. Map ownership before changing execution

The React fixture is independent of the workstation. This step checks the actual browser primitives needed to connect them.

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

**Commit (code)** This design checkpoint

### What I did

Traced registry.launch, desktop.openWindow, ui.mount, startService, the policy worker and profiling. Saved the Chrome experiment in `scripts/01-boundary.cjs` and the output in `sources/01-boundary.json`. Uploaded the technical guide.

### Why

The same code can serve two windows while each owns a separate lexical environment. A compiled callback can run during unmount.

### What worked

The clone translated to main and Counter. React ran entered, cleaned up and after flush in order. The reMarkable CLI reported OK under `/ai/2026/12/13/PATCHOS-034`.

### What didn't work

The old close order would invalidate the instance before React could run effect disposal. The existing recorder substitutes a cloned interpreter module. Both require changes.

### What I learned

MessageChannel can carry CTK Program maps in this browser. The private runtime must build the original module independently.

### What was tricky to build

Services are registered synchronously, whereas native preparation is asynchronous. Prepare before the allocation step.

### What warrants a second pair of eyes

Check package identity after asynchronous launch and effect cleanup before revoking grants.

### What should be done in the future

Implement the worker, then use session hooks for recording and exercise the real desktop.

### Code review instructions

From workbench run `node ../ttmp/2026/12/13/PATCHOS-034--persistent-wasm-sessions-for-the-patchos-desktop/scripts/01-boundary.cjs /path/to/playwright` using Chrome. Review the sequence in the guide.

### Technical details

Single-file HTML, existing isolated workers, React flushSync and decoded CTK program structures.
