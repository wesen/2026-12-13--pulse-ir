---
Title: Inspection debugging and process supervision
Ticket: PATCHOS-027
Status: complete
Topics:
    - patchos
DocType: index
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-027--inspection-debugging-and-process-supervision/scripts/01-probe.cjs
      Note: Reproducible baseline
    - Path: repo://workbench/os/kernel.ts
      Note: Request identities and owner lifetimes
    - Path: repo://workbench/workstation/ReactSession.tsx
      Note: Async activation observer
ExternalSources: []
Summary: Move System Inspector and IR Studio into trusted CTK-JS applications and add service messaging, background owners, traceable debugging and process supervision.
LastUpdated: 2026-12-12T22:30:56.512820201-05:00
WhatFor: ""
WhenToUse: ""
---

# Inspection debugging and process supervision

## Overview

Move System Inspector and IR Studio into trusted CTK-JS applications and add service messaging, background owners, traceable debugging and process supervision.

## Reading order

- [Analysis, design and implementation guide](design-doc/01-tracing-requests-and-supervising-applications-from-ctk-js.md)
- [Tasks](tasks.md)
- [Implementation diary](log/01-implementation-diary.md)
- [Changelog](changelog.md)
