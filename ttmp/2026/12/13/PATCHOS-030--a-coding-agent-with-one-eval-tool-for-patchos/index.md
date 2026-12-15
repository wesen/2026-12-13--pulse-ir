---
Title: A coding agent with one eval tool for PatchOS
Ticket: PATCHOS-030
Status: complete
Topics:
    - patchos
    - chat
DocType: index
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/13/PATCHOS-030--a-coding-agent-with-one-eval-tool-for-patchos/design-doc/01-building-the-coding-agent-and-a-reviewable-javascript-workbench-api.md
      Note: Primary analysis and implementation guide
    - Path: repo://workbench/workstation/apps/CodingAgent.jsx
      Note: Editable CTK component and review actions
    - Path: repo://workbench/workstation/apps/Studio.jsx
      Note: Draft persistence and handoff
    - Path: repo://workbench/workstation/coding.ts
      Note: Tool contract and trusted operations
    - Path: repo://workbench/workstation/coding.worker.ts
      Note: JavaScript project API
    - Path: repo://workbench/workstation/isolation.ts
      Note: Shared opaque worker launcher
ExternalSources: []
Summary: Build an editable CTK-JS Coding Agent application with a single eval tool, project-scoped JavaScript, inspectable proposals and explicit desktop review.
LastUpdated: 2026-12-13T18:52:54.816046503-05:00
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

## Implementation and evidence

`019920a` implements the editable Coding Agent, one approved eval tool and shared isolated worker transport. The [browser exercise](scripts/03-live-agent.cjs) links a [Counter diff](sources/screenshots/diff.png) to its [private build trace](sources/screenshots/trace.png) and [preview](sources/screenshots/preview.png). The [compiler replay](scripts/20-eval.cjs) checks diagnostics and stale bytecode. The [standalone check](scripts/04-offline.cjs) runs offline. See the diary for the cancellation observation.
