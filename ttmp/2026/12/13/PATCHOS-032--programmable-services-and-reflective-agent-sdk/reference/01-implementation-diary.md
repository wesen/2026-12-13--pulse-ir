---
Title: Implementation diary
Ticket: PATCHOS-032
Status: active
Topics:
    - patchos
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/13/PATCHOS-032--programmable-services-and-reflective-agent-sdk/scripts/00-live.cjs
      Note: Live browser verification
    - Path: repo://workbench/workstation/apps/ServiceLab.jsx
      Note: Compiled desktop client
    - Path: repo://workbench/workstation/programs.ts
      Note: Program activation and compiler routes
    - Path: repo://workbench/workstation/service-client.ts
      Note: Shared client
ExternalSources: []
Summary: Design, release evidence and implementation milestones for PATCHOS-032.
LastUpdated: 2026-12-13T20:11:38.802751062-05:00
WhatFor: ""
WhenToUse: ""
---

# Implementation diary

Paths are relative to the repository root unless stated otherwise. The deployment target is the existing PatchOS application on Slop f.

## Step 1. Establish the boundary and publish Compiler Explorer

The request follows the discussion about letting an agent discover scheduler scripts, audio programs and the languages that compile to them. I separated examples from the explanatory guide so readers can paste the former directly into an eval body. During this step the user also asked “also how can I access the local slop computer app?”, “did you deploy the new workbench apps to slop computer?” and “ok deploy it”.

### Prompt Context

**User prompt (verbatim)**

> The API design principle we've used so far is:
>
> Create a JS API based on a fluent builder pattern around a core grammar of composable components that can be customized with lambdas (that can be run at build time, but also at runtime depending on the component / grammar), with an IR / DAG pattern, or a more direct one (say, mutations) if used for runtime stuff like an agent interacting with the environment. You don't need to build your own parser or interpreter, JS even if not sandboxed is fine. The JS can define parameters (sliders, etc...). Implementation can use proxy objects to return better diagnostics when the API is used improperly. You can use "fragments" to extend individual components methods / attributes.
> Output only examples, from simple to complex, on how to manage this.
>
> Also allow  different objects / constructs to take a doc() method with object doc({}) or doc(x => ...) in order to have dynamic docs, to do rich doc / highlights / autocomplete / etc...
>
> ---
>
> Createa new docmgr ticket and Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable.
>
>
> Then, implement, commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill)

**Assistant interpretation** Make programmable services discoverable and usable through fluent JavaScript from PatchOS and Coding Agent.

**Inferred user intent** Let an application or an agent discover real compiler routes, preview service programs and inspect their effects under the caller’s authority.

**Commit (code)** Design checkpoint, based on `4034991`.

### What I did

Created PATCHOS-032, inspected service exposure, traced the CTK wire and captured a weighted policy in `scripts/01-policy.mjs`. Wrote the guide and examples. Uploaded the bundle to `/ai/2026/12/13/PATCHOS-032`.

### Why

Two different execution targets are needed to distinguish a frontend language from a service program. Sharing the kernel boundary also keeps every request visible in System Inspector.

### What worked

`remarquee` reported `OK: uploaded PATCHOS-032 Programmable Services.pdf`. Slop f accepted three built files, revision 6, version 3, with an empty broken field. Chrome found setCount in the deployed Counter callback.

### What didn't work

Sandbox DNS returned `lookup slop.f.scapegoat.dev: no such host`. The approved network check succeeded. The first browser probe timed out on the top-level aside. Switching to the embedded frame fixed the check.

### What I learned

Selection returned render and mix from a single wire. The exposed fuel value remained 20,000. It is unsuitable as an instruction measurement here.

### What was tricky to build

App Studio and Coding Agent already have build histories. A program receipt must live independently to preserve the original and staged file comparison.

### What warrants a second pair of eyes

Review the decision to schedule an approved finite permutation instead of running user policy code in a timer callback.

### What should be done in the future

Add service metadata and the common client before touching execution. Recheck the deployed workstation after implementation.

### Code review instructions

