---
Title: Diary
Ticket: PATCHOS-021
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T16:37:26.986718613-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Plan Process isolation capabilities and programmable services

Wrote the intern implementation guide and identified ownership changes.

### Prompt Context

**User prompt** “Ok, craet e anew ticket for that, and Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable.

The document is detailed, the design is to the point, straight, effective, elegant, composable.

Then implement, ccommit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill)

Then write a vault report.

Then, the next ticket is all aboutm aking this fully OS like so we remove the last shortcuts. Same process.”

“do counter, inventory, and all that in the first ticket, like, be a bit more ambitious”

**Assistant interpretation** Plan Process isolation capabilities and programmable services.

**Inferred user intent** Make each ownership boundary directly observable.

**Commit (code)** Baseline 2348ad7.

### What I did

Compared the service inventory in §2.2 to main.tsx, runtime.ts and the shared kernel.

### Why

The existing desktop can already display IR but local execution is invisible to the broker.

### What worked

The baseline Chrome test inspected Counter at 1 and 2 and read the native renderer source.

### What didn't work

A package lookup alone cannot identify the mounted revision.

### What I learned

Separate a process from its windows and trace only real broker operations.

### What was tricky to build

Keep interactive inputs stable as calls become asynchronous.

### What warrants a second pair of eyes

Review cross-owner rights, cancellation and late replies.

### What should be done in the future

Implement and document the measured path.

### Code review instructions

Read design-doc/01 first and follow its file references.

### Technical details

Supported apps include all four SDK packages and all catalog windows.

## Step 2. Execute each model in a dedicated worker

Counter, Inventory and Synth ran concurrently with three live model workers.

### Prompt Context

**User prompt** See PATCHOS-020 Step 1.

**Assistant interpretation** Execute each model in a dedicated worker.

**Inferred user intent** Make each ownership boundary directly observable.

**Commit (code)** 90424ad

### What I did

Added model-compiler.worker.ts and process.ts. Each worker returns a presentation and staged effect descriptions over the existing MessageChannel request. Added process controls, CTK analysis, workflow and hypertext delegation.

### Why

The process must be independently stoppable and the grant owner must be selected by the host.

### What worked

The CTK probe built a read/add graph with the shared acyclicTypedSSA pass. Offline Chrome reported 3 workers, then 2 after termination of a playing synth, then 0 after closing both remaining package windows.

### What didn't work

Type inference gave never[] for default graph inputs and the message port tuple was mutable. Explicit input and MessageEvent annotations fixed both.

### What I learned

The CTK module verified successfully but the probe did not expose a functions.length field. Keep inspection nodes from the builder.

### What was tricky to build

A continuation must inherit the original host context. The worker returns an effect ID, never an owner or a usable grant.

### What warrants a second pair of eyes

Check cancellation during program mount and mutable browser-owned adapter resources.

### What should be done in the future

Bind subscriptions and surfaces to grant revocation.

### Code review instructions

Read desktop.ts then process.ts then model-compiler.worker.ts. Compare analysis.ts with pulse/src/ctk-validation.mjs.

### Technical details

The first worker build was 1,436,855 bytes. The preceding suite still ended on 189 events, 61 captured bodies and zero pending requests.

## Step 3. Bind revocable subscriptions and graphics

Inventory observed a directory change and Browser rendered a drawing created through the graphics service.

### Prompt Context

**User prompt** See PATCHOS-020 Step 1.

**Assistant interpretation** Bind revocable subscriptions and graphics.

**Inferred user intent** Make each ownership boundary directly observable.

**Commit (code)** d13e2e2

### What I did

Extended the shared kernel context with the issuing grant ID and added an invalidation callback. Added subscriptions in runtime.ts and a signal turn in presentation.ts. Moved audio sampling to instrument.ts and pointer batches to graphics.ts.

### Why

Without a subscription lifetime Scope could retain a player after authority expired. Sending raw pointer events individually would consume the same credits as useful control requests.

### What worked

Typecheck and the offline flow passed. The test cancelled an initial stroke, drew a phase study, saved it, opened a note and resolved its image in Browser. A fresh profile loaded an archive with one installed package and ten nodes.

