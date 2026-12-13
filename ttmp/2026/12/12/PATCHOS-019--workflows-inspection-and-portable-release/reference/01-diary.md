---
Title: Diary
Ticket: PATCHOS-019
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/workstation/apps/IR.jsx
      Note: Implementation
    - Path: repo://workbench/workstation/apps/Settings.jsx
      Note: Implementation
    - Path: repo://workbench/workstation/apps/Terminal.jsx
      Note: Implementation
    - Path: repo://workbench/workstation/archive.ts
      Note: Implementation
    - Path: repo://workbench/workstation/workflow.ts
      Note: Implementation
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T15:42:29.319176313-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Specify workflows inspection and portable release

A user creates a note, edits its illustration and installs an application that searches notes. Tomorrow they open a new browser profile. A useful export reproduces the bytes, the saved application and its logical settings. The old browser's database keys, live handles and authorization decisions must not become the authority of the new installation. The terminal and inspector make the distinction visible.

### Prompt Context

**User prompt** See PATCHOS-015 Step 1 for the verbatim request.

**Assistant interpretation** Run inspectable typed workflows and service reports.

**Inferred user intent** Round-trip applications and workspaces offline.

**Commit (code)** 5181e4f is the starting design revision.

### What I did

Read handbook §§11–17 and compared inspection.ts Trace.tsx os/aggregate.ts os/project.ts under workbench with the requested behavior. Wrote the intern guide and staged the exit criteria.

### Why

This milestone accepts typed Pipe plans and their textual command syntax, scoped telemetry rows, locally authored or inert app bundles and bounded `patchos.workspace/1` archives. Use §§11–17 for the command, reducer and package vocabulary. The HTTP deployment and the offline build use the same runtime. The latter must work without contacting a server.

### What worked

Confirmed the handbook import and ticket links. Reviewed Form Skate app/skate.css and workbench/document.mjs.

### What didn't work

No design command failed. The API examples are targets for implementation.

### What I learned

Exercise the same filtered listing through a command and the fluent API. Cancel during a long scan, confirm a destructive request and inspect its actual trace. Compare a valid and rejected Pulse edit. Inspect at least two other dialects, tracing each report to the installed revision. Check that a background task is visible and that killing the owner releases subscriptions and resources.

### What was tricky to build

Separating the host and package responsibility is central to Workflows inspection and portable release.

### What warrants a second pair of eyes

Finally export the illustrated note, its PNG, a score and an independently authored app. Import in a clean profile and compare byte hashes and app definitions. Try a modified hash and a path escape. Confirm that the prior workspace remains readable. Run the built HTML with networking disabled and repeat stable-origin persistence separately. Retain actual results against §16.2. The fact that the file opened is insufficient evidence for durable storage or complete cleanup.

### What should be done in the future

Run inspectable typed workflows and service reports. Then round-trip applications and workspaces offline.

### Code review instructions

Read design-doc and start with workbench/inspection.ts.

### Technical details

TERM-01, INSPECT-01, PKG-01, SEC-01, LIFE-01, PORT-01 are the primary gates.
## Step 2. Implement workflows inspection and portable release

Built Terminal, System Inspector, IR Studio and Settings. Packages and files share one IndexedDB transaction during restore.

### Prompt Context

**User prompt** See PATCHOS-015 Step 1.

**Assistant interpretation** Run inspectable typed workflows and service reports.

**Inferred user intent** Round-trip applications and workspaces offline.

**Commit (code)** This entry accompanies the milestone implementation. See the next checkpoint or the parent changelog for its commit.

### What I did

- workbench/workstation/workflow.ts
- workbench/workstation/archive.ts
- workbench/workstation/apps/Tools.tsx
- workbench/workstation/apps/Settings.tsx
- workbench/workstation/apps/IR.tsx
- workbench/workstation/files.ts

### Why

A user creates a note, edits its illustration and installs an application that searches notes. Tomorrow they open a new browser profile. A useful export reproduces the bytes, the saved application and its logical settings. The old browser's database keys, live handles and authorization decisions must not become the authority of the new installation. The terminal and inspector make the distinction visible.

### What worked

Chrome compiled a 180 B module, measured 2.28 ms offline per second, profiled the Mid graph, rejected a tampered archive and restored the original seven entries in another profile.

### What didn't work

The Node probe lacked Uint8Array.fromBase64. A directory table alone would also miss package persistence.

### What I learned

Used a big-endian four-byte length, bounded UTF-8 manifest and raw SHA-256-addressed blobs. Profile counts run independently of timing. Source measurements are for a 440 Hz test tone.

### What was tricky to build

Built Terminal, System Inspector, IR Studio and Settings. Packages and files share one IndexedDB transaction during restore.

### What warrants a second pair of eyes

Expand static pipeline verification, service coverage and full handbook acceptance evidence.

### What should be done in the future

Keep the remaining acceptance evidence open until it is demonstrated. Recheck the cross-application scenarios.

### Code review instructions

Run pnpm typecheck and pnpm workstation under workbench. From the repository root run node with scripts/01-browser.cjs in this ticket followed by the path to Playwright. Inspect workflow.ts first.

### Technical details

TERM-01, INSPECT-01, PKG-01, SEC-01, LIFE-01, PORT-01 · Handbook sections 11–17. Used a big-endian four-byte length, bounded UTF-8 manifest and raw SHA-256-addressed blobs. Profile counts run independently of timing. Source measurements are for a 440 Hz test tone.

## Step 3. Inspect program source and follow requests between owners

Packed application sources and added opt-in request capture, YAML views, changes and a delegated compiler call.

### Prompt Context

**User prompt** “make sure this is a slick OS, visually and implementation wise. we are breaking new ground, no quality compromise”

**Assistant interpretation** Inspect program source and follow requests between owners.

**Inferred user intent** Keep the workbench programmable and legible.

**Commit (code)** See the parent changelog for the implementation commit.

### What I did

Added trace hooks in the shared kernel and retained bounded histories only in the trusted inspector.

### Why

The user asked to see program contents and how each call changed. They requested YAML and syntax highlighting.

### What worked

Two Play calls differed at notes[0].midi and wave. Tracing the second root found its compiler. The YAML editor recompiled the captured filter. A new package survived archive import into a fresh profile.

### What didn't work

The default YAML grammar styled property names alone. The command fixture used an obsolete table selector after the Requests redesign.

### What I learned

A grammar probe distinguished keys, quoted strings and plain scalar tokens. The alias probe rejected YAML references.

### What was tricky to build

Keeping the audio compiler visible required real nested broker dispatch and the same owner credit.

### What warrants a second pair of eyes

Avoid recording document text unless intended. Imported source is untrusted.

### What should be done in the future

Test running instances across package replacement.

### Code review instructions

Review capture.ts, apps/Inspect.tsx, apps/Data.tsx, os/kernel.ts. Run scripts/03-trace.cjs with a Playwright module path.

### Technical details

Capture uses one package-sized ring. Binary data is summarized, large replies omitted, and the trace is absent from archives.

### Workstation evidence

Captured in Chrome at 1440 × 900. See the baseline report in PATCHOS-014 for the recorded interaction and its limitations.

![Trace](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-trace.png)

![Changes](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-changes.png)

![Reply](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-reply.png)

![Compile](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-compile.png)

![Pulse](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-pulse.png)

![Graph](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-graph.png)

![Wasm](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-wasm.png)

![Settings](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-settings.png)

![Terminal](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-terminal.png)

![Handler](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-handler.png)

![Wire](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-wire.png)
