---
Title: Implementation diary
Ticket: PATCHOS-024
Status: active
Topics:
    - patchos
DocType: log
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Working record, migration evidence and browser checks for the CTK-JS desktop applications."
LastUpdated: 2026-12-12T21:18:21.798462824-05:00
WhatFor: ""
WhenToUse: ""
---

# Implementation diary

## Step 1. Trace the existing launch paths and choose the migration boundary

I read the four window implementations before changing the registry. Two parts of the host already do the difficult work. The UI server mounts CTK module programs, and the service broker owns operations and streams. The remaining gap is handing a file to the destination application while preserving its own approval and cleanup rules.

### Prompt Context

**User prompt (verbatim)** — make a new ticket, migrate music player and browser, commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill) . Use design doc. If it works well, within the same ticket, do Files and Markdown.

**Assistant interpretation** — Prepare a design and work in two increments. Use the player and local hypertext browser to decide whether to proceed.

**Inferred user intent** — Make ordinary desktop logic inspectable and editable with the same user workflow as Counter.

**Commit (code)** — Design checkpoint before the first source change.

### What I did

Created PATCHOS-024, added the design document, read the current source and traced desktop.openWindow through ui.mount and ReactSession. Inspected the bound service methods and the scoped filesystem.

### Why

An import of the old native application as a component library would leave application behavior outside the interpreter. Reuse widgets and compile actual application bodies.

### What worked

An esbuild probe imported Music.tsx with the text import attribute. Its result began with the original React import. This allows JSX to live in normal files.

### What didn't work

No failed application run in this step. Static reading exposed that the host catalog lookup misses packages, and launch after approval discards input.

### What I learned

Code Editor and Markdown share one Document implementation. Keep it shared.

### What was tricky to build

App Studio consumes JavaScript builder source. The desktop should supply that same source when booting.

### What warrants a second pair of eyes

Inspect the service allowlist and trust checks for installed replacements.

### What should be done in the future

Run a real WAV through the player and follow a relative document link before taking the second increment.

### Code review instructions

Read the design in design-doc/01, then main.tsx, desktop.ts, runtime.ts and ReactSession.tsx in workbench/workstation.

### Technical details

Baseline 1f51bfc, compiler 67d4027. The existing bytecode wire limit is 131072 bytes and the package limit is 2097152 bytes.
