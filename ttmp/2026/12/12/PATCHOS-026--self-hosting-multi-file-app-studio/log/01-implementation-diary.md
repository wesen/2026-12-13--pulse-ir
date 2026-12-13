---
Title: Implementation diary
Ticket: PATCHOS-026
Status: active
Topics:
    - patchos
DocType: log
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-026--self-hosting-multi-file-app-studio/scripts/02-studio.cjs
      Note: Self build and fresh offline import
    - Path: repo://workbench/workstation/apps/Data.tsx
      Note: Persistent editor views
    - Path: repo://workbench/workstation/apps/Studio.jsx
      Note: Project UI
    - Path: repo://workbench/workstation/projects.ts
      Note: Project service
ExternalSources: []
Summary: Investigation, decisions and evidence for PATCHOS-026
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

## Step 2. Rebuild the editor inside the desktop

I replaced the native App Studio with a compiled editor. Its first substantive test was changing one imported label in its own project. An independent Chrome profile then verified an edited Synth Studio package offline.

### Prompt Context

**User prompt (verbatim)** — See Step 1. Additional direction

> ok, so then let's first wrap up all the apps and tickets we have, to call patchos a day

**Assistant interpretation** — Complete the self-hosting project within 026.

**Inferred user intent** — Keep the shipped tool usable while exercising arbitrary application edits.

**Commit (code)** — 1641031

### What I did

- Passed the project file map to the builder worker, collected the named files from each program and validated the source budget. Builder service requests build, verify, preview, install or journal the project.
- Shared CodeMirror and the package listing. The app keeps an editor for each visited path, independent history and a single build queue. Installation asks for review and persists the bundle before registry replacement.
- Tested the path through the real desktop in scripts/02-studio.cjs.

### Why

The active editor has a live owner. Replacing the registry generation must only change future launches. A separate bundled entry gives the operator recovery even after reload.

### What worked

Chrome reported `labels.js · SyntaxError: Unexpected token (20:24)` then verified the corrected file. The first editor still said Project files while both preview and installed editors said Workspace files. An exported synth retained the new comment, executable and synth permission in a fresh offline tab.

![Live build](../sources/screenshots/studio.png)

![Independent preview](../sources/screenshots/preview.png)

### What didn't work

TypeScript inferred the JavaScript component type for esbuild text imports (TS2322) and found no default labels export (TS1192). The source table now states the actual loader result. The first browser test timed out waiting for App Studio. I had reused local.studio, which belongs to Synth Studio. I changed the builder to local.builder. A second test opened an extra review dialog because install already launches the new window.

### What I learned

Installed and shipped bundles can have identical IDs. The trust decision uses the shipped object identity.

### What was tricky to build

A build can resolve after the user edits another module. Revision checks prevent a stale reply from enabling Preview. A new project also resets the CodeMirror views.

### What warrants a second pair of eyes

Review project validation and draft cleanup. A module rename leaves edits to import specifiers to the user.

### What should be done in the future

Consider completion from module exports if the curated SDK names prove insufficient.

### Code review instructions

Review projects.ts and apps/Studio.jsx together. Run pnpm check:workstation, pnpm typecheck and pnpm workstation from workbench. Run scripts/02-studio.cjs with Node from the repository root with the Playwright module path and desktop URL.

### Technical details

Compilation runs in the existing JSX worker. Sucrase provides the file-local position. The verified module wire owns the file table and the builder remains bundle.source.
