---
Title: Implementation diary
Ticket: PATCHOS-030
Status: active
Topics:
    - patchos
    - chat
DocType: log
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/workstation/apps/CodingAgent.jsx
      Note: Editable CTK component and review actions
    - Path: repo://workbench/workstation/apps/Studio.jsx
      Note: Draft persistence and handoff
    - Path: repo://workbench/workstation/coding.ts
      Note: Tool contract and trusted operations
    - Path: repo://workbench/workstation/coding.worker.ts
      Note: JavaScript project API
    - Path: repo://workbench/workstation/isolation.ts
      Note: Shared opaque worker launcher
ExternalSources: []
Summary: Design reasoning, probe evidence and delivery for PATCHOS-030.
LastUpdated: 2026-12-13T18:09:47.826082622-05:00
WhatFor: Preserve the investigation and implementation history.
WhenToUse: Read before resuming PATCHOS-030.
---

# Implementation diary

## Step 1. Bound the editing operation and test worker isolation

I traced Counter from its outer builder to the updater and found where a model could accidentally edit the wrong source. Its component lives in the builder, while Terminal and App Studio use named files. The proposed API preserves those representations and stages a copy for review.

I also tested a browser execution environment for the single eval tool. The experiment demonstrated a working asynchronous worker and two important denials in a synthetic page.

### Prompt Context

**User prompt (verbatim)**

> Ok, create 3 tickets, and Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable.
> (for each ticket)
>
> the document is detailed, the design is sharp, composable, simple, elegant, on point, effective.

**Assistant interpretation** — Write a standalone design and implementation guide for PATCHOS-030, connect it to the other two tickets and deliver it to reMarkable.

**Inferred user intent** — Give an intern a concrete starting point, keeping the implementation small enough to follow from the application to its host.

**Source revision** — `b273e30`. This step covers design and investigation only.

### What I did

- Read `workbench/evaluate.ts`, `workbench/eval.worker.ts`, the application sources in `workbench/workstation/apps`, `projects.ts`, `navigation.ts` and `runtime.author`.
- Added `scripts/01-isolated-worker.cjs`. It uses a Playwright-intercepted origin and the connection policy from the built workstation. It does not open a Slop session.
- Tested a sandboxed frame with a private channel, a blob worker, a local arithmetic expression, IndexedDB access and a fetch.

### Why

A plain browser worker allows termination but may retain its parent's storage and network rights. The outer builder is another point of code execution, so I specified the same isolated launcher for both tasks. The existing Studio draft input makes a concurrent editor mutation unnecessary.

### What worked

Chrome 138.0.7204.168 returned `origin: 'null'`, `runtime: 'undefined'`, `db: 'SecurityError'`, `network: 'TypeError'` and `value: 42`. This demonstrates the tested properties with the synthetic policy only.

### What didn't work

No unexpected probe failure. The failed network and storage operations are expected observations. A live host with additional frame restrictions has not been tested.

### What I learned

`apps/Studio.jsx` already recognizes `input.draft`. `launcher.tool` accepts App Studio as a target. `builder.preview` initiates desktop review. A successful return from Preview does not mean the application was launched.

### What was tricky to build

The model may emit code that sends raw messages instead of calling the documented fluent methods. The host must bind the port to the turn, project and actual grant targets and recompute the diff. Build output must correspond to the final reviewed source.

### What warrants a second pair of eyes

Review nested frame policy, the builder worker transfer, treatment of the AbortSignal, capture of descendant requests and approval after a selection change.

### What should be done in the future

Implement after the conversation service. Verify the same isolation checks inside Slop before enabling the tool and compare the original and preview Counter behaviors.

### Code review instructions

Start with the [design guide](../design-doc/01-building-the-coding-agent-and-a-reviewable-javascript-workbench-api.md) and follow its file references. Review the [probe](../scripts/01-isolated-worker.cjs) against the experiment in the guide. Run `docmgr doctor --ticket PATCHOS-030 --stale-after 30` to check ticket metadata.

