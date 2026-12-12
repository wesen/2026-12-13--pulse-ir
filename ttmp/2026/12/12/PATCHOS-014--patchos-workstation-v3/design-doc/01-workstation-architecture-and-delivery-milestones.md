---
Title: Workstation architecture and delivery milestones
Ticket: PATCHOS-014
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-014--patchos-workstation-v3/sources/patchos-workstation.md
      Note: Workstation source of requirements
    - Path: repo://workbench/document.mjs
      Note: Single document build
    - Path: repo://workbench/os/kernel.ts
      Note: Broker and ownership reuse
    - Path: repo://workbench/os/rack.ts
      Note: Current service composition and hardcoded dispatch
    - Path: repo://workbench/os/studio.tsx
      Note: Host sequencer coupling
    - Path: repo://workbench/pulse/src/ctk.mjs
      Note: Existing verified compilation
ExternalSources: []
Summary: Five playable milestones from a public SDK to portable workspaces, mapped to the workstation handbook.
LastUpdated: 2026-12-12T15:34:03.49879437-05:00
WhatFor: ""
WhenToUse: ""
---

# Workstation architecture and delivery milestones

## Product and scope

Build the third product in this repository after Pulse and the original PatchOS. “V3” identifies that product sequence. The [workstation handbook](../sources/patchos-workstation.md) calls its design v0.2 and specifies the public wire versions. Keep those versions. The OS runs inside a browser. It owns application instances, windows, programs, storage, permissions and service scheduling. The host browser supplies process isolation, storage primitives, devices and rendering.

The defining release test is a developer who did not implement the UI adding an application to an already built workstation. They use the public SDK, export an inert package, install it with consent and exercise it after the author worker exits. No change to the kernel, renderer, service implementations or host bundle is allowed for that test. The other decisive test is a real document that moves between Files, Markdown, Paint and Browser and survives a clean-profile restore.

**Supported inputs.** Target desktop Chromium with an offline single document and the same application on a stable loopback or HTTPS origin. Support the bounded schemas, widget catalogue, service interfaces and all ten dialects specified in §§3–13 and 17. Accept trusted local single-script JavaScript via `PatchSDK` and `publish`, ordinary trusted TypeScript via the public SDK, inert `patchos.app/1` bundles and `patchos.workspace/1` archives. Support workspace bytes, text, Markdown, PNG, audio sources and scoped `patch://` navigation. Remote reading is opt-in under a separate policy. Treat imported files, programs and IPC as untrusted. An imported source file is data until a trusted user deliberately builds it. The source listings are acceptance examples with omitted handlers, not an existing SDK. Implement the API tables and invariants even where an example is abbreviated.

## What changes from the current code

The handbook cites Pulse commit `5db3037`. This analysis uses `baaa211` and compiler-toolkit `3d992083636851c43c436425178d47c0ee950d98`. The newer implementation already has a useful audio stack and several service boundaries. Its application contract is still a single instrument.

| Current evidence under `workbench/` | Workstation decision and reason |
|---|---|
| `os/main.tsx`, `os/rack.ts` and `os/ApplicationsBrowser.tsx` replace one active Rack. `os/project.ts` requires five named strings, fixed connections and Tone. | Use one workstation composition root, one service registry and many independently owned instances. One Rack per window would duplicate services and destroy application state with a window. Replace the project envelope with package, instance and workspace identities. |
| `os/kernel.ts` has scoped grant objects, checks, a queue, cancellation and causal records. `os/host.ts` uses MessageChannel and packed workers. | Extract the working queue, accounting and trace mechanics under the shared runtime. Add authenticated connections, typed request/reply and transfer validation, attenuation and per-instance resource accounting. Copying JS grant objects across workers cannot preserve their identity. |
| `os/ui.ts:89` limits sends to four names. `os/rack.ts:232` routes Ping specially. `os/studio.tsx:274` mounts `Melody.tsx` when a widget binds Play. | Replace the tuple language and special routing with View and Action. A fifth hard-coded message would solve one button and leave the next application dependent on host changes. Use the current sequencer as a behavioral fixture. |
| `Editor.tsx`, `Trace.tsx`, `inspection.ts`, `os/Source.tsx` and `os/author.ts` implement editors, selection, graph links and one-dialect builds. | Extract the CodeMirror lifecycle for Markdown and Code Editor. Keep compiler-specific highlighting in IR Studio. Reuse trusted worker launch, source mapping and report views for whole packages. Multiple independent per-dialect drafts cannot describe shared models and imports. |
| `pulse/src/verify.mjs`, `pulse/src/ctk.mjs`, `builder.ts`, `audio.ts`, `pulse/processor.worklet.mjs`, `os/voice.ts` already run Wasm. | Reuse Pulse directly. Keep prepare/activate and generation checks, change Player context ownership for multiple voices, and generalize controls from the fixed tone slot. Rewriting the verifier would introduce a second definition of Pulse. |
| `os/frame.ts` consumes a waveform, `os/surface.tsx` draws one canvas and `os/aggregate.ts` counts requests. | Keep their bounded evaluation lessons. Generalize surfaces for Paint and scope, streams for document changes and audio, reductions for Inspector and Terminal. No durable filesystem, revisioned document service or generic app loader exists in this tree. |