### What didn't work

A first counter label read 1 directory changes. Switched to a fixed noun label with the count separately displayed.

### What I learned

A stream descriptor can use the kernel grant ID plus method when the recipient checks the subscriber owner and method on attachment.

### What was tricky to build

Closing a model and revoking one grant differ. Only affected subscriptions stop on revocation. Coalescing limits delivery while a worker is occupied.

### What warrants a second pair of eyes

Review whether scoped metadata comparison should use a file change index if directory size grows.

### What should be done in the future

Finish the trusted utilities and verify an explicit revocation while the subscriber is alive.

### Code review instructions

Inspect runtime.listen, model-compiler.worker.ts, files.watch, Scope.tsx and the rAF flush in apps/Paint.tsx.

### Technical details

The graphics adapter retains the DOM canvas. Owner-bound service operations receive data, return stamp timing or a Blob, and never serialize a function.

## Step 4. Complete trusted service calls and review causal budgets

The offline browser exercise passed revocation, worker cleanup and a fresh-profile restore.

### Prompt Context

**User prompt** See PATCHOS-020 Step 1.

**Assistant interpretation** Complete trusted service calls and review causal budgets.

**Inferred user intent** Make each ownership boundary directly observable.

**Commit (code)** 7e2dec9

### What I did

Moved telemetry, journal writes, App Studio builds, registry installation and workspace operations behind grants. Scoped the trusted canvas, settings and install callbacks. Added the negative arithmetic check to check.ts.

### Why

Reading the entire runtime directly from Inspector would evade the authority model. Repeated telemetry IPC polling would add requests to the history under inspection.

### What worked

pnpm typecheck, pnpm workstation, pnpm check:workstation and pnpm check:os passed. Chrome 138.0.7204.168 observed three workers, then two after terminating the playing synth. Revoking files stopped the subscription. The next Save displayed Permission denied. Final original profile had zero workers and zero pending requests.

### What didn't work

Review found that an unsolicited effect could initiate a new root at each continuation. Assigned a host root to each unsolicited batch and retained that object across replies. An intentionally corrupted archive produced the expected hash mismatch.

### What I learned

A worker snapshot can commit before its effect is admitted by the host. Success belongs in the reply handler.

### What was tricky to build

The shell must wait for installation before resolving a launch by ID. A normal editor close must also wait for the draft deletion while the owner still has a grant. Forced termination preserves recovery drafts.

### What warrants a second pair of eyes

Audit host integration during concurrent restore, the bound on in-flight worker calls and full-directory metadata scanning as workloads grow.

### What should be done in the future

Profile the trusted graphics and file adapters before moving more computation out of the desktop thread.

### Code review instructions

Run scripts/01-browser.cjs with the Playwright path. Follow process.ts for the host parent and runtime.ts for grant-backed stream disposal. Compare apps/Inspect.tsx with the telemetry producer in main.tsx.

### Technical details

One package and ten nodes survived the offline archive test. Desktop captions received a pluralization fix after the captures. Final file size was 1,451,941 bytes.

![processes](../sources/screenshots/021-processes.png)

![ctk](../sources/screenshots/021-ctk.png)

![watch](../sources/screenshots/021-watch.png)

![revoked](../sources/screenshots/021-revoked.png)

![paint](../sources/screenshots/021-paint.png)

![note](../sources/screenshots/021-note.png)

![browser](../sources/screenshots/021-browser.png)

![workflow](../sources/screenshots/021-workflow.png)

![restore](../sources/screenshots/021-restore.png)

## Step 5. Publish both service reports and close the tickets

Verified all fourteen published screenshots and the final desktop preview.

### Prompt Context

**User prompt** See PATCHOS-020 Step 1.

**Assistant interpretation** Publish both service reports and close the tickets.

**Inferred user intent** Make each ownership boundary directly observable.

**Commit (code)** vault e45bc3a and 40d49d1

### What I did

Published the worker chapter with nine images and linked both ticket indexes to their guides, reports, scripts and diaries. Related the runtime and application files with docmgr.

