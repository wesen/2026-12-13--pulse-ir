---
Title: PatchOS browser operating system and programmable services
Ticket: PATCHOS-001
Status: complete
Topics:
    - pulse
DocType: index
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-001--patchos-browser-operating-system-and-programmable-services/sources/patchos-design.md
      Note: Original handoff
    - Path: repo://workbench/inspection.ts
      Note: Lineage and measurements
    - Path: repo://workbench/pulse/src/ctk.mjs
      Note: Reusable compiler
    - Path: repo://workbench/session.ts
      Note: Revision ownership
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:49:42.421201361-05:00
WhatFor: ""
WhenToUse: ""
---

# PatchOS browser operating system and programmable services

PatchOS is a self-contained browser desktop where an application is a bundle of programs installed in services. Each service checks the program that uses its resources. A small kernel routes typed messages, accounts for work and checks revocable permissions. The first application is a playable sixteen-step bass instrument.

## The first complete path

Patch Studio's installed event handler sends a score reference to Synth. Synth computes notes and generates Pulse. Audio validates Pulse independently, compiles it to Wasm and activates a prepared voice. Graphics turns authorized audio snapshots into a scope. Telemetry reduces actual events into counters. IR Studio lets the user inspect, verify and apply edits. System Inspector follows a click across messages, grants, revisions and compiler operations.

**Acceptance test.** Terminate the authoring worker after installation. Play, Stop, Tone, the scope and the monitor must still work. Revoke control and show the next denied request. Export and reopen the project with fresh permissions and silent audio.

## Reuse and implementation order

Start a sibling PatchOS entry point in this repository. Keep the Pulse demo runnable. Share the existing verifier, CTK compiler, worklet, inspection data, dock, editor and single-file build where both applications need them. Replace the single current build and direct player calls with per-owner installations and explicit preparation and activation. Share validation helpers when two concrete services need them. Keep each service's program format small enough to check independently.

Start with a counter that exercises real messaging and revocation. Next make Play reach the existing audio path through Synth. Add the programmable scope, telemetry and inspection views around that working trace. Package the portable project as offline `dist/patchos.html`.

[Original design](sources/patchos-design.md) · [Diary](reference/01-diary.md) · [Tasks](tasks.md) · [History](changelog.md)
- [PATCHOS-002 · Shared workbench infrastructure](../PATCHOS-002--shared-workbench-infrastructure/index.md)
- [PATCHOS-003 · Kernel and typed IPC](../PATCHOS-003--kernel-and-typed-ipc/index.md)
- [PATCHOS-004 · Programmable View and Event service](../PATCHOS-004--programmable-view-and-event-service/index.md)
- [PATCHOS-005 · Audio service and voice lifecycle](../PATCHOS-005--audio-service-and-voice-lifecycle/index.md)
- [PATCHOS-006 · Synth score compiler and transport](../PATCHOS-006--synth-score-compiler-and-transport/index.md)
- [PATCHOS-007 · Graphics and Frame programs](../PATCHOS-007--graphics-and-frame-programs/index.md)
- [PATCHOS-008 · Telemetry and aggregate programs](../PATCHOS-008--telemetry-and-aggregate-programs/index.md)
- [PATCHOS-009 · Desktop and linked studios](../PATCHOS-009--desktop-and-linked-studios/index.md)
- [PATCHOS-010 · Project lifecycle and offline distribution](../PATCHOS-010--project-lifecycle-and-offline-distribution/index.md)
- [PATCHOS-011 · Coding agent and Slop integration](../PATCHOS-011--coding-agent-and-slop-integration/index.md)
- [PATCHOS-012 · Application browser and runnable problems](../PATCHOS-012--application-browser-and-runnable-problems/index.md)
- [PATCHOS-013 · JavaScript builders and editable melodies](../PATCHOS-013--javascript-builders-and-editable-melodies/index.md)

## Integrated result

Build with `cd workbench && pnpm os`. Open `workbench/dist/patchos.html` from the repository root. See [the operator guide](../../../../../workbench/os/README.md) and [the illustrated technical report](https://github.com/go-go-golems/go-go-parc/blob/main/Projects/2026/12/12/PROJECT%20REPORT%20-%20PATCHOS-001%20A%20programmable%20audio%20desktop%20-%20A%20Technical%20Deep%20Dive.md). The report links all twelve implementation chapters.

## Which parts of the sequencer are programmable?

Two adjacent controls use different update paths. The Tone slider is a widget in ui/1. The trusted React renderer in `workbench/os/view.tsx` turns that declaration into a range input. Moving it sends a named event to the installed handler. The handler sets local tone and emits SetTone. The grant determines whether Synth can receive that request. A user can edit the widget label or handler and install that change independently of the score.

The row of pitch selectors belongs to the host. `workbench/os/studio.tsx` looks for a widget bound to Play and conditionally mounts `Melody.tsx`. That React component reads the plan and calls a host editing function to apply a score revision. The score controls the number of steps and their musical content. The UI program has no instruction for constructing the grid or handling a pitch selection. The tempo buttons, master gain and bypass also belong to the host. The Pair counter example removes the Play binding and therefore hides the grid. This is a convention in the desktop code, not an instruction in the UI language.

A practical way to see the distinction is to change the label of the Play button while keeping its handler name. The button caption changes, the sequencer remains visible, and the same Play request appears in System Inspector. Then change a pitch. The score revision advances while the UI revision stays constant.
