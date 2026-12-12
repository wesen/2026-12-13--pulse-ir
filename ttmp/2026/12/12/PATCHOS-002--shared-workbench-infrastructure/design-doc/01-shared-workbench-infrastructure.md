---
Title: Shared workbench infrastructure
Ticket: PATCHOS-002
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:48.750594326-05:00
WhatFor: ""
WhenToUse: ""
---

# Shared workbench infrastructure

Can two browser products share the same compiler without sharing the current session?

## Input and ownership

The supported outputs are standalone Chromium HTML documents. Each selects its own entry script, styles and packed workers. Pulse also emits its existing hosted bundle.

## Implementation decision

Extract the esbuild and CTK document generation from workbench/build.mjs. Keep entry points explicit and import the existing editor, compiler and report modules directly in the same pnpm package. A second package would duplicate the linked dependency graph and the backend patch.

```text
Entry points → esbuild → packed workers and hashed document → dist
```

## Evidence required

Build both pages and compare the 17 raw programs with the reference interpreter.

Consult sections 2, 14 of the [original handoff](../../PATCHOS-001--patchos-browser-operating-system-and-programmable-services/sources/patchos-design.md). Record the implementation evidence and deviations in the [diary](../reference/01-diary.md).