### Technical details

Invoke `node scripts/01-isolated-worker.cjs /absolute/path/to/playwright` using the ticket script path from the repository root. The probe requires `workbench/workstation/dist/patchos.html`. The Chrome test evaluates no user-supplied project.

## Step 2. Check the guide and deliver the PDF

I reviewed the complete guide and its examples, checked the supporting references and delivered one independent PDF to the ticket folder. I kept the implementation tasks open.

### Prompt Context

**User prompt (verbatim)** — See Step 1.

**Assistant interpretation** — Deliver the design guide for this ticket with a table of contents.

**Inferred user intent** — Read the design separately on reMarkable and return to the tracked guide for implementation.

### Evidence and commits

- `docmgr doctor --ticket PATCHOS-030 --stale-after 30` passed. I parsed the frontmatter, checked the example syntax and compared existing file references with the working tree at `b273e30`.
- `remarquee upload bundle` used `--toc-depth 2 --non-interactive`. The cloud service returned the following receipt.

```text
OK: uploaded PATCHOS-030 Coding Agent and the JavaScript Eval API.pdf -> /ai/2026/12/13/PATCHOS-030
```

### Noteworthy decisions or failures

I clarified that the review copy is source-only, the executable can be rebuilt for preview and the builder also requires isolation. Cloud delivery does not establish physical device synchronization.

### Remaining requirements and next action

See [tasks](../tasks.md) for the implementation sequence.

## Step 3. Compile a Coding Agent package and bind its one tool to the selected project

Implemented an editable application in the workstation’s ordinary package format. The app uses the agent service for conversations and the builder for source and artifacts. A trusted host runner accepts just one JavaScript body after the person approves it. Its worker can propose a change and ask the host to compile, while the user retains the actual Preview and Studio actions.

### Prompt Context

**User prompt (verbatim)** — “Now work on them, commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill) Parallelize f you want.”

**Assistant interpretation** — Implement the design in PATCHOS-030 and preserve reproducible evidence as the code changes.

**Inferred user intent** — Give a PatchOS program a working Slop interface and let a person inspect and approve a coding turn.

**Commit (code)** — `019920a` — Run one reviewable eval tool in Coding Agent and isolate project builds.

### What I did

- Registered `local.coder` in `apps/desktop-apps.ts`. Added a thread rail, model and effort settings, composer, context selector, approval card, request links, file list, diff and CTK listing to `apps/CodingAgent.jsx`. CSS container queries switch to one pane when the desktop window narrows.
- Shared the Pulse worker's text editing, row query and line diff operations through `workbench/eval-tools.ts`. Added a project-specific API in `coding.worker.ts`. Its manual and execution boundary live in `coding.ts`.
- Added `isolation.ts` and used it for both model code and the outer authoring worker. A fixed sandboxed document owns each worker. A private message port forwards the existing RPC reply port for builders.
- Added a metadata projection to telemetry and verified the actual destination of every delegated grant. Extended navigation and Inspector to open the selected request. A new Studio key preserves the reviewed copy as its own draft.

### Why

The outer builder executes JavaScript supplied by the project, including an edited `app.js`. It needs the same isolation as the evaluator. The model only needs to stage files, request compilation, read instructions and query selected process metadata. There is no tool operation for raw broker dispatch, installation or launch.

### What worked

`pnpm build` still built Pulse. `pnpm typecheck`, `pnpm workstation` and `pnpm check:workstation` passed. The final Coding Agent executable has 81 functions and serialized to 320,618 bytes. A focused nine-call replay closed nine worker channels. It exercised ambiguous edits, result limits, owner filtering, a failed build, stale bytecode rejection and a repaired candidate. CTK emitted `AddSmi [2], [0]` at offset 2 of the test updater.

### What didn't work

