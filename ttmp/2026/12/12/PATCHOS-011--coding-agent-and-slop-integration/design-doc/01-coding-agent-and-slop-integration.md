---
Title: Coding agent and Slop integration
Ticket: PATCHOS-011
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:52.306375271-05:00
WhatFor: ""
WhenToUse: ""
---

# Coding agent and Slop integration

How can a model investigate and propose changes without holding kernel authority?

## Input and ownership

A hosted signed-in session uses a single eval tool with a snapshot of workbench data. Offline use remains independent of Slop.

## Implementation decision

Reuse the existing session, approval and evaluation UI. Add a PatchOS-specific workbench API over snapshots and reviewed proposals. Giving a model direct access to ports would bypass normal installation.

```text
Slop session → approved eval → detached snapshot → reviewed changes → verifier
```

## Evidence required

Exercise one simulated session, a reviewed draft and a standalone build with no network.

Consult sections 2, 12, 16 of the [original handoff](../../PATCHOS-001--patchos-browser-operating-system-and-programmable-services/sources/patchos-design.md). Record the implementation evidence and deviations in the [diary](../reference/01-diary.md).
