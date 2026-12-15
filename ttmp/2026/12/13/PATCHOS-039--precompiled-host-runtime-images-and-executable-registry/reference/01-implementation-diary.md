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

## Step 4: Resolve a window's registered executable and retrieve a captured program by request

I replaced the mounted executable copy with a content key and associated each checked program with a weakly held shared preparation. A capture retains the original checked view independently of the request. The periodic telemetry snapshot now contains only its identifying metadata. After closing both Counter windows I could still navigate from a selected request to the exact updater.

### Prompt Context

**User prompt (verbatim):** See Step 1.

**Assistant interpretation:** Implement the second launch optimization and keep request inspection meaningful.

**Inferred user intent:** Keep code out of the mount envelope, preserve isolation and make the actual transport visible.

**Commit (code):** `8fd91d1` — feat(patchos): mount checked executables by content key and resolve captured IR on demand.

### What I did

- Added lazy digest registration to `wasm.ts`. Installed, shipped and temporary preview bindings have different persistence rules. A failed job clears its own promise. A stale wire retains its checked version while it lives.
- Added the UI grant and scoped key checks in `desktop.ts`. Broker structured cloning is unchanged. The input now contains `id`, `program` and `executableKey`.
- Added `telemetry.mounted` to the Inspector's rights. Bounded capture stores charge the retained view's size, evict it with the record and clone only on an explicit read.
- Extended `check.ts` with equal-content preview, replacement, mismatched key and descriptor corruption checks. Exercised real artifact serialization for all 20 apps.

### Why

A request can identify a program without having authority to launch it. The server selects the checked package from the window before comparing the key. A live inspector can therefore distinguish actual input from the resolved code.

### What worked

Both workstation commands passed. `scripts/03-mount.cjs` observed three 115-byte inputs, two distinct keys, Counter values 1 and 0, and `AddSmi` after both closes. The registry-only difference on repeat launches is recorded in the ticket index.

### What didn't work

The initial `node ../ttmp/2026/12/13/PATCHOS-039--precompiled-host-runtime-images-and-executable-registry/scripts/03-mount.cjs <playwright> local` ended with `locator.waitFor: Timeout 12000ms exceeded.` It looked for Increment in a collapsed function index. The UI showed five sections. I selected `/ f0` and checked `AddSmi` in the actual listing.

### What I learned

The current JS realm supports WeakRef. I checked a live dereference in Node and used the same registry in Chrome. Keys remain usable while a checked program owns an entry. Dead entries are purged when creating the next one.

### What was tricky to build

Capturing the actual wire in every telemetry update could reintroduce the copy cost. Separating retained private views from snapshot metadata avoids a repeated clone and lets a historical capture survive window close.

### What warrants a second pair of eyes

Review `capture.clear`, eviction and redacted calls. Verify a preview cannot replace the installed storage slot with the same name.

### What should be done in the future

Inspect the larger System Inspector's initial telemetry snapshot separately if launch latency still matters. This change does not optimize package enumeration.

### Code review instructions

Compare `sources/local-mount.png` and `sources/local-resolved.png`. Run the browser script from workbench with local, f or yolo as the final argument.

### Technical details

The Inspector bytecode wire in the final build is 580,691 bytes. Actual JSON mount size depends on the numeric ID and program name. All 100 final launch samples had one worker for installed misses and zero for embedded, repeat and stored paths.

## Step 5: Publish the checked build to both Slop mounts

I inspected the two mounted data stores and their associated application stores. The f deployment has an actor and live model capabilities. The existing yolo deployment serves the static build. Both use the same compiled catalog with different connection policies.

### Prompt Context

**User prompt (verbatim):** See Step 1.

**Assistant interpretation:** The user added “once done publish to slop f and slop yolo with `slop`”.

**Inferred user intent:** Make the new workstation available on both existing URLs without changing app authority or replacing store data.

**Commit (code):** Release bytes from `8fd91d1`, CTK `127d515`.

### What I did

- Checked `slop help --all`, `slop push --help` and each server's `app status patchos`, `files ls`, `mount ls` and `ref ls`. The local manifests and the live actor matched the remote files exactly.
- Ran `slop --server f push workbench/dist/workstation-live --store patchos-live --ifAt 6 --message 'PatchOS 039 runtime images and scoped mounts 8fd91d1' -o json`.
- Ran `slop --server yolo push workbench/dist/workstation-slop --store patchos-app --ifAt 4 --message 'PatchOS 039 runtime images and scoped mounts 8fd91d1' -o json`.
- Compared the post-push SHA-256 digests to disk using `scripts/04-release.cjs`. Opened the actual mounts in disposable Chrome guest contexts.

### Why

Slop push replaces an app tree. A checked base snapshot and matching file lists prevent a concurrent edit or an unrelated file from being overwritten. Deploying to the app stores keeps the data stores intact.

### What worked

Slop f returned snapshot 7 and revision 14, three files and zero removals. Yolo returned snapshot 5 and revision 10, two files and zero removals. Neither application reported a broken field. Both browser runs passed. The mounted modules have identical keys across local, f and yolo.

