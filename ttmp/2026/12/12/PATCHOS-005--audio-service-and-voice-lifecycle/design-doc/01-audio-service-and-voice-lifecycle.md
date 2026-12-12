---
Title: Audio service and voice lifecycle
Ticket: PATCHOS-005
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:49.870818984-05:00
WhatFor: ""
WhenToUse: ""
---

# Audio service and voice lifecycle

When is a new audio processor safe to hear?

## Input and ownership

An authorized session prepares verified Pulse/1 and a bounded mono phrase. A live voice consumes 128-frame blocks. A stopped or superseded job must never replace it.

## Implementation decision

Use installCTK and inspect in the compiler worker. Reserve a candidate, then confirm activation against the current generation. A single mutable module would let late compilation replace a newer voice.

```text
Prepare → verified candidate → activation → worklet ready → live controls
```

## Evidence required

Run Gain and moving average, reject unsafe Pulse and stop a pending replacement.

Consult sections 8, 13 of the [original handoff](../../PATCHOS-001--patchos-browser-operating-system-and-programmable-services/sources/patchos-design.md). Record the implementation evidence and deviations in the [diary](../reference/01-diary.md).
