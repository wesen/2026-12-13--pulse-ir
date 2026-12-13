---
Title: Desktop graphics terminal and settings in CTK JS
Ticket: PATCHOS-025
Status: complete
Topics:
    - patchos
DocType: index
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-025--desktop-graphics-terminal-and-settings-in-ctk-js/scripts/01-probe.cjs
      Note: Reproducible baseline
    - Path: repo://workbench/workstation/desktop.ts
      Note: Registry launch and UI mount
    - Path: repo://workbench/workstation/graphics.ts
      Note: Brush surface and undo
ExternalSources: []
Summary: Move Paint, Image Viewer, Terminal and Settings into executable CTK-JS packages. Keep native resources with their owners and verify the complete drawing and restore workflow.
LastUpdated: 2026-12-12T22:02:57.659056474-05:00
WhatFor: ""
WhenToUse: ""
---

# Desktop graphics terminal and settings in CTK JS

## Overview

Move Paint, Image Viewer, Terminal and Settings into executable CTK-JS packages. Keep native resources with their owners and verify the complete drawing and restore workflow.

## Reading order

- [Analysis, design and implementation guide](design-doc/01-from-pointer-events-to-workspace-restore-in-ctk-js.md)
- [Tasks](tasks.md)
- [Implementation diary](log/01-implementation-diary.md)
- [Changelog](changelog.md)

## Chrome evidence

[Paint](sources/screenshots/paint.png) · [Terminal](sources/screenshots/terminal.png) · [Settings](sources/screenshots/settings.png)
