---
Title: Diary
Ticket: PATCHOS-009
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/Editor.tsx
      Note: Integration and verification
    - Path: repo://workbench/Trace.tsx
      Note: Integration and verification
    - Path: repo://workbench/os/kernel.ts
      Note: Integration and verification
    - Path: repo://workbench/os/rack.ts
      Note: Integration and verification
    - Path: repo://workbench/os/studio.tsx
      Note: Implementation
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:51.564676112-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Desktop and linked studios

In the running instrument, select a Prepare record. The inspector restricts its display to that request’s causal root. The associated program selector opens Pulse. Select fmul in the JSON and then Wasm. The highlighted f32.mul in the capture belongs to the filter, while the nearby integer multiplies compute addresses.

### Prompt Context

**User prompt** See PATCHOS-001 diary, Step 2, for the verbatim series request.

**Assistant interpretation** Navigate real rows and requests, edit a program, reject a draft and revoke a grant in Chrome.

**Inferred user intent** How can a user explain one sound from a specific click?

**Starting revision** `beb8a24`. This entry and the implementation share the milestone commit.

### What I did

- `workbench/os/studio.tsx`
- `workbench/os/rack.ts`
- `workbench/os/kernel.ts`
- `workbench/Trace.tsx`
- `workbench/Editor.tsx`

![Tracing a live PatchOS request to a floating-point multiplication](_assets/patchos-trace.png)

### Why

Reuse the dock, CodeMirror and Pulse stage listings. Join causal records to the current service and revision. Keep Verify separate from Apply so editing a failed draft leaves the accepted artifact accessible.

### What worked

Ran `pnpm typecheck && pnpm os` from workbench. The Chrome script in PATCHOS-009 started playback, changed Tone to 0.44, installed Bars as frame revision two, followed Prepare to Pulse and selected the multiplication before opening Wasm. An empty object failed Pulse verification. After Stop and revocation, Play gave Authority denied. The final screenshot shows the earlier active phase of that run.

### What didn't work

The first instrument grid used the class patch. The browser measured a 1,020-pixel minimum content width in a 546-pixel tile. Existing styles made the right-hand controls inaccessible without scrolling. Renaming the class to instrument and using an explicitly shrinkable grid restored the sixteen steps in the visible pane.

### What I learned

Clicking a trace record selects the associated current program only when the recorded revision matches. The trace cannot reconstruct a discarded historical program. Pinning a value records a selection for comparison. Revision identity matters because dense numeric IDs are meaningful only within one compiler report. The profile command renders the accepted phrase in a separate instance so it cannot change the audible filter state.

### What was tricky to build

The lower left panel records a sequence of requests. The number shared across Event, Play, Prepare and Activate identifies their causal root. Each request also has its own request number. A reply belongs to one request. The number attached to a service shows the installed revision observed at that boundary. A later observation of the same service is not evidence that it processed the same request.

### What warrants a second pair of eyes

The diagnostic trace retains compact rows, not a snapshot of every previous source. The selected revision describes the observed installation. Reconstructing a complete historical build after multiple replacements would require an explicit retention policy.

### What should be done in the future

Next milestone — Project lifecycle and offline distribution.

### Code review instructions

Start with `workbench/os/studio.tsx` near line 147 and follow the sequence below. The full report is in go-go-parc under `Projects/2026/12/12/PROJECT REPORT - PATCHOS-009 Desktop and linked studios - A Technical Deep Dive.md`.

### Technical details

Patch Studio → IR Studio → System Inspector → selected program
