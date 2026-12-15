---
Title: Persistent agent sessions and streaming turns
Ticket: PATCHOS-029
Status: complete
Topics:
    - patchos
    - chat
DocType: index
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/13/PATCHOS-029--persistent-agent-sessions-and-streaming-turns/design-doc/01-managing-conversations-and-tool-calls-across-the-patchos-broker.md
      Note: Primary analysis and implementation guide
    - Path: repo://workbench/workstation/agent.ts
      Note: Owner lifetime, stream replay, send and approvals
    - Path: repo://workbench/workstation/apps/CodingAgent.jsx
      Note: Thread selection and stream consumer
    - Path: repo://workbench/workstation/slop.ts
      Note: Shared Slop capability checks
ExternalSources: []
Summary: Connect a PatchOS owner to a persistent Slop conversation. Stream a recoverable view of the active turn, route page tools and release resources on stop, revocation and closure.
LastUpdated: 2026-12-13T18:52:53.448085187-05:00
WhatFor: Track Persistent agent sessions and streaming turns.
WhenToUse: Read before picking up PATCHOS-029.
---

# Persistent agent sessions and streaming turns

Connect a PatchOS owner to a persistent Slop conversation. Stream a recoverable view of the active turn, route page tools and release resources on stop, revocation and closure.

## Reading order

- [Analysis, design and implementation guide](design-doc/01-managing-conversations-and-tool-calls-across-the-patchos-broker.md)
- [Reproducible probe](scripts/01-owner-stream.cjs)
- [Implementation tasks](tasks.md)
- [Diary](log/01-implementation-diary.md)
- [Changelog](changelog.md)

## Delivery sequence

- [PATCHOS-028 · Slop actor actions and model calls for PatchOS](../PATCHOS-028--slop-actor-actions-and-model-calls-for-patchos/index.md)
- [PATCHOS-029 · Persistent agent sessions and streaming turns](design-doc/01-managing-conversations-and-tool-calls-across-the-patchos-broker.md)
- [PATCHOS-030 · A coding agent with one eval tool for PatchOS](../PATCHOS-030--a-coding-agent-with-one-eval-tool-for-patchos/index.md)

## Implementation and evidence

`a04f231` implements the agent service. `019920a` integrates its coding profile and live browser checks. Review the [broker replay](scripts/02-agent.cjs) and [two-tab scenario](scripts/03-tabs.cjs) for the difference between active ownership and Slop history. The test deployment used a deterministic provider.
