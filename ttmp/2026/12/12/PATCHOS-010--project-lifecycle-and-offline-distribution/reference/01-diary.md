---
Title: Diary
Ticket: PATCHOS-010
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/os/README.md
      Note: Integration and verification
    - Path: repo://workbench/os/main.tsx
      Note: Integration and verification
    - Path: repo://workbench/os/project.ts
      Note: Implementation
    - Path: repo://workbench/os/rack.ts
      Note: Integration and verification
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:51.965662127-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Project lifecycle and offline distribution

The identity of a live voice depends on its browser context, a private worker connection and a particular kernel table. None has a portable meaning. A saved project must instead carry the information needed to reconstruct an equivalent installation.

### Prompt Context

**User prompt** See PATCHOS-001 diary, Step 2, for the verbatim series request.

**Assistant interpretation** Round trip a project with fresh authority, exercise reset and open the packaged app offline.

**Inferred user intent** What survives an export when authority and browser resources must stay local?

**Starting revision** `3554e52`. This entry and the implementation share the milestone commit.

### What I did

- `workbench/os/project.ts`
- `workbench/os/main.tsx`
- `workbench/os/rack.ts`
- `workbench/os/README.md`

Export enumerates four fields. The version selects the project grammar. The programs map holds five independently decodable strings. The ordered connection list describes the fixed topology. Tone records the selected scalar. A half-written draft is deliberately absent. This means a user can save the audible program even while the editor contains a syntax error, provided the installed revision is also the one running.

### Why

Validate before changing the application. Create fresh owners, stop existing audio on teardown and release workers. Serializing the runtime store would retain stale identities and unportable references.

### What worked

Ran `pnpm typecheck && pnpm check:os && pnpm os` from workbench. Chrome 138.0.7204.168 in offline mode exported Tone 0.44 with exactly the four documented fields. The test revoked Synth, imported silently, played again and applied a new Glass score. Destroy reported zero workers. Reset returned to five live workers, zero recorded events and stopped audio. The subsequent build with lifetime cancellation produced 1,039,204 bytes before agent integration.

### What didn't work

The first Playwright text assertion timed out after 4500 ms. Browser output showed Tone and 0.44 separated by an input element. Scoping the locator to the widget label and matching its value fixed the check. The injected grant case was rejected by the project parser.

### What I learned

A simple reload is a weak test. Revoking the old Synth grant before importing makes the distinction observable. Play after import must use a newly granted endpoint. It should also require an explicit user action even when the file was exported during playback. A new namespace may allocate the same small integer labels. Authority depends on object identity inside the new kernel.

### What was tricky to build

A file is checked before reading when its size is known, and again as UTF-8 before parsing. The outer object must have the exact expected fields. The shell verifies each program through its owning service in preview mode and displays the requested connections. Approval creates a fresh application owner and new workers. The previous owner cancels pending calls, closes its player, releases polling timers and terminates its workers. This sequence uses local verification plus explicit provisioning instead of trusting a saved verified flag.

### What warrants a second pair of eyes

A valid project may still request surprising Play behavior from a permitted widget. Inspect its handlers before granting access. The export format preserves installed programs rather than stale runtime handles or an exact recording of the current audio history.

### What should be done in the future

Next milestone — Coding agent and Slop integration.

### Code review instructions

Start with `workbench/os/project.ts` near line 1 and follow the sequence below. The full report is in go-go-parc under `Projects/2026/12/12/PROJECT REPORT - PATCHOS-010 Project lifecycle and offline distribution - A Technical Deep Dive.md`.

### Technical details

Export → decode → validate → explicit provisioning → silent project
