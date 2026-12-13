---
Title: Run multi-file CTK JavaScript apps and inspect async service calls
Ticket: PATCHOS-023
Status: complete
Topics:
    - patchos
DocType: index
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: Ship Text Lens as a module package and inspect service turns from compiled async applications.
LastUpdated: 2026-12-12T20:31:18.946055297-05:00
WhatFor: Exercise the six CTK browser language features in a real workstation.
WhenToUse: Rebuild the offline workstation or trace application execution.
---

# Run multi-file CTK JavaScript apps and inspect async service calls

## Overview

The author and compiler workers accept a JSX script or a closed file map. Text Lens uses live service grants, a dynamic preview import and asynchronous directory pages. Inventory uses native awaits. The UI server links the package per window and exposes bounded activation history to System Inspector.

Open Text Lens, grant Documents access and refresh. In System Inspector choose Live UI, Text Lens, Activity. Select the root of a storage call to isolate its related suspensions. Click a line, byte offset or function to view source, bytecode or ign.

## Key Links

- [Implementation diary](log/01-implementation-diary.md)
- [Browser walkthrough](scripts/01-text-lens.cjs)
- [Callback walkthrough](scripts/02-counter-ir.cjs) with [bytecode](sources/screenshots/counter-bytecode.png) and [ign](sources/screenshots/counter-ign.png)
- [Screenshots](sources/screenshots/)

## Status

Current status: **complete**

## Topics

- patchos

## Tasks

See [tasks.md](./tasks.md) for the current task list.

## Changelog

See [changelog.md](./changelog.md) for recent changes and decisions.

## Structure

- design/ - Architecture and design documents
- reference/ - Prompt packs, API contracts, context summaries
- playbooks/ - Command sequences and test procedures
- scripts/ - Temporary code and tooling
- various/ - Working notes and research
- archive/ - Deprecated or reference-only artifacts
