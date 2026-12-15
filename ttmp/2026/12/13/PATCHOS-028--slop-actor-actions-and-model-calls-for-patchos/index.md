---
Title: Slop actor actions and model calls for PatchOS
Ticket: PATCHOS-028
Status: complete
Topics:
    - patchos
    - backend
DocType: index
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/13/PATCHOS-028--slop-actor-actions-and-model-calls-for-patchos/design-doc/01-connecting-patchos-programs-to-slop-actors-and-models.md
      Note: Primary analysis and implementation guide
    - Path: repo://workbench/workstation/apps/ScoreNotes.jsx
      Note: Editable project and model example
    - Path: repo://workbench/workstation/capture.ts
      Note: Private bodies and JSON byte counts
    - Path: repo://workbench/workstation/live/actor.js
      Note: Server actions and visitor collection
    - Path: repo://workbench/workstation/slop.ts
      Note: Actor and model grants with cancellable waits
ExternalSources: []
Summary: Expose named Slop actor actions and one-shot model calls through the existing PatchOS grant and request machinery. Preserve offline use and the current static site.
LastUpdated: 2026-12-13T18:52:51.93602053-05:00
WhatFor: Track Slop actor actions and model calls for PatchOS.
WhenToUse: Read before picking up PATCHOS-028.
---

# Slop actor actions and model calls for PatchOS

Expose named Slop actor actions and one-shot model calls through the existing PatchOS grant and request machinery. Preserve offline use and the current static site.

## Reading order

- [Analysis, design and implementation guide](design-doc/01-connecting-patchos-programs-to-slop-actors-and-models.md)
- [Reproducible probe](scripts/01-deadline.mjs)
- [Implementation tasks](tasks.md)
- [Diary](log/01-implementation-diary.md)
- [Changelog](changelog.md)

## Delivery sequence

- [PATCHOS-028 · Slop actor actions and model calls for PatchOS](design-doc/01-connecting-patchos-programs-to-slop-actors-and-models.md)
- [PATCHOS-029 · Persistent agent sessions and streaming turns](../PATCHOS-029--persistent-agent-sessions-and-streaming-turns/index.md)
- [PATCHOS-030 · A coding agent with one eval tool for PatchOS](../PATCHOS-030--a-coding-agent-with-one-eval-tool-for-patchos/index.md)

## Implementation and evidence

The live build, Score Notes and actor are implemented in `6c34a96`. Integration in `a04f231` and `019920a` adds session registration, browser checks and private capture sizes. The [development walkthrough](scripts/02-live.cjs) covers two members, text generation, JSON parsing, guest controls and closing a pending call. See [Score Notes](sources/screenshots/score-notes.png). The standalone and static HTML are identical.
