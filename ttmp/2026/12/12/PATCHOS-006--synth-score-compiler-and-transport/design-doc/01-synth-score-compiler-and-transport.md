---
Title: Synth score compiler and transport
Ticket: PATCHOS-006
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:50.305732382-05:00
WhatFor: ""
WhenToUse: ""
---

# Synth score compiler and transport

How does a score produce a real program and a loop of notes?

## Input and ownership

A bounded Score program computes pitch, level and rests on a step index. The first instrument is monophonic. Tempo is structural and Tone is live.

## Implementation decision

Evaluate score expressions into a phrase plan and construct a Pulse filter with the existing builder. Ask Audio to verify and activate it. A list of recorded notes alone could not express a rhythm algorithm.

```text
Play → Score → plan and Pulse → prepare → activate → status
```

## Evidence required

Play the sixteen-step bass line, vary Tone in place and stop through the broker.

Consult sections 7, 11 of the [original handoff](../../PATCHOS-001--patchos-browser-operating-system-and-programmable-services/sources/patchos-design.md). Record the implementation evidence and deviations in the [diary](../reference/01-diary.md).
