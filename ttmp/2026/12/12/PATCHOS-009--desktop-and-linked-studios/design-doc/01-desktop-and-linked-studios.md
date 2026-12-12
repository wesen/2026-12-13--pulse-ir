---
Title: Desktop and linked studios
Ticket: PATCHOS-009
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:51.486635792-05:00
WhatFor: ""
WhenToUse: ""
---

# Desktop and linked studios

How can a user explain one sound from a specific click?

## Input and ownership

The desktop shows one running patch, editable service programs and trusted diagnostics. Selection belongs to an accepted revision.

## Implementation decision

Reuse the dock, CodeMirror and Pulse stage listings. Join causal records to the current service and revision. Keep Verify separate from Apply so editing a failed draft leaves the accepted artifact accessible.

```text
Patch Studio → IR Studio → System Inspector → selected program
```

## Evidence required

Navigate real rows and requests, edit a program, reject a draft and revoke a grant in Chrome.

Consult sections 11, 12 of the [original handoff](../../PATCHOS-001--patchos-browser-operating-system-and-programmable-services/sources/patchos-design.md). Record the implementation evidence and deviations in the [diary](../reference/01-diary.md).
