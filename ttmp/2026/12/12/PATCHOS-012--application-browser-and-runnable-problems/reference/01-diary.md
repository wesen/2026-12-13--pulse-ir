---
Title: Diary
Ticket: PATCHOS-012
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/Editor.tsx
      Note: Integration and verification
    - Path: repo://workbench/os/ApplicationsBrowser.tsx
      Note: Integration and verification
    - Path: repo://workbench/os/applications.ts
      Note: Implementation
    - Path: repo://workbench/os/check.ts
      Note: Integration and verification
    - Path: repo://workbench/os/main.tsx
      Note: Integration and verification
    - Path: repo://workbench/os/studio.tsx
      Note: Integration and verification
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:37:12.732258824-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary
**User prompt (verbatim)**

can i see the code of the application? can we have an application browser maybe? to start and view different problems

## Step 1. Application browser and runnable problems

The application browser separates reading source from installing it. To observe the distinction, start the bass sequence and inspect the counter. The transport continues to advance while the reader studies a completely different event program. Starting the counter then releases the audio resources and creates fresh service state.

### Prompt Context

**User prompt** See PATCHOS-001 diary, Step 2, for the verbatim series request.

**Assistant interpretation** Browse a second application while playing, inspect its code and launch it.

**Inferred user intent** How can a reader inspect the source of another application while the current one is playing?

**Starting revision** `ba895f0`. This entry and the implementation share the milestone commit.

### What I did

- `workbench/os/applications.ts`
- `workbench/os/ApplicationsBrowser.tsx`
- `workbench/os/main.tsx`
- `workbench/os/studio.tsx`
- `workbench/Editor.tsx`
- `workbench/os/check.ts`

A programmer can ask three distinct questions about source. What is installed? What have I typed? What would another project install? The browser reads the first and third directly from program strings. IR Studio retains the draft separately in Redux. A draft may contain an incomplete expression, so silently substituting it for installed source would misrepresent the active program.

### Why

Reuse the project representation in project.ts. A dropdown of score presets could demonstrate different melodies, but a problem about permissions requires different telemetry and a problem about counting requires different controls. A project makes those choices together.

### What worked

Ran `pnpm typecheck && pnpm check:os && pnpm os` from workbench. Chrome opened the native dialog and CodeMirror reported readOnly true in isolated probes. The offline run inspected Glass staircase during playback, started Pair counter, observed Total · 2 and five workers, then started Signal energy silently and reached Playing on request. All six examples passed the program checks.

### What didn't work

The original single-program example selector could change one draft but could not coordinate a new view, score and scope. A hardcoded bass label also survived a project change. The browser now supplies a title separately from the serialized document.

### What I learned

Glass staircase changes both the pitch calculation and the canvas program. Its repeating four-note pattern and bright filter make it possible to study modular arithmetic by listening. The Signal energy project instead fills every step and changes the decay to keep the waveform visible between attacks. In both cases the application is defined entirely by the checked strings and a parameter.

### What was tricky to build

A second problem concerns resource ownership. A naive preview could construct a second Rack and render its controls. That would allocate workers and authorize connections merely to show text. Here the only new state is a selected item and program name. The native dialog handles focus. CodeMirror renders the selected string with read-only state and an uneditable content surface. Dismissing the dialog releases the view without changing the owner.

### What warrants a second pair of eyes

Starting an example replaces drafts. Export preserves the installed project only. A title is session metadata. Imported projects display a generic title. The catalogue uses the same mono services for every example.

### What should be done in the future

Next milestone — JavaScript builders and editable melodies.

### Code review instructions

Start with `workbench/os/applications.ts` near line 1 and follow the sequence below. The full report is in go-go-parc under `Projects/2026/12/12/PROJECT REPORT - PATCHOS-012 Application browser and runnable problems - A Technical Deep Dive.md`.

### Technical details

Applications → project strings → read-only Editor → Start application → new Rack → IR Studio
