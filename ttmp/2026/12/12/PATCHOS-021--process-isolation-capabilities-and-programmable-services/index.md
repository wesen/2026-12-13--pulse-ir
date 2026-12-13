---
Title: Process isolation capabilities and programmable services
Ticket: PATCHOS-021
Status: complete
Topics:
    - pulse
DocType: index
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/os/kernel.ts
      Note: Request routing metadata
    - Path: repo://workbench/workstation/analysis.ts
      Note: CTK expression graph
    - Path: repo://workbench/workstation/apps/Data.tsx
      Note: Shared listing and YAML viewer
    - Path: repo://workbench/workstation/apps/Inspect.jsx
      Note: Process management
    - Path: repo://workbench/workstation/apps/Live.jsx
      Note: CTK listings and YAML
    - Path: repo://workbench/workstation/apps/listings.ts
      Note: Versioned program printers and nested presentation discovery
    - Path: repo://workbench/workstation/apps/desktop-apps.ts
      Note: Trusted tool rights
    - Path: repo://workbench/workstation/model-compiler.worker.ts
      Note: Per-model execution
    - Path: repo://workbench/workstation/process.ts
      Note: Model supervisor and effect dispatch
    - Path: repo://workbench/workstation/runtime.ts
      Note: Grants and streams
ExternalSources: []
Summary: Run mounted applications in workers. Inspect CTK analysis, terminate processes, revoke service access, and reproduce the offline workspace restore.
LastUpdated: 2026-12-12T17:06:21.032067096-05:00
WhatFor: ""
WhenToUse: ""
---

# Process isolation capabilities and programmable services

## Overview

Run mounted applications in workers. Inspect CTK analysis, terminate processes, revoke service access, and reproduce the offline workspace restore.

- [Intern guide](design-doc/01-process-isolation-capabilities-and-programmable-services-implementation-guide.md)
- [Illustrated project report](design-doc/02-process-isolation-capabilities-and-programmable-services-project-report.md)
- [Engineering diary](reference/01-diary.md)
- [Offline browser exercise](scripts/01-browser.cjs)
- [Tasks](tasks.md)
- [Changelog](changelog.md)
