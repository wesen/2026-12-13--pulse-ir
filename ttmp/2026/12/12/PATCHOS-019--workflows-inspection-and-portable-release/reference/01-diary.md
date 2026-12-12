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
    - Path: repo://workbench/workstation/apps/IR.tsx
      Note: Implementation
    - Path: repo://workbench/workstation/apps/Settings.tsx
      Note: Implementation
    - Path: repo://workbench/workstation/apps/Tools.tsx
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
