---
Title: Implementation diary
Ticket: PATCHOS-033
Status: active
Topics:
    - patchos
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Investigation, implementation, failures and measurements for the browser Wasm compiler."
LastUpdated: 2026-12-13T20:37:34.642067787-05:00
WhatFor: ""
WhenToUse: ""
---

# Implementation diary

All commands use the repository root unless the step specifies another directory.

## Step 1. Separate integer eligibility from browser program coverage

The immediate question was “couldwe use ctk and all the new work done on the JS compiler to compile to wasm for all our JS needs?” Counter provides a small observable case. A handler that writes to React state cannot be restarted safely after a speculative trap.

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

**Commit (code)** Design checkpoint from PatchOS `511446e` and compiler-toolkit `1a6f87b`.

### What I did

Created PATCHOS-033. Reconstructed the original Census and Counter probes. Added the browser-targeted Mid reference call and checked addition. Wrote the intern guide and uploaded it to `/ai/2026/12/13/PATCHOS-033`.

### Why

The original JS tier assumes calls can be declined or restarted. General application callbacks have effects and captured values. They need a different host ABI while retaining CTK's compiled control flow.

### What worked

`sources/01-census.txt` shows 9 of 690 functions. `sources/02-counter.txt` shows a single int32 call. The reference module preserved the same callback object in 83 bytes. Checked arithmetic returned 42 from a 192-byte module. The upload printed `OK: uploaded PATCHOS-033 Compiling CTK JavaScript to browser WebAssembly.pdf`.

### What didn't work

The original tier rejected both click handlers because they read outer variables. The submodule lacked the npm workspace dependencies of the Node native entry. The installed workspace at d80413c had the same JS, backend, toolkit and Mid source trees, checked with a scoped git diff. All browser probes use the pin.

### What I learned

`HostRuntime.newClosure` builds the call argument list and invokes the module for both regular and resumable calls. The host has already solved identity and activation handling.

### What was tricky to build

Whole-program WASI artifacts and an in-browser React application have different object ownership. Passing a private heap address cannot convey the identity of the existing setter.

### What warrants a second pair of eyes

Check every retry for effects. Compare compiled loop limits with the reference fuel mechanism. Ensure the browser artifact cannot inject arbitrary imports.

### What should be done in the future

Follow the compiler ticket with explicit desktop execution and inspection tickets. Retain one report per completed ticket.

### Code review instructions

Read `scripts/README.md` and compare the stored results. Review the branch and block parameter mapping in `compiler-toolkit/apps/js/src/lower.ts`.

### Technical details

The archive includes the original application census, the original refusal strings, the callback fixture and all probe sources. These are static or functional observations. They are not speed comparisons.
