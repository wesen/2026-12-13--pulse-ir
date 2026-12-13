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
RelatedFiles: []
ExternalSources: []
Summary: "Design reasoning, probe evidence and delivery for PATCHOS-030."
LastUpdated: 2026-12-13T18:09:47.826082622-05:00
WhatFor: "Preserve the investigation and implementation history."
WhenToUse: "Read before resuming PATCHOS-030."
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
