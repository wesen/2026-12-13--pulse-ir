---
Title: System wide performance inspector
Ticket: PATCHOS-038
Status: complete
Topics:
    - patchos
    - pulse
DocType: index
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: Add a Performance view for application sessions, preparation costs, message traffic, retained data and audio activity.
LastUpdated: 2026-12-13T22:12:39.447047152-05:00
WhatFor: ""
WhenToUse: ""
---

# System wide performance inspector

Add a Performance view for application sessions, preparation costs, message traffic, retained data and audio activity.

[Analysis, design and implementation guide](design-doc/01-measuring-compilation-and-runtime-work-across-patchos.md) · [Design diary](reference/01-design-diary.md) · [Implementation tasks](tasks.md)

## Experiment

[Probe](scripts/01-probe.cjs) · [Recorded result](sources/01-probe.json)

## Related tickets

- [PATCHOS-036 · Ahead of time compilation and persistent executable modules](../PATCHOS-036--ahead-of-time-compilation-and-persistent-executable-modules/index.md)
- [PATCHOS-037 · Optimize the hosted CTK JavaScript runtime](../PATCHOS-037--optimize-the-hosted-ctk-javascript-runtime/index.md)

## Implementation

`15a1a89` adds System Inspector → Performance. Open a process to examine preparation, calls, memory and request history. The [diary](reference/01-design-diary.md) links all measurement scripts and raw results.

![Two Counter instances and one shared application image](sources/performance.png)

![Music Player processing the A4 WAV loop](sources/audio.png)