### Why

The browser report needs working images after publication. The ticket copy must remain usable offline.

### What worked

Remote main resolved to 40d49d1. Both articles returned HTML and every linked screenshot had the PNG signature. The running preview matched the packed HTML byte for byte. An immediate Markdown reload recovered Session.md through the new journal service.

### What didn't work

The second note initially returned HTTP 404 after the successful push. A later GET returned 200 without another push.

### What I learned

Vault Git availability and public note indexing complete at different times.

### What was tricky to build

Ticket Markdown links point into sources/screenshots. The vault uses relative _assets paths and the website rewrites these under vault-assets.

### What warrants a second pair of eyes

Monitor browser-specific file origin persistence and verify any additional target browsers separately.

### What should be done in the future

Consider profiling large directories before changing the simple scoped notification implementation.

### Code review instructions

Both docmgr doctor runs passed. Compare the acceptance script and captures in PATCHOS-021 with the earlier PATCHOS-020 lifecycle traces.

### Technical details

The vault contains two notes and fourteen new PNGs. The implementation repository and the vault have independent commit histories.

## Step 6. Trace the message route and the program a window mounted

Followed Counter from source through registration and execution, then made that path visible in System Inspector. Tested a separate CTK JavaScript approach to interactive React.

### Prompt Context

**User prompt**

> so we currently still use raw react for the UI, and how could we potentially send JS / say a JS IR over to the UI server, because we need basically full react, it's ok if it's a bit unsafe? or maybe we already have enough JS frontend and IR to use CTK For it?
>
> also, can we in the system inspector show from whom to whom the requests were sent?
>
> And when like we open counter() and we get id: 6
> program: "@main/view" as a message, how does the UI server know where program @main/view is and what its contents are?
>
> so how does counter register the UI program into the desktop? where does that happen? and who lowers it towards WASM when done / how does the UI server render it?

**Assistant interpretation** Explain the actual registration and render path, show the caller of each hop, and test the feasibility of sending a CTK JavaScript program to React.

**Inferred user intent** Establish which parts of the OS work through messages, which still use shared state, and how far the existing compiler can support more expressive applications.

**Commit (code)** 0e18a27

### What I did

Recorded the immediate sender and parent request at submission. Added the process label to event metadata so closed applications retain their identity. The host restores the package sender when dispatching worker effects. Added searchable routes, parent navigation and a View IR button on mount requests. A live lookup uses ui.inspect. The optional history attachment records the resolved program separately from the real input and reply.

### Why

A grant identifies the owner paying for a call. The workflow service can use Terminal's grant to send a directory request. Both identities are necessary to explain the exchange. The short name @main/view is also insufficient without the package selected for the particular window.

### What worked

Typecheck, the workstation build, check:workstation and check:os passed. The offline script followed desktop → ui.mount, registry → desktop.openWindow and launcher → registry.launch, inspected a live view with capture off, then read the mount copy after closing a second Counter. Clearing bodies removed that copy. Terminal remained the owner of workflow → files.list.

![Live program lookup](../sources/screenshots/021-mount-live.png)

![Program captured at mount](../sources/screenshots/021-mount-trace.png)

![A delegated directory call](../sources/screenshots/021-delegated.png)

### What didn't work

The first browser bundle reported `Dynamic require of "node:crypto" is not supported`. CTK's program.ts uses a Node hash for function keys. Compiling source in Node and removing the unused crypto import from the interpreter bundle allowed the browser experiment to run. The separate async function probe reported `an async function (at 0)`. A Promise continuation worked.

### What I learned

A Node-side JSX transform followed by compileSource produced a structured program. Chrome received the program through a MessageChannel, translated it to ign, and ran it through HostRuntime with the real React instance. The saved experiment used seven functions, zero refusals on the component and zero skipped translations. Two clicks produced count 2. The effect ran and cleaned up for 0, 1 and 2. The service reply came from a test port. No new package dialect was installed.

### What was tricky to build

