---
Title: Telemetry and aggregate programs
Ticket: PATCHOS-008
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:51.089845793-05:00
WhatFor: ""
WhenToUse: ""
---

# Telemetry and aggregate programs

How can an observer compute statistics without recursively observing itself?

## Input and ownership

An authorized observer reads bounded metadata about service messages. Aggregate programs update private numeric cells.

## Implementation decision

Use a reducer over a sequence-numbered stream with a bounded history. Filter the observer path before delivery. Counting React renders would answer a different question from counting requests.

```text
Kernel events → filtered records → aggregate state → inspector
```

## Evidence required

Change the reducer and verify the counts against a known trace with no self-observation.

Consult sections 10 of the [original handoff](../../PATCHOS-001--patchos-browser-operating-system-and-programmable-services/sources/patchos-design.md). Record the implementation evidence and deviations in the [diary](../reference/01-diary.md).
