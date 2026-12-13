---
Title: Implementation diary
Ticket: PATCHOS-024
Status: complete
Topics:
    - patchos
DocType: log
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/workstation/apps/desktop-apps.ts
      Note: Application builders for both stages
    - Path: repo://workbench/workstation/main.tsx
      Note: Launch and approval changes
    - Path: repo://workbench/workstation/sdk.ts
      Note: 2 MiB package limit
ExternalSources: []
Summary: Working record, migration evidence and browser checks for the CTK-JS desktop applications.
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

## Step 3. Migrate Files, Markdown and Code Editor

The two-stage decision worked. Files can now import a WAV and open the compiled player with that track selected. Opening Welcome.md launches the compiled document component. I kept Markdown and Code Editor as two manifests over that one module because the former native application used one implementation for both.

### Prompt Context

**User prompt (verbatim)** — See Step 1.

**Assistant interpretation** — Use the same compiler and service path for the working document and file workflows.

**Inferred user intent** — Inspect file operations and editing behavior while retaining access to the workspace and the existing recovery path.

**Commit (code)** — `48d8a72`

### What I did

- Split the old Files.tsx into Files.jsx, Document.jsx and Widgets.tsx. Registered the compiled modules in apps/desktop-apps.ts and removed the three native entries.
- Added launcher.open and launcher.export for the file picker. Export obtains the Blob through the caller's files.read. Launch accepts a known viewer and resolves the selected ID. Browser receives a path and parent directory.
- Moved file mutation, editing, conflict handling, saving, link routing and draft changes into CTK modules. A new document defaults to Documents in the usual workspace or the authorized subtree in an approved package.
- Used the existing session shutdown path to cancel timers. Bound a close guard to the committed React state. A cancelled close leaves the text in place. Forced shutdown bypasses the explicit discard.
- Made Home find Files by title and send just an ID for recent items. Captured the two windows and Files bytecode.

### Why

A package can receive an ID and ask for content with its own grant. Passing a Blob in a recent-item launch would give an installed replacement the bytes even when its selected directory excluded that file.

### What worked

The final Chrome run showed 41 Files functions with 754 calls. The document component reported 37 functions with 97 calls in Markdown and 27 in Code Editor. The counts reflect that particular walkthrough. Chrome created, renamed, trashed and restored a folder, imported and exported a WAV, moved it and played it. The welcome document autosaved at r2, its link opened Browser, and both Open with targets found the new heading. Reload recovered a dirty untitled draft. Quote lines and Save worked. App Studio rebuilt Markdown, asked for approval on installation and again when opening the selected file, then received Welcome.md.

### What didn't work

The first saved-document screenshot showed Insert image on top of line one. A browser geometry probe measured y=231 at the end of the toolbar and y=200 at the top of the editor. Setting flex-shrink to zero alone changed neither value. A minimum height of min-content moved the editor to y=240. A default width matching the existing 940 px Paint window fits the controls in one row. The second screenshot confirms the fix.

### What I learned

An initial empty note omitted Reload, so testing just the blank state would have missed the problem. The installed React version also exposes useLayoutEffect as a function, confirmed in Node before using the hook to update the close check.

### What was tricky to build

The editor needs to protect unsaved changes before React unmounts. The existing release path consults the host guard, waits for discarded draft removal and only then destroys the caller. A normal effect cleanup by itself would run too late.

### What warrants a second pair of eyes

Check the launcher allowlist and handling of untrusted draft values. Look at when the UI server installs the guard and how the process releases active timers and subscriptions.

### What should be done in the future

Migrate other host applications separately if needed. The project keeps native widgets for editing and preview.

### Code review instructions

Start with apps/desktop-apps.ts and apps/Document.jsx. Run scripts/02-files-documents.cjs against a local workstation. The script uses a disposable browser context and installs a replacement only inside it.

### Technical details

Scripts use a fresh Chrome context per walkthrough. The screenshots are stored under sources/screenshots. CodeMirror, MarkdownIt and the canvas are supplied by the host. All document edits and save callbacks execute in HostRuntime.

## Step 4. Measure the bytecode and remove the separate CTK-JS size limit

Files produced a 101,728-byte JSON executable. Reading that measurement as an instruction size would overstate it by almost a factor of nineteen. I separated the two measurements, checked the source of the v0.1 limit and applied the requested policy to the compiler and package verifier.

### Prompt Context

**User prompt (verbatim)** — files compiles to 100 kB IR ? what IR?

> so it's the size of the full json file? not instruction size or so?
>
> why the size limit then?
>
> lose 128kB, keep the other one

**Assistant interpretation** — Use the existing 2 MiB limit on a whole application for CTK-JS. Remove the independent 128 KiB constraints on its executable and builder source.

**Inferred user intent** — Let application authors write larger windows without a small JSON metadata budget deciding how much code can run.

**Commit (code)** — `a637758`

### What I did

- Read the v0.1 policy in PATCHOS-001, the wire encoder, verifier, compiler and capture code. Added scripts/03-wire-size.cjs to reproduce the measurements.
- Defined packageBytes once in sdk.ts. The builder checks the encoded source and the compiler checks the incoming package. Verification checks the entire compiled package, including source, before registration.
- Exported compact JSON in App Studio so an accepted file stays within the byte budget on reimport. Kept the independent diagnostic preview and other IR limits.
- Added scripts/04-package-budget.cjs with a large source round trip in a temporary Chrome profile.

### Why

The initial wire size was an unmeasured policy value. Instruction bytes, serialized JSON and runtime work measure different things. The complete package already accounts for all CTK windows, source and metadata together.

### What worked

Files has 2,312 instructions whose size fields sum to 5,474 bytes. Their JSON fields contribute 53,570 bytes. App Studio built, exported, reimported and ran a sample with a 131,353-byte source, a 264,833-byte executable and a 396,575-byte package. A generated package over 2 MiB was rejected. The workstation checks, TypeScript and standalone build passed.

### What didn't work

The first run of node < ../ttmp/2026/12/12/PATCHOS-024--migrate-workstation-applications-to-ctk-js/scripts/03-wire-size.cjs from workbench reported Could not resolve @go-go-golems/compiler-toolkit and @go-go-golems/ctk-mid. Using nodePaths from workstation/check.mjs let esbuild resolve submodule imports against the workbench installation.

### What I learned

The encoder includes both jsx and files[entry] for module programs. That duplicates source in the current wire format. The exported package also includes the editable builder.

### What was tricky to build

Two different checks used policy.wire. The earlier builder source check measured string length, while program verification measured UTF-8 JSON bytes. Updating only the latter would still reject large source files.

### What warrants a second pair of eyes

Review the CTK-specific exception in runtime.verify and the comparison against recompiled imported bytecode. Imported code still needs verification and user approval.

### What should be done in the future

Consider removing the duplicated source if package size becomes a practical issue. That changes what existing executable comparisons expect, so it is separate work.

### Code review instructions

From workbench run pnpm check:workstation and the size script. Run the package budget script using the same two arguments as the other Chrome scripts. Read the breakdown in the design.

### Technical details

The positive browser fixture uses an inert source comment to isolate size from execution time. The over-budget example expands its input in the author worker, independently exercising the package check. Neither fixture changes the instruction fuel, diagnostic history or non-JS IR limits.
