---
Title: Graphics and Frame programs
Ticket: PATCHOS-007
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:50.701492158-05:00
WhatFor: ""
WhenToUse: ""
---

# Graphics and Frame programs

What can a visualization compute from an audio signal without receiving the live voice?

## Input and ownership

Frame programs read compact authorized sample snapshots and draw bounded geometry into a designated surface.

## Implementation decision

Use a worker to interpret numeric expressions for each sample. Keep only the newest pending input, and draw a checked display list. A fixed waveform widget would make the visualization algorithm part of the host.

```text
Analysis snapshot → Frame interpreter → primitives → canvas
```

## Evidence required

Render two different programs and keep the previous display after a rejected replacement.

Consult sections 9 of the [original handoff](../../PATCHOS-001--patchos-browser-operating-system-and-programmable-services/sources/patchos-design.md). Record the implementation evidence and deviations in the [diary](../reference/01-diary.md).
