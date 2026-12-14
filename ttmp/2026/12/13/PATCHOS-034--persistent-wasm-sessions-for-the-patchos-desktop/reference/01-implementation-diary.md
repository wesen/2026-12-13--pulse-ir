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

## Step 2. Link each verified package and keep the same executor during recording

The desktop now activates compiled functions in windows, service methods and simulations. The program wire format and broker permissions stay in place.

### Prompt Context

**User prompt (verbatim)** See Step 1.

**Assistant interpretation** Compile the JavaScript used by PatchOS applications to WebAssembly, including interactive callbacks, and preserve the evidence.

**Inferred user intent** Use the existing CTK compiler to produce real browser executables and make the compilation, performance and limitations reproducible.

**Commit (code)** This implementation checkpoint

### What I did

Implemented `prepareWasm` with a shared promise per wire, a worker and an instance per owner. Added session hooks, per-function counters, observer-based profiling, a compiler source listing, status labels and synchronous unmount. Connected scheduler JS and generated policies through the same linker.

### Why

The repeated launch cost should be a new instance and runtime. The lifecycle must cover closures, service calls and promise settlement, including after close.

### What worked

The standalone page built at 2,566,214 bytes. Both TypeScript projects passed. The Node check linked all 20 JS fixtures, including 151 functions in Inspector, exercised branches across start/stop and confirmed a closed activation did not run after its promise settled.

### What didn't work

The first check bundled the Node resolver of `rtq/sources.ts` into CJS. Node reported `TypeError: Invalid URL` for `../../runtime/` because import.meta was empty. Switching the check bundle to browser resolution and explicit CJS used the same CTK entry as production. The first Chrome service trace reported `Error: Request timeout` on Inspector launch. See `sources/04-first-timeout.txt`.

### What I learned

`scripts/07-cost.cjs` recorded 1034.9 ms translation, 438.5 ms lowering, 572.9 ms optimization and 988.7 ms emission for the revised Inspector. WebAssembly.compile took only 6.6 ms in that observation. Browser timings vary with competing work.

### What was tricky to build

The caller still has to translate the program to bind live objects. Used the existing kernel holdDeadline facility only while awaiting preparation. The compiler worker retains its independent RPC timeout. Callers check their own cancellation.

### What warrants a second pair of eyes

Review `wasm.ts` and `desktop.ts` together. Ensure only a checked wire can be compiled. Review the conditional Wasm permission limited to the opaque policy frame.

### What should be done in the future

Verify the service and simulation probes with the new lifetime, then expose compiler snapshots separately.

### Code review instructions

Run `pnpm workstation && pnpm typecheck && pnpm check:workstation` from workbench. Inspect the two path-specific assertions around the revived activation and recorder.

### Technical details

The new .run hook receives CTK arguments and counts entries including resumes. Closing prevents a pending activation from executing more guest code while preserving a closed-session error for direct calls. The recorder observes metered operations through the same Wasm instance.

## Step 3. Exercise the complete standalone desktop

The previously failing service trace now completes. The final simulation also shows the native byte size and selector entries directly in the plan.

### Prompt Context

**User prompt (verbatim)** See Step 1.

**Assistant interpretation** Compile the JavaScript used by PatchOS applications to WebAssembly, including interactive callbacks, and preserve the evidence.

**Inferred user intent** Use the existing CTK compiler to produce real browser executables and make the compilation, performance and limitations reproducible.

**Commit (code)** 28d60f3 plus this evidence and cold boot refinement

### What I did

Reused the browser workflows from PATCHOS-031 and 032 in this ticket. Added an independent module and instance observer and verified a saved file after reload. Attached annotated logs and screenshots under sources. Added a dedicated retry for a shipped builder timing out in the parallel cold batch.

### Why

The received IR and the title bar are insufficient proof of actual execution. WebAssembly module observation and calls from applications test the two sides separately.

### What worked

Counter reused one 2447-byte module for two instances. Inventory prepared 11961 bytes and loaded the third item after restart. The recorded Pictures service made files.list request 40 under 39, resumed and paused at line 9 on the next call. Service Lab reported 1053 bytes and three selector calls. Agent used scripted model output and its actual eval tool.

### What didn't work

The first Inventory script stopped at the normal workspace access prompt. It now grants access in the temporary test profile. One otherwise successful simulation run logged `Error: Cancelled or timed out` during boot. The pre-change log is 05-boot-contention.txt. After the builder retry change the final simulation reported all twenty launcher entries and completed without the console error.

### What I learned

A caller can measure preparation time from the Inspector footer, while the cost fixture excludes loading, startup and host binding. Raw click latencies in 02-desktop.json include Playwright waiting for readiness.

### What was tricky to build

Chrome runs use temporary profiles and run sequentially. The original concurrent package loading remains useful, but an overloaded host may leave a package out unless retried independently.

### What warrants a second pair of eyes

Review the one additional attempt for timed-out bundled builds in main.tsx. Confirm the scheduler's worker exception applies only to WebAssembly in the policy frame.

### What should be done in the future

Compare the checked and general paths in the compiler explorer ticket.

### Code review instructions

Use Node with the full Playwright module path as the first argument. Run scripts 01 and 07 from workbench, scripts 02–06 from repository root. Script 06 provides a fake model so the test spends no tokens.

### Technical details

Chrome 138.0.7204.168, final standalone file 2,566,574 bytes. Original browser captures of Counter and Coding Agent precede the extra status fields. Service and simulation screenshots use the revised Inspector and Service Lab.

### Publication record

The application evidence is committed at `9adee31`. The full article [project report](02-project-report.md) and its illustrations were added to the vault under `Projects/2026/12/13/PROJECT REPORT - PATCHOS-034 - Running PatchOS applications and services in WebAssembly.md`. Git accepted the scoped push to main. The published commit is `bb0ebed`. I checked the tree for the article and every linked illustration.
