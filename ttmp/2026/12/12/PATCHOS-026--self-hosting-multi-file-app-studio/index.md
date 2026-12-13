---
Title: Self hosting multi file App Studio
Ticket: PATCHOS-026
Status: complete
Topics:
    - patchos
DocType: index
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-026--self-hosting-multi-file-app-studio/scripts/01-probe.cjs
      Note: Reproducible baseline
    - Path: repo://workbench/workstation/apps/Builder.tsx
      Note: Existing Studio controls
    - Path: repo://workbench/workstation/runtime.ts
      Note: Worker compilation and verification
ExternalSources: []
Summary: Build an editable multi-file application project around the existing module compiler. Use that editor to rebuild App Studio and export an instrument for another desktop.
LastUpdated: 2026-12-12T22:10:57.654297354-05:00
WhatFor: ""
WhenToUse: ""
---

# Self hosting multi file App Studio

## Overview

Build an editable multi-file application project around the existing module compiler. Use that editor to rebuild App Studio and export an instrument for another desktop.

## Reading order

- [Analysis, design and implementation guide](design-doc/01-building-a-multi-file-app-studio-that-can-rebuild-itself.md)
- [Tasks](tasks.md)
- [Implementation diary](log/01-implementation-diary.md)
- [Changelog](changelog.md)