### Repository and dependency direction

Use the current pnpm package, TypeScript, React, Redux Toolkit, CodeMirror and esbuild. Create `workbench/workstation/` with `contracts/`, `sdk/`, `kernel/`, `services/`, `shell/`, `apps/`, `workers/` and `tests/`. Expose `@patchos/sdk` and `@patchos/contracts` as the public module entries through matching TypeScript and esbuild resolution. Use the existing workbench modules directly when already independent. Extract shared code in place as its second consumer appears. The simpler alternative of extending `os/studio.tsx` would keep product behavior in a privileged React component. A separate toolchain would duplicate the CTK resolver and Wasm provenance patch.

```text
trusted local JS → builder worker → inert bundle ─┐
imported JSON ───────────────────────────────────┴→ loader → instance bindings
trusted TS app → public SDK ─────────────────────────────┐       │
view → generic renderer → typed event → Action segment ──┴→ broker → services
                                       ↑                      │
                                       └── checked continuation / stream
```

Only the composition root knows the built-in bundle list. Add an import-graph check on resolved dependencies. Applications may use public SDK/contracts, with no private service, store, renderer or DOM access. Services cannot import applications. Use Redux for shell state and serializable view projections. Keep authority, mutable files, voice nodes and document buffers with their owning services. Use RTK Query for request-backed shell data where it helps, never as the owner of a live capability.

Extend `workbench/document.mjs` to accept a shell body and output directory instead of always emitting the dock markup. Add `pnpm workstation` and `pnpm check:workstation`. Build `workbench/workstation/dist/patchos.html` at every milestone. This preserves `workbench/dist/{pulse,patchos}.html` as runnable references without an old-format adapter. Use the same artifact over HTTP. Keep CSP offline by default, bundle all resources locally and keep Slop optional. Add a pinned local Markdown parser such as markdown-it with raw HTML disabled and project its tokens into the closed RichTree schema. Use native IndexedDB transactions for storage, DOM/CSS windows, Canvas 2D, browser PNG codecs and Web Audio. Probe the selected parser, adapter and bundler paths on small fixtures before committing to them.

### One contract for authors and implementers

The versioned interface registry supplies runtime schemas, method rights, argument and result types, handle transfers, cost, cancellation and stream policy. Build the SDK types and inspector names from these same definitions. Distinguish paged `Page<T>` from `HyperPage`. Keep the full fluent grammar in §§4, 5, 6 and 17, including model state and persistence, typed captures, builder lambdas, program parameters and reusable components. Canonicalize a builder or already built program into the same immutable asset. Keep source spans, docs and hashes for inspection. A digest identifies content and conveys no permissions.

Give each dialect a JS builder, decoder, verifier, formatter, execution adapter and inspector. Use separate service verifiers and backends per §13.3. A single general interpreter would conflate pixel, filesystem and audio authority. Start with checked interpreters for View, Action, Query, Text, Frame, Score, Reduce and Pipe. Retain CTK/Wasm for Pulse and implement a reference Brush interpreter alongside CTK/Mid/Wasm tile lowering, comparing both on the same bounded pixel fixture. Add report production with each dialect, including source identity, checked wire, costs, bounds, effects, execution backend and revision. Do not invent compiler stages for interpreted programs.

## Five implementation milestones

All five are tasks in this ticket. The source chapter numbers and acceptance IDs below make it possible to check scope without creating tickets for individual widgets or dialects. Each checkpoint ships an offline file, a focused executable scenario and a trace, screenshot or byte comparison. Security and resource cleanup apply as each service lands.

### 1. A desktop that can install another developer's application

