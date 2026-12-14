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

## Step 2: Rebase CTK and prepare live bindings before instantiation

The local submodule tracks another local checkout. I fetched upstream GitHub main directly and advanced the new local branch by 96 commits. The host runtime and JS linker files did not change in the upstream range. I rebuilt and remeasured anyway, then extended the shared JS host boundary.

### Prompt Context

**User prompt (verbatim):** See Step 1.

**Assistant interpretation:** Also apply the user's additional instruction “rebase compiler-toolkit to main, btw” before implementing the shared runtime.

**Inferred user intent:** Base reusable execution changes on the currently merged compiler.

**Commit (code):** `43d6415` — compiler pin at `4fa6c85`. CTK `127d515` — js: link prepared module declarations against a per-session host dispatcher.

### What I did

- Ran `git -C compiler-toolkit fetch https://github.com/go-go-golems/compiler-toolkit.git main` and `git -C compiler-toolkit rebase FETCH_HEAD` on `patchos/host-runtime-images`.
- Added `HostCode`, extracted `prepareModules` and reused CTK's existing module linker. The new browser fixture exercises the first generator resume and two independent live bindings.
- Ran `npm ci --offline --ignore-scripts --no-audit --no-fund` in CTK. Preserved the local branch in `sources/ctk-host.bundle` using `git bundle create` and verified it.

### Why

An app service and a React module both need live imports. Keeping the linker in the compiler avoids synthesizing fake IR and duplicating namespace or generator behavior.

### What worked

`cd compiler-toolkit/apps/js && node --conditions=ctk-source --test test/browser.test.ts` passed. The local narrowed checkpoint `npm run -s gate -- checkpoint --base 4fa6c85 --here --suites typecheck/apps/js` passed. Full native compiler CI was outside this launch experiment.

### What didn't work

`git diff --cached --check` flagged `trailing whitespace` after the diary prompt label. I stripped that blank. An initial tmux wrapper yielded `zsh:1: unmatched '` and was corrected. `npm run -s gate -- plan test --base 4fa6c85` initially reported `error: unable to create temporary file: Read-only file system`. I ran the planner and gate with writable Git metadata.

### What I learned

Both baseline builds were 3,551,968 bytes. Timings vary substantially on the same machine. Use `rebased.json` as the comparison base and retain `before.json` for context.

### What was tricky to build

The existing runtime accepted only a graph. Its new generic type preserves the graph for ordinary CTK consumers and accepts a lookup and dispatcher for compiled programs. No runtime object is reused across launches.

### What warrants a second pair of eyes

Review `HostRuntime.newClosure` and `ModuleSession`. All declarations are supplied by the host, never copied from a mount request.

### What should be done in the future

Publish the CTK branch before sharing the parent gitlink externally. The verified bundle contains the exact local commit for offline recovery.

### Code review instructions

Against a CTK checkout containing `4fa6c85`, run `git -C compiler-toolkit fetch ../ttmp/2026/12/13/PATCHOS-039--precompiled-host-runtime-images-and-executable-registry/sources/ctk-host.bundle refs/heads/patchos/host-runtime-images`. Inspect `git -C compiler-toolkit diff 4fa6c85..127d515`.

### Technical details

The test dispatcher records calls to each module root before `session.run()`. Two opens then return 1, 2 and 1 from a pair of independent namespaces.

## Step 3: Ship runtime descriptors and move compiler IR out of launch

I compiled a compact table alongside the existing Wasm binary. The image records a site's static attributes, while individual sessions own the runtime, dispatch, closure variables and profiling state. The existing compiler graph cache is now consulted only on inspection.

### Prompt Context

**User prompt (verbatim):** See Step 1.

**Assistant interpretation:** Remove launch translation from both windows and services while retaining existing instrumentation.

**Inferred user intent:** Make opening a second large application inexpensive without losing JS semantics or diagnostics.

**Commit (code):** `fb2487b` — feat(patchos): start hosted Wasm from reusable operation tables and CTK module plans.

### What I did

- In `ctk-js-wasm/abi.ts` and `compile.ts` used the same traversal for import signatures, site constants, span boundaries and closure metadata.
- In `session.ts` moved dispatch into a private per-instance function and resolved evaluators through `Ign.opNamed`. Restored the previous function's site base when a nested call returns.
- Stored a checksummed descriptor as a separate compressed asset and in the installed IndexedDB record. Updated scheduler, profiling, Performance and ReactSession.

### Why

Eagerly reading every table during boot would move work into the launcher. The per-key host asset is read with the selected binary. Per-function site spans avoid one stored index per operation.

### What worked

`pnpm typecheck` and `pnpm check:workstation` passed. The isolated image-stage measurement is `sources/images.json`. Repeat launches of Files, Coding Agent and System Inspector took 7.1, 20.6 and 101.1 ms respectively. All four modes had the expected worker counts.

### What didn't work

The first `pnpm typecheck` after updating CTK reported `workstation/ReactSession.tsx(153,5): error TS2322: Type 'HostRuntime<HostModule>' is not assignable`. I removed the consumer's graph assumption. A later run exposed `ctk-js-wasm/abi.ts(63,20): error TS2345` with `not assignable to parameter of type 'never'`. I typed the function header array against HostCode.lookup. An edit helper initially returned `ctk-js-wasm/abi.ts missing import type { HostRuntime }` because a zsh loop used its special path variable. Renaming the variable fixed the helper.

### What I learned

Fused boolean branches need the to_boolean evaluator and two metered sites. The remaining imports select a known evaluator by signature.

### What was tricky to build

The handler can call a closure that enters another function before returning. Saving only the fuel and current counters would charge later steps to the wrong local index. The nested dispatcher restores all three.

### What warrants a second pair of eyes

Review the cold module plan verification and the per-key descriptor digest. The JS program stays in its checked package for on-demand reconstruction.

### What should be done in the future

Compare the same build with compact mount envelopes. Preserve all sample files.

### Code review instructions

Follow `layout` into `linkHosted`. Confirm the branch test records a hit on add and none on sub in `workstation/check.ts`, without requesting the original graph until inspection.

### Technical details

The image-only HTML was 3,721,062 bytes. The ABI is `hosted/3`. Every reopen makes a new WebAssembly.Instance, even when a browser module is already prepared.