The first esbuild replay could not resolve linked CTK dependencies. I reused the repository build's node module search path. An initial script creation also used a glob for a new filename, which zsh could not resolve. I wrote it under the exact ticket path. The system Prettier command was unavailable, so I used the already installed local executable.

### What I learned

An edit can invalidate a previously correct listing even when the worker still has a reference to the old build. Comparing exact source and the set of named files before returning bytecode prevents this. The host recomputes the diff from returned text.

### What was tricky to build

An approved call may finish while its owner is closing. The runner checks the combined abort signal before and after delegated operations, terminates its worker and closes its channel on exit. The host binds its temporary project to the attachment object for that send. Successful invocations in that turn see the staged edits. A new message starts from the selected original.

### What warrants a second pair of eyes

Read the numeric owner, destination and parent checks along the path from `runtime.delegate` through `agent.execute` to `coding.run`. The selected app's current process rows supply the necessary metadata. This avoids granting full `ui.inspect` access, which was proposed in the design. A human-launched React preview still runs as trusted code on the desktop.

### What should be done in the future

Keep any future edits of a live Studio buffer behind an explicit revision agreement with that editor. Today the result is a separate copy with its own recovery key.

### Code review instructions

Start with `workbench/workstation/apps/CodingAgent.jsx` and the `local.coder` manifest. Read `agent.ts`, `coding.ts`, `coding.worker.ts` and `isolation.ts` in that order. Invoke Node on `scripts/20-eval.cjs` for a small compiler replay. That script substitutes the transport and broker endpoints. The next diary entry covers the real page.

### Technical details

The code profile exports only `eval({code})`. The tool budget follows Slop's 16,000-character limit. The local worker inherits Pulse's 25-second ceiling after approval. The host retains the real Slop tool deadline and the caller’s revocable signal.

## Step 4. Follow a real tool call from approval to a temporary Counter

I exercised the compiled application in Chrome on a local Slop server using the deterministic model. The approval, worker, actor host, compiler, broker trace and preview were real. The model was instructed to request the exact test body through Slop's fake tool command, so these results measure the execution path and user controls.

### Prompt Context

**User prompt (verbatim)** — See Step 3.

**Assistant interpretation** — Implement the design in PATCHOS-030 and preserve reproducible evidence as the code changes.

**Inferred user intent** — Give a PatchOS program a working Slop interface and let a person inspect and approve a coding turn.

**Commit (code)** — `019920a` for the application, with final walkthrough and browser evidence in the closeout commit.

### What I did

- Captured the [new conversation](../sources/screenshots/start.png) and [approval](../sources/screenshots/approval.png) after declining an earlier call. Approved one edit to the Counter updater and reviewed its [line diff](../sources/screenshots/diff.png).
- Opened a [temporary preview](../sources/screenshots/preview.png), clicked Increment and observed two. Launched the original independently and observed one. Followed the [request link](../sources/screenshots/trace.png) with body capture enabled. Opened the changed builder in [a separate Studio draft](../sources/screenshots/studio.png).
- Built broken `labels.js` in App Studio to inspect [a module diagnostic](../sources/screenshots/diagnostic.png), then sent a valid [named file edit](../sources/screenshots/modules.png).
- Exercised a blocked fetch, storage access, Stop during a synchronous loop, a subsequent message and fast project switching while compiling offline.

### Why

A correct bytecode change must be observable in the UI. A private trace should still explain which owner sent a build and which service executed it. A test provider lets us repeat these checks with the same input and no provider bill.

### What worked

The selected trace showed `#50 · PID 11` and `agent → builder.build`. Its captured body displayed a private marker and byte count. The syntax diagnostic identified `labels.js` line 1, column 14. The next valid edit compiled. The worker reported origin `null`, runtime `undefined`, storage `SecurityError` and network `TypeError`. Chrome sent zero requests to the probe URL. No isolated frame remained after Stop. A subsequent answer completed in that thread.

### What didn't work

