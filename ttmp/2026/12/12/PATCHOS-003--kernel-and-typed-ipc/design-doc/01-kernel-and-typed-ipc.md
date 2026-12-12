---
Title: Kernel and typed IPC
Ticket: PATCHOS-003
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:49.12454952-05:00
WhatFor: ""
WhenToUse: ""
---

# Kernel and typed IPC

How does a service know which program is speaking and what that program may do?

## Input and ownership

Trusted host code provisions owners, endpoints and scoped grants. Installed data refers to imports by name. Messages and replies are bounded structured data.

## Implementation decision

Use registered handler closures, per-owner queues and one broker-owned trace. Recheck rights at dispatch, correlate replies, invalidate descendants on revocation and release pending operations on destruction. Direct calls would bypass the check when messages wait in a queue.

```text
Caller → scoped endpoint → fair queue → checked delivery → correlated reply
```

## Evidence required

Exercise a fake service, rejected grants, cancellation and bounded request chains.

Consult sections 3, 4 of the [original handoff](../../PATCHOS-001--patchos-browser-operating-system-and-programmable-services/sources/patchos-design.md). Record the implementation evidence and deviations in the [diary](../reference/01-diary.md).