Start with `design-doc/01-programming-patchos-services-from-applications-and-agents.md` and run `scripts/01-policy.mjs` from workbench using the documented command.

### Technical details

`slop --server f push workbench/dist/workstation-live --store patchos-live` updated the existing code store. `scripts/00-live.cjs` checks the guest mount with Chrome. No user projects or budget settings changed.

## Step 2. Build the catalog and executable program slots

The design and deployment checkpoint is `7b8c136`. I kept service metadata next to registration and separated compile and simulation from approval. The worker can consume a complete finite queue. It cannot publish work to the application broker.

### Prompt Context

**User prompt (verbatim)** See Step 1.

**Assistant interpretation** Make programmable services discoverable and usable through fluent JavaScript from PatchOS and Coding Agent.

**Inferred user intent** Let an application or an agent discover real compiler routes, preview service programs and inspect their effects under the caller’s authority.

**Commit (code)** Service and runtime checkpoint, identified by the PATCHOS-032 commit following `7b8c136`.

### What I did

Extended the unused `PatchSDK.contract` declaration in `contracts.ts` and annotated Picture Summary. Added a live catalog, a shared JS client, an isolated CTK selector and two host targets. Connected the desktop permission queue to saved simulations.

### Why

Grant checks belong to the existing broker and activation belongs to the host. A separate set of API tokens or compiler processes would duplicate the identity already present in each request.

### What worked

TypeScript accepted the runtime. The workstation check verified 440 Hz for MIDI 69 even after the caller truncated its local IR. A second owner could not simulate that receipt. Revoking the first grant removed its rights from the next description.

### What didn't work

The initial design assumed a single active build history could serve all consumers. Reading `trace-service.ts` showed that this would evict the staged agent baseline. Program trace now uses the service’s own receipt and the existing function inspector.

### What I learned

`Kernel.send` clones inputs. Handler replies can retain host object references, so the service explicitly clones objects returned from retained builds, previews and histories.

### What was tricky to build

The active synth owns a player while a replacement compiles. Its cleanup captures the old player identity to avoid stopping its successor. A scheduler verifies a permutation again after the worker returns.

### What warrants a second pair of eyes

Check review cancellation during asynchronous startup, the per-process scope of instances and the bounds on score input.

### What should be done in the future

Connect the public SDK to the two callers and test the review path and audio blocks in Chrome.

### Code review instructions

Start at `runtime.ts` describe, then `programs.ts` register, `policy.worker.ts` and `instrument.ts` registerSynth. Run `pnpm check:workstation` from workbench.

### Technical details

The program table holds the latest build and preview separately from a running instance. Both targets use existing kernel budgets. The desktop holds a broker deadline while the user reviews the saved data.

## Step 3. Ship a shared client for Service Lab and the single eval tool

The service checkpoint is `062fdad`. This step adds the actual callers. The user also asked “do we not compile down to wasm? is that why there is only one pass in the program explorer?” I traced the boundary and added a short explanation directly to the Passes pane.

### Prompt Context

**User prompt (verbatim)** See Step 1.

**Assistant interpretation** Make programmable services discoverable and usable through fluent JavaScript from PatchOS and Coding Agent.

**Inferred user intent** Let an application or an agent discover real compiler routes, preview service programs and inspect their effects under the caller’s authority.

**Commit (code)** Service Lab and Coding Agent checkpoint after `062fdad`.

### What I did

Compiled Service Lab as a normal editable application. Added the `PatchSDK.serviceAccess` fragment, bindings in `ReactSession.tsx` and `coding.worker.ts`, restricted delegation in `coding.ts` and service queries in `Explorer.tsx`. Documented the entry points in the root README.

### Why

Both callers need identical draft and parameter semantics. Only the transport and authority differ. The agent receives no extra tool. The host checks the service and method and the actual broker grant even if the worker bypasses the client.

### What worked