During Stop Chrome recorded HTTP 410 on the SDK's late POST to `/_rt/agent/sessions/…/tools/results`. The UI returned to Stopped, the worker was removed and the next send succeeded. This is an observable cancellation race. The first offline assertion looked for AddSmi in a collapsed function. Selecting the updater before reading the instruction fixed the check. The initial Studio copy also said Recovered. I changed its label and saved the new draft immediately.

### What I learned

Slop's fake sample and chat backends behave differently. The chat command `/tool eval` exercises real browser approval and the actual tool return protocol. It cannot establish how a generative model selects edits or responds to a diagnostic. The in-process replay covers a failed build and repair within one staged turn. The browser's two named module examples are separate sends.

### What was tricky to build

Switching projects changes both the visible file and the identity to which a build belongs. The application invalidates earlier loads using a revision, disables target changes during a send and rereads the original before handoff. I started the Coding Agent build, selected Counter and checked the final ID after the author frames were gone.

### What warrants a second pair of eyes

Review the actual scripts before replaying them. They use disposable members on the local fake provider. The isolation measurements apply to Chrome and the APIs probed. Human-reviewed UI programs still run with the privileges of the trusted desktop.

### What should be done in the future

Compare approval latency and tool choice with a real model when a funded demonstration is wanted. The late result response is worth an upstream Slop follow-up if it confuses operators.

### Code review instructions

Build with `pnpm workstation`. Run Node on `scripts/03-live-agent.cjs` and `scripts/04-offline.cjs` from the repository root, passing an installed Playwright module path. Consult the README for the live mount and a single repeatable chat command. The offline script runs with the network disabled.

### Technical details

The live deployment used the temporary `patchos-live` development store, snapshot 4, with no broken manifest field. The shared test browser used a 1480 × 944 viewport. These tests did not publish the application to the cloud.

## Step 5. Update CTK, repair both bytecode views and publish to the system server

