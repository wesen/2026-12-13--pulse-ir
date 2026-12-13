---
Title: PatchOS Workstation v3
Ticket: PATCHOS-014
Status: complete
Topics:
    - pulse
DocType: index
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-014--patchos-workstation-v3/sources/patchos-workstation.md
      Note: Original workstation handbook
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T22:30:24.970430109-05:00
WhatFor: ""
WhenToUse: ""
---

# PatchOS Workstation v3

Build the third browser product beside Pulse and the existing PatchOS. The workstation lets independently installed applications share durable files, graphics, audio and developer tools through public interfaces. The first architectural test is adding a new app without a host change.

- [Read the architecture analysis and five milestones](design-doc/01-workstation-architecture-and-delivery-milestones.md)
- [Original workstation handbook](sources/patchos-workstation.md)
- [Implementation tasks](tasks.md)
- [Investigation diary](reference/01-diary.md)
- [Storage feasibility probe](scripts/01-storage-probe.cjs)

The milestone tasks remain open. This ticket contains the design and plan. Each implementation checkpoint should add a runnable HTML build and evidence for its assigned acceptance stories.

## Delivery tickets
- [PATCHOS-015 Desktop and application runtime](../PATCHOS-015--desktop-and-application-runtime/index.md)
- [PATCHOS-016 Files and revisioned documents](../PATCHOS-016--files-and-revisioned-documents/index.md)
- [PATCHOS-017 Graphics and local hypertext](../PATCHOS-017--graphics-and-local-hypertext/index.md)
- [PATCHOS-018 Programmable instruments and audio](../PATCHOS-018--programmable-instruments-and-audio/index.md)
- [PATCHOS-019 Workflows inspection and portable release](../PATCHOS-019--workflows-inspection-and-portable-release/index.md)
