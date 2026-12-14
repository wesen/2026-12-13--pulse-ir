---
Title: Optimize the hosted CTK JavaScript runtime
Ticket: PATCHOS-037
Status: complete
Topics:
    - patchos
    - pulse
DocType: index
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: Reduce Wasm host crossings while preserving CTK semantics, budgets, trace origins and measured behavior.
LastUpdated: 2026-12-13T22:04:00.499243329-05:00
WhatFor: ""
WhenToUse: ""
---

# Optimize the hosted CTK JavaScript runtime

Reduce Wasm host crossings while preserving CTK semantics, budgets, trace origins and measured behavior.

[Analysis, design and implementation guide](design-doc/01-reducing-host-calls-in-compiled-patchos-programs.md) · [Design diary](reference/01-design-diary.md) · [Implementation tasks](tasks.md)

## Experiment

[Probe](scripts/01-probe.cjs) · [Recorded result](sources/01-probe.json)

[Branch census](scripts/02-census.cjs) · [Per-program counts](sources/02-census.json)

## Related tickets

- [PATCHOS-036 · Ahead of time compilation and persistent executable modules](../PATCHOS-036--ahead-of-time-compilation-and-persistent-executable-modules/index.md)
- [PATCHOS-038 · System wide performance inspector](../PATCHOS-038--system-wide-performance-inspector/index.md)