The submodule’s local origin and upstream GitHub main agreed on `1a6f87b`. The previous pin was 155 commits behind and had no unique commits. I rebased the detached checkout and updated the parent repository. The live application now runs at [PatchOS](http://apps.localhost:18300/patchos).

### Prompt Context

**User prompt (verbatim)** — “also pull rebase compiler-toolkit to the latest main, there's been a fair amount of refactoring.”

“also the bytecode listing view is garb [Image #1] (I had noticed in the inspector earlier)”

“can we publish to the system running slop computer instead of running our own instance? or is running our own easier?”

**Assistant interpretation** — Update CTK, fix shared listings, and publish the live result on the system Slop server.

**Inferred user intent** — Use the normal desktop URL and read Counter bytecode comfortably at the width shown in the screenshot.

**Commit (code)** — `44e70c9` updates CTK and CFG navigation. `5430ba0` fixes the shared listing and records the deployment recipe.

### What I did

- Followed the new CTK `cfgSvg` signature to its implementation. Indexed the rendered snapshot including labels, kept the row identity on each instruction and mapped `data-line` back to the report.
- Scoped the expression grid to actual CTK expressions. Kept the function name, dialect, path, counts and execution badge in flexible groups. Tested the shared heading in two windows.
- Created the local app store `patchos-live` and instance `patchos`. Pushed the three files and mounted the instance on the live host. Enabled guest viewing, member interaction and member model policy. Kept the existing server budget. Stopped the temporary fake server.

### Why

The screenshot showed the dialect stacked one letter per row. The shared CSS assigned every button directly under a section the expression layout, including the one-character column for the equals sign. A class on the intended rows resolves the conflict in every consumer.

### What worked

At 443 CSS pixels [Coding Agent](../sources/screenshots/listing-agent.png) fit five rows at 57 pixels each. At 798 pixels [Inspector](../sources/screenshots/listing-inspector.png) fit one-line rows at 36 pixels each. Both [the agent detail](../sources/screenshots/listing-agent-detail.png) and [live detail](../sources/screenshots/listing-inspector-detail.png) showed the updater. Selecting Mid CFG line 15 highlighted that exact instruction. Pulse checks, workstation compilation, package checks and type checking passed.

### What didn't work

Initial type checking found TS2345 at Trace.tsx line 302. The old API expected a value reference string and matched `data-ref`. The new SVG uses numeric line indices. Coercing the string to a number alone would still select the wrong row.

### What I learned

Slop matches the external hostname including its port. The regular local live host is `apps.localhost:18300`. Separating the instance from the app keeps saved projects and conversations independent of code pushes.

### What was tricky to build

The CLI default can target a different server. I explicitly selected `http://slop.localhost:18300` and checked the app status, policy and grants. The mounted page exposed the guest state. The system deployment did not spend tokens or verify a paid response.

### What warrants a second pair of eyes

Check that the header wraps in meaningful groups and instruction columns still align. Review the `IRLine.id` mapping when changing CFG construction.

### What should be done in the future

Keep the disposable provider for deterministic tests. The README explains the routine push to the persistent service. Port 443 and TLS routing were investigated separately and left unchanged.

### Code review instructions

Run `pnpm build` and `pnpm workstation` from workbench. From the repository root invoke Node on this ticket’s `scripts/05-listing.cjs` with the Playwright module path followed by the local live URL. It uses an anonymous browser session.

### Technical details

Snapshot 1 of the system app contains the page, actor and manifest. The standalone HTML measured 2,136,714 bytes. The instance has no reported manifest errors. Cloud deployments are unchanged.

## Step 6. Consolidate live deployment on the tailnet

The live deployment moved to the existing Slop service on f. The existing static cloud deployment is independent. This entry records the application-facing consequences of the operational change.

### Prompt Context

**User prompt (verbatim)** — “ok, remov slop-local and slop.localhost and all that, let's point those towards slop-f.service as well, so that we consolidate everything onto one. Which apps would need mgiration as well?”

**Assistant interpretation** — Consolidate the system Slop deployments and keep old bookmarks useful.

**Inferred user intent** — Maintain one server for the browser applications and preserve user data.

**Commit (code)** — Deployment and documentation follow-up to `5430ba0`. Service configuration lives outside this repository.

### What I did

- Compared the two inventories. Preserved the existing matching application and transferred the remaining app and instance pairs through Slop's folder export and import after authorization.
- Verified app files, store data and schema objects. Moved separately authorized private agent history using SQLite backup with an ownership remap. Preserved the original data directory.
- Retired the loopback Slop instance and pointed the local CLI alias and browser bookmarks to f. Updated both READMEs.

### Why

One account, one set of mounts and one budget policy are easier to manage. Separate application stores still allow a code push without replacing an instance.

### What worked

The application status checks reported no broken manifests. Chrome followed the previous bookmarks, compiled Counter in the guest desktop, loaded Pulse and enforced sign-in on the private mount. The CLI alias resolved the same server as f. Database integrity checks and source-to-copy comparisons passed.

### What didn't work

The first transfer was blocked by automatic review until the user explicitly approved the store data transfer. Folder export excludes conversation history. Stopping the backend also stopped the dependent HTTPS proxy. Starting the proxy restored service. Removing the saved login after retiring the server cleared the local CLI record but could not revoke the archived delegate.

### What I learned

Moving an application to a different origin also changes its browser storage. Server-side store copies do not migrate local IndexedDB workspaces.

### What was tricky to build

Verify the instance label and owner mapping before exposing a migrated conversation. Reordered schema definitions required comparison by object name. The content matched.

### What warrants a second pair of eyes

App policy and server spending policy differ. The destination keeps its existing admin-only model budget. The browser verification did not spend provider tokens.

### What should be done in the future

Use the explicit `f` remote for the live application. Keep disposable development data separate.

### Code review instructions

Check `slop --server f app status patchos` and the [tailnet deployment](https://apps.slop.f.scapegoat.dev/patchos). The CLI resolves the application through its instance. Browser redirects only handle navigation.

### Technical details

Port 18300 is a loopback HTTP redirect listener. The single persistent Slop backend is behind the existing tailnet HTTPS proxy. No change to the system HTTPS binding was needed.

## Step 7. Separate title clicks from drags and install a reviewed draft

The screenshot showed a successful Counter build and a pending review. The user could launch a preview but had to copy the project into Studio to install it. I added an explicit installation action to the review and kept the draft available for corrections. I also changed how the desktop decides when to start moving a window.

### Prompt Context

**User prompt (verbatim)** — “also the dragndrop is a bit weird sometimes i click and it immediately goes into drag mode. also don't forget the apply thing in the agent. [Image #1]”

**Assistant interpretation** — Fix window movement and let users install the reviewed proposal from Coding Agent.

**Inferred user intent** — Preserve the user’s current draft and keep simple clicks predictable.

**Commit (code)** — `1528285` (window movement) and `40e3b72` (review and installation).

### What I did

- Changed `beginMove` in `workbench/workstation/main.tsx` to capture the primary pointer only after six CSS pixels of movement, matching the toolkit dock in `packages/workbench/src/page/dock.ts`. Title buttons never arm the gesture.
- Kept the original project and the edited text separate in `CodingAgent.jsx` and `coding.ts`. The next send starts from the edited text. Diff continues comparing against the original.
- Wired **Apply & Install** to the existing builder. The installer now returns the actual decision to both Coding Agent and Studio. Only a successful installation selects the installed package.
- Published the three live files through `slop --server f push workbench/dist/workstation-live --store patchos-live`. The existing app reported revision 4, version 2 and an empty broken field.

### Why

Small movements while pressing the mouse used to reposition the entire window. Separately, sending a correction used to erase the staged project. Both actions surprised users because a click or a question changed more state than expected.

### What worked

`pnpm workstation`, `pnpm typecheck` and `pnpm check:workstation` passed. In Chrome a 3 × 2 pixel wobble left the window unmoved. A 60 × 43 pixel drag applied the full displacement. Mouse release and window blur ended tracking. The same checks passed inside the live guest iframe and Coding Agent opened Counter.

The deterministic browser test cancelled an install of +2, requested +3, verified that Diff showed +1 to +3, installed the change and clicked Increment. The result was 3 both immediately and after reloading and relaunching Counter. [Review screenshot](../sources/screenshots/apply.png).

### What didn't work

The old builder returned as soon as it opened the permission dialog. Using that response as an installation receipt would have cleared the proposal even after cancellation. The old live test also assumed a new turn started with original files. It now repairs the deliberately broken draft before continuing.

### What I learned

Tool state and proposal state have different lifetimes. A new turn can receive validated source text without reusing an earlier worker, compiled bundle or tool approval.

### What was tricky to build

Waiting for a person can exceed the service deadline. The desktop holds that deadline for the dialog and listens for cancellation from the caller. The application checks the current project against its original before rebuilding. A rejected install keeps the review open.

### What warrants a second pair of eyes

Inspect the boundary between the coding tool and the app. The tool can propose a preview. The UI invokes the installer and the desktop asks the person to approve the package ID. Existing windows retain their code. The change affects future launches in this browser workspace.

### What should be done in the future

Use **Open Studio** before changing projects or threads or reloading to preserve a pending draft. Persistent per-thread proposals remain outside this change.

### Code review instructions

Run `scripts/06-drag.cjs` and `scripts/07-apply.cjs` with Node from the repository root, passing the Playwright module path as the first script argument after building the workstation. The second script substitutes deterministic Slop responses and exercises the actual compiled app, worker, permission dialog and IndexedDB. The hosted guest check sent no model request.

### Technical details

Pointer listeners share an AbortController. Release, cancellation, loss of capture and blur dispose of the listeners. The desktop saves the latest moved position through `setBounds`. On the coding path, `builder.build` produces a fresh bundle, `builder.install` awaits the desktop and `builder.list` refreshes the project selector after approval.
