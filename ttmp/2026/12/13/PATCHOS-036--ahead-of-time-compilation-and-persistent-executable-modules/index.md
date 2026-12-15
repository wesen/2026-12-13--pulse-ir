---
Title: Ahead of time compilation and persistent executable modules
Ticket: PATCHOS-036
Status: complete
Topics:
    - patchos
    - pulse
DocType: index
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: Produce reusable WebAssembly images for bundled and installed programs, bind them to verified bytecode and load them in independent application instances.
LastUpdated: 2026-12-13T22:03:23.427650347-05:00
WhatFor: ""
WhenToUse: ""
---

# Ahead of time compilation and persistent executable modules

Produce reusable WebAssembly images for bundled and installed programs, bind them to verified bytecode and load them in independent application instances.

[Analysis, design and implementation guide](design-doc/01-building-and-loading-reusable-patchos-executables.md) · [Design diary](reference/01-design-diary.md) · [Implementation tasks](tasks.md)

## Experiment

[Probe](scripts/01-probe.cjs) · [Recorded result](sources/01-probe.json)

## Related tickets

- [PATCHOS-037 · Optimize the hosted CTK JavaScript runtime](../PATCHOS-037--optimize-the-hosted-ctk-javascript-runtime/index.md)
- [PATCHOS-038 · System wide performance inspector](../PATCHOS-038--system-wide-performance-inspector/index.md)

## Implementation

`52eec34` ships the catalog and loader. `15a1a89` restricts pruning to validated package slots. The [launch fixture](scripts/02-launch.cjs) records both [the initial release](sources/02-launch.json) and [the integrated build](sources/03-integrated.json). Pass `integrated` after the Playwright path to write the latter. On the integrated build, the installed launch took 259.1 ms on first emission and 86.3 ms after reload. This single Chrome observation includes the permission dialog and automation. The verified package still incurs frontend work at boot.
