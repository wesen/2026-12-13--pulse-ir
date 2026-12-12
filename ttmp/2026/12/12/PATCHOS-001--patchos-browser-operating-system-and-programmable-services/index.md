---
Title: PatchOS browser operating system and programmable services
Ticket: PATCHOS-001
Status: active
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
LastUpdated: 2026-12-12T13:09:00.974296106-05:00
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