**Source M0–M2, §§2–6, 7.1, 12.9, 17.3.** Start by reproducing Pulse playback and provenance against the pinned toolkit. Then run a counter with a typed echo service, first in process and then through a worker with identical messages. Implement principal-bound handles, rights and scoped delegation, replies, streams, deadlines, queue reservations, cancellation, fair dispatch, causal limits and disposal of returned resources. Preserve correlated IDs in the inspector from day one.

Install a manifest by decoding bounded input, verifying references and asset hashes, approving imports, validating initial programs in their services and mounting an inactive instance. Activate only when complete. Close and revoke failed staging instances. Distinguish launch input, requested imports and handles returned at runtime. The trusted TypeScript path uses the same service methods. Bundle JS authoring must work without rebuilding the HTML.

Implement the full keyed primitive set and adapter contracts of §5, including native events, focus, selection, keyboard navigation, layout, lists, menus, dialogs, editors and surfaces. The window manager owns focus, stacking, resize, minimize/restore and taskbar. An instance may own several windows or explicitly approved background work. Kill releases its resources independently of window close.

```text
event → begin tentative model revision → evaluate bounded Action segment
      → validate and reserve all effects → publish state and queue effects
reply → validate source, schema, transfers, generation and latest epoch
      → schedule named success or failure continuation as another event
```

A segment does not await a service while holding model state. A failed reservation publishes neither state nor effects. A completed local transaction can still have a failed remote request. Show pending until the service confirms. This addresses the current Tone handler publishing state before the downstream grant check.

**Exit demonstration.** Run Counter and an independently authored inventory/list form concurrently after terminating the authors. Exercise keyed updates without losing editor selection, reorder replies, revoke a child grant and kill one app while the other responds. Prove the renderer has no app IDs. Freeze the first SDK fixture here, then finish its save/load and transformation story in milestone 2. Covers UI-01, UI-02 and the initial PKG-01, SEC-01 and LIFE-01 paths.

### 2. A durable workspace for Files, Markdown and Code Editor

**Source M3–M4, §§7–8, 12.2–3.** Build the single filesystem writer before adding editor autosave. Use stable node IDs, directory-scoped operations, immutable blobs, distinct revisions, operation IDs, watches, trash/restore and post-commit blob collection. Validate path containment and ancestry on moves. Prepare bytes before one IndexedDB transaction covering blob, metadata and journal. Compare the expected content revision there and acknowledge on transaction completion. Keeping bytes and metadata together avoids an additional cross-store recovery protocol.

Deliver Files, file associations and open-with, bounded Query predicates, sorting and resumable cursors, native file import/download and a workspace snapshot format. Validate archive envelopes and graph constraints now, then reuse those checks for full restore in milestone 5. Introduce document handles, revisioned edits, selections, undo/redo, recovery drafts and bounded Text transforms. Bridge CodeMirror changes and acknowledged revisions without echoing remote changes as user edits. Share safe Markdown rendering and base-directory resolution with the next milestone. Expose storage status and export from the first persistent build.

**Exit demonstration.** Create, rename, move, trash, restore, export and reload files and compare exact bytes. Edit a Markdown note concurrently, preserve the losing draft on stale save and recover it. Prove directory escape, unauthorized access, move cycles, quota and unsafe archive input cannot publish invalid data. Extend inventory with JSON save/load and a custom transform, then install the independent reading-list package using the same widgets. Covers FS-01/02, DOC-01 and the persistent independent-app challenge.

### 3. Connected graphics and hypertext

**Source M5 and Browser from M7, §§9, 11.3, 12.4–5.** Implement capability-owned surfaces, layers, pointer capture and bounded batches. Paint owns tool selection and builds Brush programs. Graphics validates footprint and pixel access, keeps before-images of affected tiles and commits one undo operation per stroke. Cancellation restores touched tiles. Frame produces bounded drawing commands for the shared presenter. Add Image Viewer and actual PNG decode/encode. Use the same presenter for the later scope.

Build Browser on `patch://workspace`, `patch://help`, `patch://apps` and `patch://programs` resources, scoped resolution, sanitized RichTree, history, bookmarks and explicit host-browser handoff. A URL never supplies authority. Local-only navigation satisfies the offline requirement. Any optional reader uses a separately approved network policy. Bring Browser forward because relative image links are the first meaningful cross-application integration test.