### What didn't work

No deployment or post-release check failed. An earlier directory lookup `ls -l workbench/dist/workstation` returned `ls: cannot access 'workbench/dist/workstation': No such file or directory`. The actual output names are set by `workstation/build.mjs`.

### What I learned

Slop's ref snapshot number is distinct from the per-file revision. Use the former with `--ifAt`.

### What was tricky to build

The apps use different top-level origins and capability manifests. I kept the static build on yolo and the live build on f, and verified each independently.

### What warrants a second pair of eyes

Review `sources/releases.json` against the selected build directories before reproducing the two pushes.

### What should be done in the future

For a subsequent release read the current refs again. No remote Git branch was modified as part of the Slop release.

### Code review instructions

Inspect `sources/f-mount.json` and `sources/yolo-mount.json` with the paired screenshots. Run `node ttmp/2026/12/13/PATCHOS-039--precompiled-host-runtime-images-and-executable-registry/scripts/04-release.cjs` at repository root to verify store status and file digests.

### Technical details

The release HTML is 3,723,019 bytes on both servers. The f bundle permits same-origin requests while the static yolo bundle embeds the standalone connection policy. Grants and model budgets were unchanged.

## Step 6: Follow upstream main after the shared dispatcher merged

GitHub merged compiler-toolkit PR #121 as `35cf41b1`. Upstream main now contains the original dispatcher commit. The requested rebase could fast-forward the feature checkout by 183 commits. I migrated PatchOS to the new operation collection and standard optimization plan, then compared the actual packaged code against the previous release.

### Prompt Context

**User prompt (verbatim):** "ok, rebase compiler-toolkit, tell me what changed"

**Assistant interpretation:** Update the CTK submodule to current GitHub main, keep the open PatchOS branch buildable and identify consequential changes.

**Inferred user intent:** Distinguish newly available compiler facilities from changes in the code executed by the workstation.

**Commit (code):** `a4547da` — chore(patchos): follow CTK main through 125 and adopt operation views and the standard Mid plan.

### What I did

- Fetched GitHub main directly since the submodule's configured origin is a second local checkout. `git -C compiler-toolkit rev-list --left-right --count HEAD...FETCH_HEAD` returned 0 and 183. Ran `git -C compiler-toolkit rebase FETCH_HEAD` and checked that `127d515` is an ancestor of `6c90fb06`.
- Read the new `packages/toolkit/docs/api-design.md` and the Mid and Workbench examples. Migrated `ctk-js-wasm/session.ts`, `workstation/trace.ts` and `ctk-js-wasm/compile.ts` without introducing adapters.
- Recorded an image comparison using the static Slop yolo release at snapshot 5 as the baseline.

### Why

Both the app linker and instrumentation code need the updated operation view. The standard Mid plan is also the new JS compiler default. It preserves the existing choice to optimize before Wasm emission.

### What worked

`pnpm typecheck && pnpm check:workstation && pnpm workstation` passed in workbench. All 20 image pairs have equal Wasm, host and wire digests. The public baseline's SHA-256 agrees with the prior release record.

### What didn't work

The first `pnpm typecheck` reported `TS2339: Property 'opNamed' does not exist` at session.ts lines 43 and 106 and `Property 'has' does not exist on type '() => Collection<string, Op>'` at trace.ts line 20. After replacing the operation accessors the dedicated Wasm typecheck exposed `ctk-js-wasm/compile.ts(10,3): error TS2305: Module '"@go-go-golems/ctk-mid"' has no exported member 'optimizeMid'.` I replaced that import and call with `mid.standard.run(program.ir)`.

### What I learned

Probing `Ign.ops()` found the built-in to_boolean evaluator, returned true for 1 and found no patch_hit before instrumentation. Running the standard Mid plan on an empty module succeeded. Its step IDs distinguish cleanup, initial value numbering and loop motion.

### What was tricky to build

A compiler identity change invalidates stored keys even when all program bytes agree. I joined the two catalogs by package ID and program name, then unpacked the blobs and checked their contents against each catalog's own hashes.

### What warrants a second pair of eyes

Future measurements should separate cold installed rebuilds from repeat launches. The workstation still uses the standard plan rather than exposing the new CTK Lab editing UI.

### What should be done in the future

Consider the new pass handles and checkpoint replay in a separate Inspector experiment. The existing Slop deployments remain at the release recorded in Step 5.

### Code review instructions

From workbench run `slop --server yolo files cat patchos-app patchos.html --at 5 | node ../ttmp/2026/12/13/PATCHOS-039--precompiled-host-runtime-images-and-executable-registry/scripts/05-compare-images.cjs` after the build. See `sources/05-compare-images.json`. The script reports changed fields without requiring byte-identical code for future compiler revisions.

### Technical details

The static distribution grew from 3,723,019 to 3,745,652 bytes. All 20 app binaries were unchanged in this comparison. Upstream now includes ordered stage and operation views, stable occurrence IDs, editable optimization plans, a browser lab for Typed and five other language projects, and additional experimental compilers.
