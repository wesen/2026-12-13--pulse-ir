---
Title: Implementation diary
Ticket: PATCHOS-028
Status: active
Topics:
    - patchos
    - backend
DocType: log
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Design reasoning, probe evidence and delivery for PATCHOS-028."
LastUpdated: 2026-12-13T18:09:46.806300459-05:00
WhatFor: "Preserve the investigation and implementation history."
WhenToUse: "Read before resuming PATCHOS-028."
---

# Implementation diary

## Step 1. Find the shortest route from a component to Slop

I followed the call path for two operations that a Score Notes application could perform. One generates a description. The other stores a named project. The design keeps both operations behind the existing package grants and records the different authorization and cancellation rules at the remote boundary.

The critical question was whether we needed a new class of long-running jobs. An experiment with the real broker showed we can reuse a deadline hold and keep the request observable.

### Prompt Context

**User prompt (verbatim)**

> Ok, create 3 tickets, and Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable.
> (for each ticket)
>
> the document is detailed, the design is sharp, composable, simple, elegant, on point, effective.

**Assistant interpretation** — Write a standalone design and implementation guide for PATCHOS-028, connect it to the other two tickets and deliver it to reMarkable.

**Inferred user intent** — Give an intern a concrete starting point, keeping the implementation small enough to follow from the application to its host.

**Source revision** — `b273e30`. This step covers design and investigation only.

### What I did

- Inspected `workbench/workstation/runtime.ts`, `ReactSession.tsx`, `workbench/os/kernel.ts` and the hosted writer in `workbench/document.mjs`.
- Compared `workbench/workstation/app.json` to the earlier agent-enabled manifests. Read `slop help app-manifest`, `capability-slop`, `capability-sample` and `actors` via the installed CLI.
- Added `scripts/01-deadline.mjs` and ran it against the unmodified kernel with Node 24.18.0.

### Why

A generic call right with a free-form action name would hide authority from the desktop grant screen. I used one method per published action. A separate live output preserves the working static mount because Slop classifies manifests with an actor or capability as live.

### What worked

The probe ran two calls delayed until 100 ms after the current 5,000 ms deadline. The ordinary job returned `Request timeout`. The held job returned `reply`. The revocation case printed `Revoked aborted true outstanding 0`. The expected timeout was a control.

### What didn't work

The first `node scripts/01-deadline.mjs` invocation using the ticket path produced `Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/home/manuel/code/wesen/2026-12-13--pulse-ir/ttmp/workbench/os/kernel.ts'`. The relative import stopped one level too early. I corrected the path to ascend six levels from the scripts directory and reran the probe successfully.

### What I learned

The page receives actor access through `claude.use("slop")`. Its agent and one-shot model capabilities require separate declarations even though the same policy cell controls spending.

### What was tricky to build

An actor mutation may finish after its window closes. The design releases local holds on abort, keeps the operation's outcome distinct from delivery and reads back a revision before a new save. Child calls also need the parent's capture privacy flag.

### What warrants a second pair of eyes

Check the registry of public action names, the server's use of `ctx.visitor` and the handling of a rejected SDK promise containing private text.

### What should be done in the future

Build the live output and exercise actor scopes and model availability in a development store. No Slop deployment, model spend or policy change was performed.

### Code review instructions

Start with the [design guide](../design-doc/01-connecting-patchos-programs-to-slop-actors-and-models.md) and follow its file references. Review the [probe](../scripts/01-deadline.mjs) against the experiment in the guide. Run `docmgr doctor --ticket PATCHOS-028 --stale-after 30` to check ticket metadata.

### Technical details

The actual test used queued request IDs 3, 5 and 7. The third reached dispatch before revocation. The kernel releases the pending entry on revoke even when the deadline is held.

## Step 2. Check the guide and deliver the PDF

I reviewed the complete guide and its examples, checked the supporting references and delivered one independent PDF to the ticket folder. I kept the implementation tasks open.

### Prompt Context

**User prompt (verbatim)** — See Step 1.

**Assistant interpretation** — Deliver the design guide for this ticket with a table of contents.

**Inferred user intent** — Read the design separately on reMarkable and return to the tracked guide for implementation.

### Evidence and commits