**Exit demonstration.** Draw with two programmed brushes, cancel a stroke, undo/redo, reopen the PNG and compare known pixels. Insert a relative link in Markdown, follow it in Browser, edit the image and observe a refreshed preview. Exercise history, bookmark restore, denied traversal and offline external navigation. Close under frame load and release resources. Covers GFX-01/02 and WEB-01.

### 4. Synth Studio as an ordinary application

**Source M6, §§10, 12.7.** Build Score's bounded musical-time API and cross-dialect package binding. Expose instrument, processor and voice handles. The shell owns user-mediated audio unlock and shared AudioContext. Each voice owns its nodes. Preserve independent Pulse verification, compile off the render thread, stage a candidate, await real readiness, then activate only the current generation. Expose authorized status and scope streams. Support Music Player through the same audio services.

Rebuild the grid with keyed buttons and typed pattern state. A pitch, mute or waveform edit updates the app model and submits a revised score through the ordinary instrument interface. A coefficient edit uses `instrument.setParam(name,value,revision)` to update a declared slot. Waveform belongs to phrase generation and requires a new phrase. No UI method called SetTone, no Play detection and no privileged grid editor. The broker and service define methods, while the package chooses how widgets invoke them.

**Exit demonstration.** Add a waveform control by changing only the package. Trace an actual button through Action → Score → Synth → verified Pulse → Mid → Wasm → audible playback and a generic scope. Change a parameter without restarting, reject a bad draft, and race Play/Stop/rebuild including a parameter update during staging. Confirm kill releases one instrument while another remains usable. Covers UI-03 and AUDIO-01/02.

### 5. Workflows, inspection and portable release

**Source rest of M7 and M8, §§11–17.** Build the Terminal text grammar and fluent Pipe builder against one typed pipeline plan. Reuse scoped filesystem/query cursors and service calls for bounded pages, cancellation, logs and confirmed destructive operations. Complete clipboard, Settings and registry actions. Use Reduce for authorized telemetry with coalescing and dropped-event accounting. Exclude self-observation. Finish System Inspector and IR Studio on real service reports. Reuse the dock inside developer tools rather than giving it ownership of application windows.

Finish Save Source → Build → Inspect Wire → Verify → Install → Export Bundle and revision-safe replacement. Export `patchos.workspace/1` as a manifest with node table, content-addressed bytes, inert packages, logical settings and declared recovery drafts. Stage a fresh workspace, check names, parent graph, sizes, hashes, packages and quotas, then atomically switch the active pointer. Reacquire permissions. No active handles, author execution or Wasm instances in archives.

**Exit demonstration.** Compare text and fluent pipeline results and cancel a long scan. Inspect source, wire, verification, execution backend and revision for Pulse, Brush and Action. Have an independent developer install an entirely new multi-program package without rebuilding. Restore the illustrated note, music, settings and package in a clean profile. Test offline startup, stable-origin reload, denied access, resource cleanup and the degraded storage path. Covers TERM-01, INSPECT-01, PKG-01, SEC-01, LIFE-01 and PORT-01. Review every §16.2 row against actual evidence.

## Feasibility result and risk order

The [storage probe](../scripts/01-storage-probe.cjs) used Chrome 138.0.7204.168 and a disposable profile. It wrote a Blob into IndexedDB, waited for transaction completion, closed Chrome completely and read the value after relaunch. Both cases recovered the expected distinct value, `file:` for the same file URL and `http:` for a loopback origin with the HTML response supplied by Playwright. This measured a restart in one profile. It did not establish protection from eviction, crash durability, cross-profile availability or support on other browsers. Probe at startup and display actual storage status. Use stable origins for daily work and archives for transfer. Run with `node scripts/01-storage-probe.cjs /path/to/playwright` from this ticket.

The largest architectural risk is allowing special UI code to reappear before an independent application works. That is why milestone 1 ends with unfamiliar data types and multiple owners. The highest data-loss risk is conflating editor state with committed file bytes. Milestone 2 tests stale saves before another app depends on watches. The hardest lifecycle case is a stale reply carrying a resource. Exercise that first with the echo service and again with real cursors, surfaces and voices. Keep the measured storage probe separate from the release checklist. No workstation gate is marked passed by this planning work.

## Later

- OPFS and large-file journaling can follow measurements showing IndexedDB blob storage is insufficient.
- Multi-file browser authoring and isolated remote JavaScript execution need a separate resolver and trust model.
- MIDI and sample-accurate live event scheduling require a new audio event interface beyond bounded phrases.
- General remote embedding, POSIX emulation and hardware isolation are outside the browser workstation scope.
