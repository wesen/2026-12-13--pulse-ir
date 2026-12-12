---
Title: Programmable View and Event service
Ticket: PATCHOS-004
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:49.49794075-05:00
WhatFor: ""
WhenToUse: ""
---

# Programmable View and Event service

Can a button change state and issue a checked request after the author exits?

## Input and ownership

A finite widget tree describes controls. Event programs compute scalar state and typed sends for the declared handlers. No imported script is executable.

## Implementation decision

Verify references and effects before installation. Interpret a turn against copied state and publish the outbox only on success. Rendering an ordinary React callback per action would hide the operation from inspection.

```text
DOM event → Event program → state and effects → renderer and broker
```

## Evidence required

Run an installed counter, reject invalid handlers and demonstrate denied delivery.

Consult sections 5, 6 of the [original handoff](../../PATCHOS-001--patchos-browser-operating-system-and-programmable-services/sources/patchos-design.md). Record the implementation evidence and deviations in the [diary](../reference/01-diary.md).