`pnpm workstation` produced a 2,355,797-byte standalone page. Typecheck and the workstation check passed. Chrome verified weighted policy and order DSL, cancel, install, dispatch, replacement, unload, notes and score IR. The final audio screenshot showed 224 blocks and a 180-byte filter. The agent returned five basic blocks, two notes and an empty builder grant list.

### What didn't work

The first lab selector matched both ui and builder. Added exact accessible names. The provider fixture double-encoded an already serialized result. Returning the string directly fixed the assertion. Concurrent Chrome startup exceeded the old six second locator timeout on one run. The standalone agent check passed with Playwright's default wait.

### What I learned

Explorer begins tracing after bytecode translation. Its single pass inserts counters into a clone. JavaScript applications and policy functions use the CTK interpreter. The audio filter is a separate Wasm compilation.

### What was tricky to build

Permissions in the catalog must reflect import grants. Looking at every grant belonging to an owner would report the audio service’s own compiler grant. Catalog now checks the connection's actual import table, and eval additionally intersects with its allowed operations.

### What warrants a second pair of eyes

Inspect the boundary between `serviceRights` and `delegate`. Confirm the pinned worker has no generic call operation. Review the plan presented in the desktop dialog before accepting playback.

### What should be done in the future

Keep the service example inputs and their entry contracts together. Add new routes when a corresponding compiler and actual runtime are available.

### Code review instructions

Run `scripts/02-lab.cjs` and `scripts/03-agent.cjs` from the repository root, passing a Playwright module path as the argument. The second uses a deterministic provider fixture and the real approval path. No model tokens were spent.

### Technical details

[Weighted policy](../sources/screenshots/weighted.png) · [CTK trace](../sources/screenshots/trace.png) · [Events](../sources/screenshots/events.png) · [Score](../sources/screenshots/score.png) · [Audio profile](../sources/screenshots/audio.png) · [Agent](../sources/screenshots/agent.png)

## Step 4. Publish the live application and verify both developer tools

The release includes the implementation in `062fdad` and `e2c8462`. Slop f hosts the mounted live application. I checked the same URL a guest follows from the tailnet.

### Prompt Context

**User prompt (verbatim)** See Step 1.

**Assistant interpretation** Make programmable services discoverable and usable through fluent JavaScript from PatchOS and Coding Agent.

**Inferred user intent** Let an application or an agent discover real compiler routes, preview service programs and inspect their effects under the caller’s authority.

**Commit (code)** `e2c8462` for the live application. This final checkpoint records the release evidence.

### What I did

Ran `slop --server f push workbench/dist/workstation-live --store patchos-live` and `slop --server f app status patchos`. Extended `scripts/00-live.cjs` to verify both Explorer and the service program.

### Why

Checking the mounted app catches deployment mistakes that a local standalone build cannot reveal. The older static cloud deployment has a separate URL.

### What worked

Slop accepted three files, removed zero, recorded revision 8 and reported app version 4. The manifest was live with no broken field content. Chrome found the setCount constant and the exact mix, render, export ordering on the deployed page.

### What didn't work

No additional release failure. The earlier test fixture and access issues are recorded in Steps 1 and 3.

### What I learned

The guest mount can run the compiler workers and introspection without model credentials. The browser simulation requires no server-side model calls.

### What was tricky to build

The live app lives inside a Slop frame. Browser tests must resolve the frame first. The top-level helper still owns screenshot storage.

### What warrants a second pair of eyes

Review the model-facing operation list when adding new program targets. This release used a deterministic provider to verify the eval tool, so provider-specific behavior remains unmeasured.

### What should be done in the future

Source-level Elixir, persistent scheduling and shader or UI replacement are outside this release. Each needs a target-specific execution contract.

### Code review instructions

Open [PatchOS on f](https://apps.slop.f.scapegoat.dev/patchos). Choose Service Lab, Simulate and Explore. Compare [the live capture](../sources/screenshots/live.png) with the standalone evidence in Step 3.

### Technical details

The code store is `patchos-live`, mounted as `patchos`. The deployment left the instance, user data, grants and budgets in place. The ticket guide and examples were delivered in a single PDF under `/ai/2026/12/13/PATCHOS-032`.
