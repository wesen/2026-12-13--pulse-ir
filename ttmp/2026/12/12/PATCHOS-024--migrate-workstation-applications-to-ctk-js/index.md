---
Title: Migrate workstation applications to CTK-JS
Ticket: PATCHOS-024
Status: complete
Topics:
    - patchos
DocType: index
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/workstation/ReactSession.tsx
      Note: Window lifecycle and host libraries
    - Path: repo://workbench/workstation/apps/desktop-apps.ts
      Note: Editable desktop manifests and module sources
    - Path: repo://workbench/workstation/navigation.ts
      Note: Delegated file navigation and journal operations
    - Path: repo://workbench/workstation/runtime.ts
      Note: Program verification and package budget
ExternalSources: []
Summary: Move desktop UI behavior into editable CTK-JS applications.
LastUpdated: 2026-12-12T21:36:39.417485126-05:00
WhatFor: ""
WhenToUse: ""
---

# Migrate workstation applications to CTK-JS

## Overview

Music Player, Browser, Files, Markdown and Code Editor now run as CTK-JS packages. The shared document module serves both editors. All five expose source and live execution details in System Inspector. App Studio accepts CTK-JS programs under the 2 MiB whole-package budget.

## Key Links

- [Design](design-doc/01-moving-the-player-browser-and-document-tools-into-ctk-js-packages.md)
- [Implementation diary](log/01-implementation-diary.md)

## Status

**Complete**

## Topics

- patchos

## Tasks

See [tasks.md](./tasks.md) for the current task list.

## Changelog

See [changelog.md](./changelog.md) for recent changes and decisions.

## Browser evidence

[Music Player](sources/screenshots/music.png) · [Browser](sources/screenshots/browser.png) · [Files](sources/screenshots/files.png) · [Markdown](sources/screenshots/markdown.png)

![Files bytecode in System Inspector](sources/screenshots/files-bytecode.png)

## Structure

- design-doc/ - Architecture and design documents
- reference/ - Prompt packs, API contracts, context summaries
- playbooks/ - Command sequences and test procedures
- scripts/ - Temporary code and tooling
- various/ - Working notes and research
- archive/ - Deprecated or reference-only artifacts
