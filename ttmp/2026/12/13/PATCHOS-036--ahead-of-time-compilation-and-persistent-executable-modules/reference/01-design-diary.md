---
Title: Design diary
Ticket: PATCHOS-036
Status: active
Topics:
    - patchos
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Establish what can be reused across launches"
LastUpdated: 2026-12-13T21:40:28.212772594-05:00
WhatFor: ""
WhenToUse: ""
---

# Design diary

## Step 1: Establish what can be reused across launches

I followed Counter from the bundled source catalog to the hosted session. A release resource, a saved package and a freshly generated image need one common identity. I tested the smallest reusable unit on the browser's standalone file origin before specifying a loader.

### Prompt Context

**User prompt (verbatim):** "Ok, make a ticket for 1-3, one for 4 and one for 5. Create a design doc for each. For each: Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable."

**Assistant interpretation:** Group items 1–3 into a single design covering ahead-of-time builds, a persistent cache and executable artifacts for applications and services.

**Inferred user intent:** Reduce repeated startup work while keeping the source, verified wire and executable available for inspection.

**Commit (code):** Inspected PatchOS `178cff0` and compiler-toolkit `1a6f87b`. This step adds design material and ticket experiments only.

### What I did

- Read `main.tsx`, `runtime.ts`, `wasm.ts`, `build.mjs` and the CTK linker. Exercised the saved PATCHOS-033 Counter binary through CTK packing and Chrome IndexedDB.
- Wrote [Building and loading reusable PatchOS executables](../design-doc/01-building-and-loading-reusable-patchos-executables.md) and related the source files in docmgr.
- Uploaded the guide with `remarquee upload bundle`. The CLI confirmed delivery to the cloud folder below.

### Why

An object-keyed preparation cache ends at a reload. Content identity can survive that boundary, and each launch can still bind its own authority and state.

### What worked

Chrome 138.0.7204.168 recovered 2,447 bytes and nine exports before and after reload. Both digests matched. CTK packing produced 1,784 encoded characters and unpacking preserved the bytes.

### What didn't work

No failures observed in the saved round trip. The blank document deliberately excludes desktop boot and cannot establish a startup speedup.

### What I learned

Storage reuse avoids backend emission on a hit. The host still needs translated operation sites. Restored user packages still need their existing source validation.

### What was tricky to build

Choosing the storage unit required separating the bytes, the browser module and the linked instance. The instance closes over host state. Persist bytes, share a prepared module within one document and link once per session.

### What warrants a second pair of eyes

Review the binding between the verified wire, compiler configuration and derived cache. Check that imported archives cannot supply trusted compiled resources.

### What should be done in the future

Implement the release builder and shared preparation path. Compare a fresh load, a reload, an edit and a second window while recording the phases actually executed.

### Code review instructions

Start with `workbench/workstation/wasm.ts` and `workbench/ctk-js-wasm/session.ts`. Substitute the installed Playwright module path if the local path below differs. Run from the repository root. The scripts refresh the JSON under this ticket.

```sh
cd workbench
node ../ttmp/2026/12/13/PATCHOS-036--ahead-of-time-compilation-and-persistent-executable-modules/scripts/01-probe.cjs /home/manuel/.npm/_npx/420ff84f11983ee5/node_modules/playwright
```

### Technical details

SHA-256 was `d08ee25481b02d6e198d9af2194cb7dffb069e3922d5fccddeb30e42bd36574d`. The probe uses a fresh browser context and a dedicated database. It compiles the restored bytes to enumerate exports.

[Probe](../scripts/01-probe.cjs) · [Raw evidence](../sources/01-probe.json)

```text
OK: uploaded PATCHOS-036 Ahead of time compilation and persistent executable modules.pdf -> /ai/2026/12/13/PATCHOS-036
```
