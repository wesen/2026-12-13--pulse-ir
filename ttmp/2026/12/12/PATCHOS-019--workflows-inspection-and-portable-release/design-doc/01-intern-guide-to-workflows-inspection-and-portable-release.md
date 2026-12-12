---
Title: Intern guide to workflows inspection and portable release
Ticket: PATCHOS-019
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-014--patchos-workstation-v3/sources/patchos-workstation.md
      Note: Normative handbook
    - Path: repo://workbench/Trace.tsx
      Note: Current implementation reference
    - Path: repo://workbench/inspection.ts
      Note: Current implementation reference
    - Path: repo://workbench/os/aggregate.ts
      Note: Current implementation reference
    - Path: repo://workbench/os/project.ts
      Note: Current implementation reference
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T15:42:28.898803499-05:00
WhatFor: ""
WhenToUse: ""
---

# Intern guide to workflows inspection and portable release

This is the implementation guide for milestone 5 of PatchOS Workstation. The design baseline is commit 5181e4f. New paths below are proposed under workbench/workstation. Existing paths are relative to workbench unless otherwise indicated. For the complete schemas consult the imported patchos-workstation.md in PATCHOS-014, sections 11–17. The walkthroughs describe acceptance targets. Measured outcomes belong in the implementation diary.

## What must survive an export?

A user creates a note, edits its illustration and installs an application that searches notes. Tomorrow they open a new browser profile. A useful export reproduces the bytes, the saved application and its logical settings. The old browser's database keys, live handles and authorization decisions must not become the authority of the new installation. The terminal and inspector make the distinction visible.

This milestone accepts typed Pipe plans and their textual command syntax, scoped telemetry rows, locally authored or inert app bundles and bounded `patchos.workspace/1` archives. Use §§11–17 for the command, reducer and package vocabulary. The HTTP deployment and the offline build use the same runtime. The latter must work without contacting a server.

## One execution path for commands

```text
text command -> parse ---+
                         +-> checked Pipe -> service calls
fluent builder ----------+         |               |
                                  pages           records
                                    |               |
                                Terminal        Reduce -> Inspector
```

An author might request a listing of Markdown file names. A shell user can type the equivalent command. Parse the textual form into the same representation returned by `pipe.program(name)`. Keep each stage's input and output types available to the verifier. The parser handles quoting and stage order. It must never execute text as JavaScript. Resolve directory names through the caller's existing grants. Limit traversal, output bytes and pending calls independently.

- `pipe.program().import().from().filter().map().call().take().collect()` builds a typed stage graph. A consumer can stop early, so release the input cursor at termination.
- `workflow.run` starts a task owned by the calling instance. Cancellation propagates to pending work. Preserve confirmed changes and distinguish them from remaining work.
- `reduce.program().event().state().onEvent().snapshot().limits()` defines a bounded observer. A reducer can count denied requests per destination. Never let the reducer feed its own bookkeeping back into its input.
- `telemetry` exposes permitted metadata. A selected trace row identifies an owner, root, request, revision and phase. Request bodies may include private document bytes and should not appear in a general feed.

## Inspecting actual work

Read `workbench/inspection.ts` before designing the new view. The Pulse path contains links from an operation to its operands, consumers and compiler origins. These are three different relations. An incoming argument explains what value a helper received. A compiler origin explains which earlier operation contributed to a generated instruction. A causal request root explains which user action caused the installation.

The existing `Trace.tsx` and `os/studio.tsx` already show compiler evidence. Extend the report contract to include the artifact identity, checked wire, resource facts, active revision and backend for every installed dialect. Present a bounded action plan or brush footprint for interpreted languages. Display Wasm only for code that has actually been compiled. Keep an invalid draft in the editor without attributing the active application's report to the rejected text.

Use `workstation/workflows.ts` for resumable command execution and `workstation/apps/` for the terminal, settings and developer tools. Use the SDK worker from milestone one for trusted single-script builds. Preserve editable source separately from the installed package. First validate a candidate and show permission changes. Only an explicit installation publishes it.

## Workspace restoration

The old `workbench/os/project.ts` exports five strings and a scalar. A workspace has multiple immutable files, application definitions and optional recovery records. For the first release use a versioned manifest and content-addressed bytes. ZIP is optional. A simple JSON container avoids a separate decompression path. Enforce limits before decoding large payloads and recompute hashes from the bytes. A digest verifies identity and does not authenticate an author.

```text
read a bounded archive
decode records, names, versions and asset references
reject duplicate IDs, cycles and escaping paths
validate file hashes and every inert package
create an inactive workspace with new object bindings
publish the active workspace only after storage commits
prompt for new permissions when launching applications
```

A failed restore must leave the prior workspace usable. Stage the records before switching, or use one atomic IndexedDB transaction that includes all the replacement writes. Close outstanding document sessions before permitting new edits against a restored root. Keep live capabilities, subscriptions, voice nodes, cursor offsets and executing scripts out of the archive. The clipboard likewise transfers typed content or a deliberately mediated reference. It cannot mint ambient access.

## Release review

Exercise the same filtered listing through a command and the fluent API. Cancel during a long scan, confirm a destructive request and inspect its actual trace. Compare a valid and rejected Pulse edit. Inspect at least two other dialects, tracing each report to the installed revision. Check that a background task is visible and that killing the owner releases subscriptions and resources.

Finally export the illustrated note, its PNG, a score and an independently authored app. Import in a clean profile and compare byte hashes and app definitions. Try a modified hash and a path escape. Confirm that the prior workspace remains readable. Run the built HTML with networking disabled and repeat stable-origin persistence separately. Retain actual results against §16.2. The fact that the file opened is insufficient evidence for durable storage or complete cleanup.

## Build and handoff

Initialize the compiler-toolkit submodule, run `pnpm install --frozen-lockfile` from workbench, then use `pnpm typecheck` and the planned `pnpm workstation` target. Open workstation/dist/patchos.html in Chromium. Keep a small browser exercise under this ticket's scripts directory. Record the observed result, program revision and limitations against TERM-01, INSPECT-01, PKG-01, SEC-01, LIFE-01, PORT-01 in the diary. Refer to PATCHOS-014 for dependencies across the five milestones.
