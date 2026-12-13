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

## Step 2. Run the player and browser as CTK modules

Both applications now use the package registry, compiler worker and UI server. The launcher and App Studio consume the same source. The old native catalog entries and inspector fallbacks are gone.

### Prompt Context

**User prompt (verbatim)** — See Step 1.

**Assistant interpretation** — Use actual component execution and service calls as the criterion for starting Files and Markdown.

**Inferred user intent** — Open an app and follow its behavior in source, bytecode and call counts, without losing the desktop workflows.

**Commit (code)** — `967360f`

### What I did

- Moved music and browser interaction code to Music.jsx and Browser.jsx. Bundled the modules as editable source with PatchSDK manifests.
- Added patchos/ui to the session libraries. Reused file subscriptions, Markdown rendering and the scope display. The player service owns Web Audio and releases it on owner close.
- Gave the exact shipped desktop packages the original one-click launch. An edited or restored replacement goes through normal approval with the caller's input preserved.
- Registered the journal, hypertext and launcher services from navigation.ts. Delegated file calls keep the requester's grants.
- Recorded screenshots and the Chrome script in this ticket.

### Why

The compiler should own event handlers, state and navigation. React and the existing Web Audio path already implement rendering and audio scheduling.

### What worked

`pnpm check:workstation`, `pnpm typecheck` and `pnpm workstation` passed in workbench. The Chrome check reported 15 functions and 39 calls for Music, 25 functions and 55 calls for Browser. The generated A4 WAV played through the AudioWorklet. The scope changed, tone responded, Stop worked and a bookmark survived relaunch.

### What didn't work

The inherited input width clipped the workspace address. The track selector was empty on a clean workspace. Removed the address width cap and added the no-tracks option, rebuilt and repeated the walkthrough.

### What I learned

The serialized programs measured 33,134 and 57,342 bytes respectively during the initial check. The existing module loader already supports named host library imports.

### What was tricky to build

Maintaining the same identity check for desktop launch and cross-app launch. Granting by manifest ID would give installed replacements silent access.

### What warrants a second pair of eyes

Review the trust boundary in main.tsx and the delegated file requests in navigation.ts. Check the trusted React warning remains visible on edited packages.

### What should be done in the future

Proceed with Files and the shared document editor. Both first-stage applications met the decision criteria.

### Code review instructions

Read apps/desktop-apps.ts alongside the two JSX files. Run scripts/01-player-browser.cjs with the Playwright package path and workstation URL. See ../sources/screenshots/music.png and browser.png.

### Technical details

The test synthesizes one second of signed 16-bit mono PCM at 48 kHz. Chrome decodes the WAV from an actual file input. The inspector check selects the source file, named bytecode block and function row.
