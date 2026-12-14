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

## Step 2. Compile browser values and typed arithmetic into one Wasm instance

The reference ABI described in `faf8b25` became a small compiler under `workbench/ctk-js-wasm/`. The module owns real branches, parameters and return values. Its imports invoke existing ign semantics at the exact site emitted by the compiler.

### Prompt Context

**User prompt (verbatim)** See Step 1.

**Assistant interpretation** Compile the JavaScript used by PatchOS applications to WebAssembly, including interactive callbacks, and preserve the evidence.

**Inferred user intent** Use the existing CTK compiler to produce real browser executables and make the compilation, performance and limitations reproducible.

**Commit (code)** Compiler checkpoint after `faf8b25`.

### What I did

Implemented shared site layout, typed imports, reverse-postorder block emission, Mid verification, optimization and Wasm emission. Embedded CTK's checked TJS leaf functions in the same module. Linked a fresh instance into a single runtime. Added `05-compile.mjs` and saved Counter's bytes.

### Why

Reference values and checked integers require different signatures. The CTK RuntimeModule extends ProgramBuilder, so a single binary and the existing code generator can express both.

### What worked

20 bundled programs produced 690 general exports covering 42,863 static operation sites. WebAssembly.Module accepted 417,457 bytes across the corpus. The 2,447-byte Counter image exercised every general export as well as f0's int32 specialization. Inputs 0 and 2147483647 produced 1 and 2147483648 respectively.

### What didn't work

`pnpm typecheck` initially reported `rtq/syntax.ts(225,21) ... not assignable to parameter of type 'never'`. CTK uses strict inference for an initially empty array. The workstation relaxes noImplicitAny. The compiler now has its own strict project and the common typecheck command runs both. Removed an impossible phi check after TypeScript identified ign's edges-only shape.

### What I learned

A shared instance can host both forms of a function. The check-based version has no general side effects. Its overflow trap can enter the generic Wasm export without replaying the setter.

### What was tricky to build

The value-to-site mapping must agree with profiling. The static numbering follows original block order while code generation uses reverse postorder. A nested invocation must restore the parent counter and fuel allowance.

### What warrants a second pair of eyes

Verify the numeric candidate filter against loops and direct calls. The host import must not dispatch a function body through the old interpreter.

### What should be done in the future

Test browser hooks, reentrancy, caught values, resumptions and shared-code isolation. Wire the compiler into the workstation in the next ticket.

### Code review instructions

Read `abi.ts` first, then `compile.ts` and `session.ts`. Run the saved census and inspect `sources/05-compile.json`. The artifact is `sources/counter.wasm`.

### Technical details

The caller still owns the browser object heap. JavaScript operations are typed imports, with a bound operation kind, a static site index and direct operand references. Code and counts are separate evidence. The census alone cannot establish dynamic coverage.

## Step 3. Execute two Counter roots in Chrome and resume a failing promise

The compiler checkpoint `a6b47c1` produced the same browser-compatible input for a Node scan and a Chrome harness. This step replaces the state fixture with actual React roots in a page that contains no desktop launcher.

### Prompt Context

**User prompt (verbatim)** See Step 1.

**Assistant interpretation** Compile the JavaScript used by PatchOS applications to WebAssembly, including interactive callbacks, and preserve the evidence.

**Inferred user intent** Use the existing CTK compiler to produce real browser executables and make the compilation, performance and limitations reproducible.

**Commit (code)** `a6b47c1` for the compiler, with the browser harness committed at this step.

### What I did

Built an esbuild browser bundle from `06-page.ts`. Created two runtimes sharing one compiled module and used Playwright to click the four buttons in the recorded order. Compiled a linked ES module with a generator, class, private field, rejected promise and successful follow-up await.

### Why

A state stub can verify callback calls but cannot demonstrate React's hook lifetime or rerender behavior. A whole JS application includes resumptions with no event listener on the stack.

### What worked

Chrome 138.0.7204.168 showed 2 and 0. The two instances invoked f0 twice and once. The async fixture returned 5. Spin exhausted its budget, and closing the instance prevented further calls. Both TypeScript projects passed.

### What didn't work

No additional harness failure. The first gate for a hypothetical proof by static coverage would have been inadequate. The harness now checks behavior and exact engine counters together.

### What I learned

The generator, module driver and promise resumption all use the same runtime invocation entry. The caller supplies the correct frame even when the original JS stack no longer exists.

### What was tricky to build

An elapsed browser interaction is not an execution-time benchmark. Kept the function counts and events, with latency comparisons reserved for the actual workstation host.

### What warrants a second pair of eyes

Review the host imports under `workbench/ctk-js-wasm/session.ts` and confirm the instance attached before either main or its first callback ran.

### What should be done in the future

Move compilation off the desktop thread and link the artifacts into the actual application start and profile paths.

### Code review instructions

Run the commands in `scripts/README.md`. Compare the [two captured instances](../sources/counter.png) to the counts in `sources/06-browser.json`.

### Technical details

Article evidence includes the pinned dependency revision, the exact 2,447-byte module, 20-program corpus report and Chrome version. The production desktop is unchanged at this milestone.

### Publication record

The application evidence is committed at `9a65d6b`. The full article [project report](02-project-report.md) and its illustrations were added to the vault under `Projects/2026/12/13/PROJECT REPORT - PATCHOS-033 - Compiling React callbacks to WebAssembly with CTK.md`. Git accepted the scoped push to main. The published commit is `e7d0665`. I checked the tree for the article and every linked illustration.

Docmgr initially reported missing frontmatter in scripts/README.md. I added the ticket metadata to the reproduction instructions and reran doctor.