- `docmgr doctor --ticket PATCHOS-028 --stale-after 30` passed. I parsed the frontmatter, checked the example syntax and compared existing file references with the working tree at `b273e30`.
- `remarquee upload bundle` used `--toc-depth 2 --non-interactive`. The cloud service returned the following receipt.

```text
OK: uploaded PATCHOS-028 Slop Actor Actions and Model Calls.pdf -> /ai/2026/12/13/PATCHOS-028
```

### Noteworthy decisions or failures

I clarified the late-reply path, the cancellation race and propagation of private capture policy to descendants. Cloud delivery does not establish physical device synchronization.

### Remaining requirements and next action

See [tasks](../tasks.md) for the implementation sequence.

## Step 3. Connect the desktop to an isolated Slop application

I implemented the live release beside the offline and site outputs. The first consumer is Score Notes, a compiled package that opens the Synth Studio project, makes an explicit model request for an editable excerpt and saves source to the signed-in user's collection. The server and credentials used here are confined to a new local development instance.

### Prompt Context

**User prompt (verbatim)** — “Now work on them, commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill) Parallelize f you want.”

**Assistant interpretation** — Implement the design in PATCHOS-028 and preserve reproducible evidence as the code changes.

**Inferred user intent** — Give a PatchOS program a working Slop interface and let a person inspect and approve a coding turn.

**Commit (code)** — `6c34a96` — PATCHOS-028 Add a live Slop build, visitor projects and one-shot model calls

### What I did

- Installed the actor and llm endpoints before package loading. Added `workstation/live/app.json` and `actor.js`. Kept the static manifest and made the common document writer emit the additional live directory.
- Extended kernel context and capture with a host-owned redaction decision that travels to child requests. Reused deadline holds with abort cleanup.
- Started `slop serve --local --llm fake` in tmux on loopback port 18328. Pushed `workbench/dist/workstation-live` to its new store, granted guest view and member interact and enabled sample for members in the isolated server only.

### Why

The workstation's ordinary HTML cannot acquire Slop objects on the static host. A second mount is cheap and preserves the existing site. The actor derives its document path from the server visitor. Only explicitly published action names become grant rights.

### What worked

The server returned an empty broken field for its three-file deployment. `slop call patchos-live saveProject` and `listProjects` returned revision 1 for the CLI visitor. The Chrome script `scripts/02-live.cjs` saw the guest's disabled Save button. It then used fresh signed-in visitors. Both independently created and loaded Morning revision 1 and received `default · complete`. The first also saved revision 2. The [Score Notes capture](../sources/screenshots/score-notes.png) shows the synthetic provider's answer.

### What didn't work

The early `pnpm check:workstation` saw the concurrent UI registration before the endpoint existed and reported `Error: No public import for agent`. The first live run also logged this error and timed out waiting for `echo:`. Slop's fake sample response was `slop is connected.`, whereas its agent echoes prompts. I corrected the sample assertion and reran both visitors. Registering the actual agent in the next milestone cleared the package check. `slop help login` returned `Unknown help topic [login]`. The installed command for the test server uses `slop auth login --local`.

### What I learned

One actor can support many packages. The kernel can reject an undeclared call before Slop sees it. The actor must still authorize each actual visitor, including a direct CLI caller.

### What was tricky to build

The hold must release even if a server call remains outstanding when the owner disappears. The helper races the abort signal and disposes its listener in a finally block. The actor's server-side transaction can still commit after local cancellation.

### What warrants a second pair of eyes

Check the visitor path and validation in the actor. Inspect the descendant privacy rule independently of grant validation. Confirm a routine Counter mount still shows its executable.

### What should be done in the future

Integrate the page conversation service and run the completed workstation in all three delivery modes.

### Code review instructions

Read `workbench/workstation/slop.ts`, `live/actor.js` and `apps/ScoreNotes.jsx`. Run `scripts/02-live.cjs` with the Playwright module path against the isolated live mount. Use only the test backend.

### Technical details

Node 24.18.0 and Chrome with the Slop fake backend. The initial live build was 2,273,952 HTML bytes. The test used no provider tokens. The two visitors used independent sign-ins and the test name was held constant.
