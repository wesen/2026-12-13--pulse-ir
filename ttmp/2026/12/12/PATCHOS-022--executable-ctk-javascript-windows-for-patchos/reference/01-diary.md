---
Title: Diary
Ticket: PATCHOS-022
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T18:23:50.270853573-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary


## Step 1. Find the boundary between the author and the component

I traced the existing named mount through the desktop and read the previous CTK React experiment. The design keeps the broker and service ownership rules in place, and changes what is transported for executable windows.

### Prompt Context

**User prompt** > ok, Create a new ticket + design doc, then implement and commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill)

**Assistant interpretation** Implement the CTK JS runtime proposed immediately before this request, including three applications and inspection.

**Inferred user intent** Write normal components and see what crosses the UI service boundary.

**Commit (code)** Design checkpoint based on dbec3a7.

### What I did

Created PATCHOS-022 with docmgr, added a guide and task list, and tested Sucrase and a synchronous SHA-256 implementation for the browser.

### Why

The previous experiment prepared code in Node. App Studio must compile after the HTML file has been downloaded.

### What worked

Node 24.18.0 with esbuild 0.28.2 bundled Sucrase for the browser. A three-line function returning a JSX div became a three-line React.createElement call. The empty byte array produced the expected e3b0c44298fc digest prefix.

### What didn't work

`cd workbench && pnpm add --offline acorn@8.15.0 sucrase @noble/hashes` reported `ERR_PNPM_NO_OFFLINE_META` for Sucrase. Retried with the registry enabled, which installed Sucrase 3.35.1, Acorn 8.15.0 and @noble/hashes 2.5.0.

### What I learned

CTK already stores per-function bytecode positions, call counts and fuel. The browser dependency is the synchronous hash in program.ts.

### What was tricky to build

The original package names are late-bound to the window. Carrying actual bytecode makes request history more useful, but it must fit the same wire limit.

### What warrants a second pair of eyes

Review the difference between trusted host components and isolated model workers.

### What should be done in the future

Check serialized sizes against actual examples.

### Code review instructions

Read the design first, then desktop.ts, process.ts and the original ticket 021 experiment `scripts/03-ctk-react.mjs`.

### Technical details

The packed starting page is 1,475,464 bytes. The earlier twelve-function Inventory simulation required an explicit JSON binding. Its storage was a test port.
