---
Title: Project lifecycle and offline distribution
Ticket: PATCHOS-010
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:51.885170916-05:00
WhatFor: ""
WhenToUse: ""
---

# Project lifecycle and offline distribution

What survives an export when authority and browser resources must stay local?

## Input and ownership

Portable JSON carries versioned source data, logical bindings and selected controls. Imported data is inert until explicit provisioning.

## Implementation decision

Validate before changing the application. Create fresh owners, stop existing audio on teardown and release workers. Serializing the runtime store would retain stale identities and unportable references.

```text
Export → decode → validate → explicit provisioning → silent project
```

## Evidence required

Round trip a project with fresh authority, exercise reset and open the packaged app offline.

Consult sections 13, 14, 15, 16 of the [original handoff](../../PATCHOS-001--patchos-browser-operating-system-and-programmable-services/sources/patchos-design.md). Record the implementation evidence and deviations in the [diary](../reference/01-diary.md).
