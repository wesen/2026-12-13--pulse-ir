---
Title: Slop actor actions and model calls for PatchOS
Ticket: PATCHOS-028
Status: active
Topics:
    - patchos
    - backend
DocType: index
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/13/PATCHOS-028--slop-actor-actions-and-model-calls-for-patchos/design-doc/01-connecting-patchos-programs-to-slop-actors-and-models.md
      Note: Primary analysis and implementation guide
ExternalSources: []
Summary: Expose named Slop actor actions and one-shot model calls through the existing PatchOS grant and request machinery. Preserve offline use and the current static site.
LastUpdated: 2026-12-13T18:09:46.421015469-05:00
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

## Starting point

Start with the live output in the workstation build. The static guest site and the local HTML must remain usable. The design and research probe are available. The application work remains open.
