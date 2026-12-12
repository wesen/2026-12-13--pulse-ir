---
Title: Executable CTK JavaScript windows for PatchOS
Ticket: PATCHOS-022
Status: complete
Topics:
    - pulse
DocType: index
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/workstation/ReactSession.tsx
      Note: CTK component execution
    - Path: repo://workbench/workstation/apps/Builder.tsx
      Note: Authoring and import
    - Path: repo://workbench/workstation/main.tsx
      Note: Registration and permission review
    - Path: repo://workbench/workstation/runtime.ts
      Note: Package preparation
ExternalSources: []
Summary: Executable CTK React applications with a browser compiler, window-scoped services and live IR inspection.
LastUpdated: 2026-12-12T18:45:12.341134524-05:00
WhatFor: ""
WhenToUse: ""
---

# Executable CTK JavaScript windows for PatchOS

## Overview

Compile trusted React components inside the offline workstation, send CTK bytecode through the broker and inspect execution in the running desktop. Use Counter, Inventory and Synth Studio as integration cases. Keep the declarative UI and specialized service programs available.

- [Design and implementation guide](design-doc/01-compiling-and-mounting-react-applications-through-ctk.md)
- [Investigation diary](reference/01-diary.md)
- [Tasks](tasks.md)
- [Change history](changelog.md)
