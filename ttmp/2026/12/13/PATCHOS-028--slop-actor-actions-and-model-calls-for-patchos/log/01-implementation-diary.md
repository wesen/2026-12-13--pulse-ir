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
