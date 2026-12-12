---
Title: Diary
Ticket: PATCHOS-002
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/build.mjs
      Note: Integration and verification
    - Path: repo://workbench/document.mjs
      Note: Implementation
    - Path: repo://workbench/os/build.mjs
      Note: Integration and verification
    - Path: repo://workbench/os/main.tsx
      Note: Integration and verification
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:48.82491416-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Shared workbench infrastructure

An editor can outlive dozens of compiles. Its document must load before a compiler exists, and it should keep working when a compiler is replaced. The first build experiment therefore starts with an editor and a real Pulse program, then measures the cost of packaging that small application.

### Prompt Context

**User prompt** See PATCHOS-001 diary, Step 2, for the verbatim series request.

**Assistant interpretation** Build both pages and compare the 17 raw programs with the reference interpreter.

**Inferred user intent** Can two browser products share the same compiler without sharing the current session?

**Starting revision** `0bf64c6`. This entry and the implementation share the milestone commit.

### What I did

- `workbench/document.mjs`
- `workbench/build.mjs`
- `workbench/os/build.mjs`
- `workbench/os/main.tsx`

The two entry scripts choose which components execute. A shared Node module resolves the compiler-toolkit source condition and takes a list of stylesheets, a worker table and the entry file. It compiles each independently. This preserves a useful distinction between importing a module into a page and making its source available for a worker. The former evaluates code immediately. The latter stores bytes until a service starts.

### Why

Extract the esbuild and CTK document generation from workbench/build.mjs. Keep entry points explicit and import the existing editor, compiler and report modules directly in the same pnpm package. A second package would duplicate the linked dependency graph and the backend patch.

### What worked

Ran `pnpm typecheck && pnpm check && pnpm build && pnpm os && pnpm check:os` from workbench. The existing build produced 1,051,795 bytes before and after extraction. The first PatchOS document with a JSON editor and no services produced 816,419 bytes. Equal length is a useful regression signal but cannot prove byte equality. The original checks compared 17 processor presets over consecutive buffers, and the new entry read all 17 presets from that same bank.

### What didn't work

The first `pnpm typecheck` reported TS2591 for node:crypto and Buffer. Including the entire os folder had pulled Node build scripts into the browser compilation. Selecting the TypeScript source extensions, as the Pulse target does, fixed the error. The build itself exercises the Node scripts.

### What I learned

Reusing the exact npm resolution context matters here. The toolkit backend change is applied to temporary sources by the existing plugin. A second frontend that accidentally resolves the unpatched backend could still produce valid sound while losing the instruction contributors required for inspection.

### What was tricky to build

### Why the hash matters

### What warrants a second pair of eyes

The first entry is intentionally an editor probe. The final distribution must be exercised in Chrome with actual worker scripts, audio unlocked by a user gesture and networking disabled. Track file size as services arrive to distinguish the editor cost from additional worker bundles.

### What should be done in the future

Next milestone — Kernel and typed IPC.

### Code review instructions

Start with `workbench/document.mjs` near line 1 and follow the sequence below. The full report is in go-go-parc under `Projects/2026/12/12/PROJECT REPORT - PATCHOS-002 Shared workbench infrastructure - A Technical Deep Dive.md`.

### Technical details

Entry points → esbuild → packed workers and hashed document → dist
