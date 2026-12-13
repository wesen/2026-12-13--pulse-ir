---
Title: A coding agent with one eval tool for PatchOS
Ticket: PATCHOS-030
Status: active
Topics:
    - patchos
    - chat
DocType: index
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/13/PATCHOS-030--a-coding-agent-with-one-eval-tool-for-patchos/design-doc/01-building-the-coding-agent-and-a-reviewable-javascript-workbench-api.md
      Note: Primary analysis and implementation guide
ExternalSources: []
Summary: Build an editable CTK-JS Coding Agent application with a single eval tool, project-scoped JavaScript, inspectable proposals and explicit desktop review.
LastUpdated: 2026-12-13T18:09:47.367029916-05:00
WhatFor: Track A coding agent with one eval tool for PatchOS.
WhenToUse: Read before picking up PATCHOS-030.
---

# A coding agent with one eval tool for PatchOS

Build an editable CTK-JS Coding Agent application with a single eval tool, project-scoped JavaScript, inspectable proposals and explicit desktop review.

## Reading order

- [Analysis, design and implementation guide](design-doc/01-building-the-coding-agent-and-a-reviewable-javascript-workbench-api.md)
- [Reproducible probe](scripts/01-isolated-worker.cjs)
- [Implementation tasks](tasks.md)
- [Diary](log/01-implementation-diary.md)
- [Changelog](changelog.md)

## Delivery sequence

- [PATCHOS-028 · Slop actor actions and model calls for PatchOS](../PATCHOS-028--slop-actor-actions-and-model-calls-for-patchos/index.md)
- [PATCHOS-029 · Persistent agent sessions and streaming turns](../PATCHOS-029--persistent-agent-sessions-and-streaming-turns/index.md)
- [PATCHOS-030 · A coding agent with one eval tool for PatchOS](design-doc/01-building-the-coding-agent-and-a-reviewable-javascript-workbench-api.md)

## Starting point

Start after PATCHOS-029 provides thread selection, streaming and owner-bound decisions. Use a compiled Counter preview for the acceptance exercise. The design and research probe are available. The application work remains open.
