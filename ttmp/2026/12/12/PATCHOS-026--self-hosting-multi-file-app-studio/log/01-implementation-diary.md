---
Title: Implementation diary
Ticket: PATCHOS-026
Status: active
Topics:
    - patchos
DocType: log
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Investigation, decisions and evidence for PATCHOS-026"
LastUpdated: 2026-12-12T21:44:20.837068144-05:00
WhatFor: ""
WhenToUse: ""
---

# Implementation diary

## Step 1. Test the current multi-file compiler and design the editor

I used a two-file project to determine how much of the editor can be built on the installed compiler. The syntax error experiment identifies the exact boundary between compiler diagnostics and editor navigation.

### Prompt Context

**User prompt (verbatim)** — See the [original request](../../PATCHOS-025--desktop-graphics-terminal-and-settings-in-ctk-js/log/01-implementation-diary.md#step-1-publish-the-starting-build-and-measure-the-current-launch-paths).

**Assistant interpretation** — Design and deliver this guide. Leave the implementation open.

**Inferred user intent** — Edit and rebuild Studio from inside a running Studio.

**Commit (code)** — Design based on `38928d1`.

### What I did

Read apps/Builder.tsx, jsx.ts, runtime.ts, sdk.ts and Editor.tsx. Ran node < ../ttmp/2026/12/12/PATCHOS-026--self-hosting-multi-file-app-studio/scripts/01-probe.cjs from workbench.

### Why

A string template is insufficient for editing independent module buffers. Named input already exists in compileComponent.

### What worked

Five functions and 4,391 JSON bytes in both successful builds. The changed constant was present in each corresponding table.

### What didn't work

The intentionally incomplete dependency produced label.js · SyntaxError: Unexpected token (1:23). This is a diagnostic fixture. The experiment itself exited successfully.

### What I learned

Revision identity cannot be inferred from output size.

### What was tricky to build

Preserving source identity during editing and approval without reconstructing builder syntax.

### What warrants a second pair of eyes

Review project file identity for shared paths and the installed editor recovery flow.

### What should be done in the future

Implement the remaining tasks in this ticket once authorized.

### Code review instructions

Run the reproducer, then compare the measured event or emitted program with the guide before reviewing the proposed interfaces.

### Technical details

The probe uses the installed workbench esbuild and CTK browser entry. The steps for the new features are designs, not implementation claims.