The desktop still resolves the package from the active window table. Looking up the latest installed package could show different source after reinstallation. The history attachment copies the exact bound program and counts it toward the existing capture budget. Snapshot reads are excluded from body capture.

### What warrants a second pair of eyes

A trusted React component on the page can block the desktop and access browser state. The host object supplied to the interpreter is not a security boundary. A production browser compiler would also need a supported browser entry point, a browser-compatible function key, a bundled parser and JSX transform, and validation of the program sent across the boundary.

### What should be done in the future

For a broader React experiment, mount one trusted component against a narrow per-owner OS API and test an Inventory load, a real subscription and cleanup. Keep the accepted syntax explicit before choosing CTK for execution.

### Code review instructions

From the repository root run `node ttmp/*/*/*/PATCHOS-021--*/scripts/02-routing.cjs /path/to/playwright`. From workbench run `node ../ttmp/*/*/*/PATCHOS-021--*/scripts/03-ctk-react.mjs /path/to/playwright`. The experiment used Node 24.18.0, locally resolvable Acorn 8.15.0, esbuild and Chromium via Playwright.

### Technical details

The saved example measured 287 bytes of JSX and 370 bytes after JSX transformation. The diagnostic JSON with Maps represented as entries measured 33,224 bytes. That number measures a verbose serialization, not MessageChannel traffic. The existing desktop still executes view/1 and action/1 with the model worker. sdk.ts packages the programs, main.tsx registers the package, desktop.ts mounts it, runtime.ts resolves the name, presentation.ts evaluates the tree and View.tsx renders it.

## Step 7. Read CTK expressions as instructions

Added a compact view of each existing analysis graph and kept the YAML record accessible.

### Prompt Context

**User prompt**

> can we toggle between a more assembly listing ilke view of the CTK IR and the yaml view? This is a bit hard to read:
>
> verified: "CTK · SSA and reachable DAG"
> execution: "Action interpreter"
> graphs:
>   - name: "@main/view"
>     nodes:
>       - id: 0
>         op: "read"
>         type: "u32"
>         field: "count"
>         inputs: []
>       - id: 1
>         op: "dynamic"
>         type: "dynamic"
>         operation: "formatInt"
>         inputs:
>           - 0
>   - name: "@main/up"
>     nodes:
>       - id: 0
>         op: "read"
>         type: "u32"
>         field: "count"
>         inputs: []

**Assistant interpretation** Make a program readable one expression per line while preserving access to the complete record.

**Inferred user intent** Compare computations and follow operands without scrolling through nested records.

**Commit (code)** 9ff7a74

### What I did

Added Listing and YAML controls under Live UI → CTK. Grouped instructions by program with an optional single-program filter. Extracted InstructionText from Trace.tsx so Pulse, Wasm and UI expressions share the existing compiler workbench highlighter.

### Why

The analysis report already contains all operand IDs, types and field names. Changing the renderer avoids recomputing the graph.

### What worked

Typecheck, the packed workstation build and check:workstation passed. The offline routing exercise also checked both formats, selected @main/up, and found three neighbors of ui.add in Counter.

![Listing with selected addition](../sources/screenshots/021-listing.png)

![The same graph shown in YAML](../sources/screenshots/021-yaml.png)

### What didn't work

The original YAML required multiple screens to inspect a single short handler. Both Counter programs now fit together at the tested desktop size.

### What I learned

Reading the operation detail makes dynamic expressions such as formatInt recognizable. The dynamic type remains visible.

### What was tricky to build

The node numbering starts over for each graph. The selection uses both program name and local ID, preventing unrelated nodes from receiving highlights.

### What warrants a second pair of eyes

Review long variable names and large collection literals in user-authored packages.

### What should be done in the future

Consider source spans if the analysis begins to preserve builder locations.

### Code review instructions

Compare apps/Live.tsx and analysis.ts. Click ui.add, switch to YAML, then filter the listing to @main/up. No new compiler or execution path is involved.

### Technical details

The assembly-style mnemonics are presentation labels for the expression graph. ui.formatInt describes a dynamic operation. These lines are distinct from target instructions emitted for DSP or brushes.
