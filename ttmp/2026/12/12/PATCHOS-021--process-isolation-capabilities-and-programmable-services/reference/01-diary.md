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
