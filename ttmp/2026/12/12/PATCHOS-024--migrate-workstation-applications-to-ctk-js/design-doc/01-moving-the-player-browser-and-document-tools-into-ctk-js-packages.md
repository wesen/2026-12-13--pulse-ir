---
Title: Moving the player, browser and document tools into CTK-JS packages
Ticket: PATCHOS-024
Status: complete
Topics:
    - patchos
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/bytecode.ts
      Note: Program wire encoding
    - Path: repo://workbench/workstation/apps/Browser.jsx
      Note: Local navigation and bookmarks
    - Path: repo://workbench/workstation/apps/Document.jsx
      Note: Shared editor application
    - Path: repo://workbench/workstation/apps/Files.jsx
      Note: File operations and associations
    - Path: repo://workbench/workstation/apps/Music.jsx
      Note: Playback and tone handlers
    - Path: repo://workbench/workstation/apps/Widgets.tsx
      Note: Host rendering and file subscriptions
ExternalSources: []
Summary: Move four desktop workflows into inspectable CTK-JS packages. Keep resource access behind the existing broker and native widgets.
LastUpdated: 2026-12-12T21:18:21.6934393-05:00
WhatFor: ""
WhenToUse: ""
---

# Moving the player, browser and document tools into CTK-JS packages

## Start with the observable result

Launch a window, open its source menu and follow a click from JSX through a CTK function to a service call. A developer must be able to edit the same source in App Studio, build it, inspect its package and run it. The existing native catalog calls a component directly. A catalog entry with an adjacent source listing would still execute that component and would miss the execution counts, bytecode and service provenance we want.

The first delivery covers Music Player and Browser. After real audio, local navigation and inspection work, repeat this for Files and Markdown. Markdown shares Document with Code Editor. Keep the common implementation together. Each launch retains its own state.

## Supported domain

Applications are trusted local JavaScript, either bundled with this desktop or built and explicitly approved in App Studio. Files are entries in the current PatchOS workspace. The audio service accepts the browser's decodable audio files. The hypertext service handles local PatchOS URLs, relative workspace paths and external HTTP(S) links for explicit opening. Document editing covers the existing text budget, revisioned saves, the local clipboard, recovery and local PNG resources. Each launch supplies optional file metadata, a browser path and base, or a recovered draft as applicable. Existing package, service and ownership checks remain in effect. The host realm is shared with React.

## Starting point before migration

- `workbench/workstation/apps/examples.ts` is the common input to startup and App Studio. A builder receives `PatchSDK` and calls `publish` exactly once.
- `runtime.ts` implements authoring, installed-package revalidation, service grants, delegation and stream ownership. `jsx.ts` already transforms JSX and calls CTK's compiler. `../bytecode.ts` serializes the result.
- `desktop.ts` assigns one owner per launch. The UI server checks its executable against the bound package before `ReactSession.tsx` decodes and translates the bytecode. The host supplies React, while compiled component bodies and callbacks run through HostRuntime.
- `main.tsx` currently opens native apps by scanning the catalog alone. Its permission dialog also discards the input when it continues a launch. That loses the very file selected in Files. Fix this shared path before relying on file associations.

```text
editable JSX + PatchSDK builder
      │ author worker
      ▼
manifest and JSX ──compiler worker──► ctk-js/1 + source positions
      │ registry.launch(appId, generation, input, directory)
      ▼
desktop.openWindow ─── ui.mount ───► ReactSession / ign / React
                                         │
                       os.call / os.watch│            inspector
                                         ▼                ▲
                                  owner grants ───────────┘
                         files, journal, player, hypertext
```

## Package and service boundaries

Keep normal readable component source in the repository. Importing JSX as text with esbuild succeeded in a probe using the existing Music component. Insert the source in a normal builder so the same program travels through install, export, verification and inspection. Hand-escaping copies of the JSX in a second source tree would make the two versions drift. Use the existing CTK module loader for imports. An additional package loader would serve no purpose.

```js
const { app } = PatchSDK
publish(app("local.music").title("Music Player")
  .window("main", { title: "Music Player", height: 355 })
  .require("files", { source: "builtin:files", iface: "directory/1",
    rights: ["list", "read", "watch"] })
  .require("player", { source: "builtin:player", iface: "player/1",
    rights: ["play", "stop", "setParam", "scope"] })
  .react("main", { entry: "Music.jsx", files })
  .build())
```

The component receives `{os,input}`. An OS call carries an alias, method and object payload. An OS watch returns a disposer. Supply a React library for the shared editor and document widgets, plus the existing scope. Keep rendering of audio samples on the host canvas. Calling a JavaScript application once per sample would duplicate the audio processor. Keep decisions about transport, navigation, saved revisions, bookmarks and file actions in compiled application code.

| Consumer | Operations | Implementation to reuse |
| --- | --- | --- |
| Music Player | List/watch audio entries, read a Blob, play, stop, adjust tone, observe scope | `files.ts`, `instrument.ts`, `Scope.tsx` |
| Browser | Load a path, follow links, render safe Markdown, store bookmarks, launch viewer | `navigation.ts` hypertext service and Preview in `apps/Widgets.tsx` |
| Files | List and watch, create, import/export, rename, move, trash, restore and open | `files.ts` with exact metadata revisions and existing associations |
| Markdown | Read, write, save a copy, reload, transform, clipboard, draft and preview | `apps/Document.jsx`, `files.ts`, `runtime.ts` |

Keep the registry's install and launch authority in the shell. An app opening a document needs a constrained request to the shell for a known target and file or path. A grant on all registry methods would also allow installation. Validate the file against the caller's directory and let the destination obtain its own grants. Preserve the selected input through any prompt. Keep the direct launch experience for shipped desktop tools by checking the exact trusted bundle, never a user-chosen ID. A rebuilt or restored copy goes through the normal approval flow.

## Execution details

```text
play(selected):
    obtain selected blob from disk input or files.read
    await player.play({file, tone, bpm})
    display status and track name
    on stop or owner release, retire that owner's voice

navigate(address, base):
    truncate forward history and append the new entry
    watch file changes for the lifetime of this page
    await hypertext.open({path: address, base})
    display only the most recent response
    release the watch and object URLs on cleanup

save(document):
    remember edit generation
    send write with expectedRev, or createFile for a new copy
    record returned revision
    clear the draft only if the generation still matches
    keep unsaved text available on a conflict
```

Use the existing window close contract to protect unsaved edits. A React cleanup runs after the user has lost the opportunity to cancel. Register the close check while mounted and clear a discarded draft before destroying its owner. Reuse the existing autosave interval. Forced termination must keep recovery data.

## Decision point and measurements

First verify Music Player and Browser with a generated WAV, a real AudioWorklet, navigation to Welcome.md, bookmark persistence and an inspector session. Confirm both entry points appear as CTK-JS with actual function calls. Then migrate the file and document workflows. Measure serialized program sizes against the existing program limit and check the rendered source. Use ordinary errors from the compiler and service broker. A focused end-to-end walkthrough and the existing workstation checks cover this change.

## Implementation and field guide

The two stages passed. The implementation lives under `workbench/workstation/`. The new applications each have an editable builder in `apps/desktop-apps.ts`. esbuild imports the JSX files as text. The author worker executes the outer builder, then the compiler worker transforms JSX using Sucrase and calls CTK's `compileModules`. The exported program contains the executable and original source. Installing a saved application recompiles it for comparison. The UI service creates a module session for each window.

| Desktop entry | Application ID | Entry module | Code to follow |
| --- | --- | --- | --- |
| Music Player | `local.music` | `apps/Music.jsx` | `play` reads a Blob, then sends player.play. The tone control sends player.setParam. |
| Browser | `local.browser` | `apps/Browser.jsx` | `visit` updates history. Its effect reads the selected address and observes workspace changes. |
| Files | `local.files` | `apps/Files.jsx` | `perform` supplies metadata revisions. `open` passes the ID and selected viewer. |
| Markdown | `local.markdown` | `apps/Document.jsx` | `change` records the draft. `save` compares the edit generation and expected file revision. |
| Code Editor | `local.code` | `apps/Document.jsx` | The same builder inserts code mode, changing the default filename and initial preview. |

### Follow a double-click

A directory row changes the selected folder. Double-clicking Welcome.md exercises a longer path. Its handler runs in Files' CTK runtime. The default association picks Markdown. The service resolves the supplied file ID using the Files owner's grants. A successful resolution produces metadata without the Blob. The destination needs its own right to read the bytes. Selecting an edited Markdown package invokes the permission dialog and retains the original input until approval.

```text
Files.jsx / open
  └─ os.call("launcher", "open", {title:"Markdown", id})
       └─ delegate(c)("files", "resolve", {base:id, path:""})
            └─ selected file metadata
Desktop / openByTitle
  └─ approval when required → registry.launch → desktop.openWindow
       └─ ui.mount → startReact → Document.jsx / read
            └─ os.call("files", "read", {id}) → CodeMirror and preview
```

The registry launch uses the desktop owner's own request root. The owner and request IDs therefore change when control reaches the shell. Within the first root, the resolver still charges Files. When the document saves, it uses the Markdown owner. The inspector exposes both windows separately.

### Interfaces used by the modules

- `os.call(alias, method, payload)` checks the declared grant. `os.watch(alias, method, notify)` returns a cancellation function. Session shutdown cancels outstanding subscriptions and one-shot timers. `os.directory` identifies the root of the granted subtree.
- `patchos/ui` exports `useFiles`, `association`, `Preview` and `TextEditor` from `apps/Widgets.tsx`. CodeMirror owns the editing surface. MarkdownIt renders local previews with HTML disabled. The application decides when to save and where to navigate. `os.Scope` binds an audio stream to the canvas in `Scope.tsx`.
- `os.useCloseGuard({dirty,saving,discard})` installs the close check with the committed React state. `main.tsx` waits for explicit discard before releasing the owner. Forced termination bypasses discard so recovery can use the last recorded draft.
- `navigation.ts` defines `launcher.open({title,id})`, `launcher.open({title:"Browser",path,base})` and `launcher.export({id})`. The first form accepts supported viewers. The second resolves the base directory. Export uses the caller's file read. The service also registers local hypertext and the journal.
- `desktopTools` in `main.tsx` tracks the exact objects compiled from the shipped sources. An installed application with the same ID is a different object. In the browser check, rebuilding Markdown required approval and the installed version received Welcome.md after the user granted Documents.

### What the reported bytes measure

`check.ts` measures `size(component.wire)`. This serializes one `ctk-js/1` executable as compact UTF-8 JSON. Each instruction is represented as an array with offset, byte length, opcode, operand scale, operands and symbols. The sum of the byte lengths estimates the footprint of a packed instruction stream. The application transports the arrays. It also transports the constant tables and source positions. The separate ign listing is created by the UI server after decoding. Generated audio Wasm belongs to the audio processor.

| Window | Functions | Instructions | Sum of instruction lengths in bytes | Executable JSON in bytes |
| --- | ---: | ---: | ---: | ---: |
| Files | 41 | 2,312 | 5,474 | 101,728 |
| Markdown | 37 | 2,365 | 5,061 | 99,915 |
| Code Editor | 37 | 2,365 | 5,061 | 99,921 |
| Music Player | 15 | 799 | 1,739 | 34,414 |
| Browser | 25 | 1,361 | 2,986 | 57,808 |

For Files, the instruction fields use 53,570 JSON bytes, positions 6,021, constants 16,090, entry JSX 7,586 and the source file map 7,602. Other fields use 10,859. The two source fields contain the same entry in the current format. Keeping that format preserves the existing recompilation check.

The [original policy](../../PATCHOS-001--patchos-browser-operating-system-and-programmable-services/sources/patchos-design.md) suggested 128 KiB per wire object as an initial default. The final CTK-JS design uses the **2 MiB whole-package limit**. A separate cap on each executable mostly constrained JSON overhead. Keeping the aggregate check covers the builder source, manifest, all window programs and assets together. The source and input bundle are checked before compilation and the resulting bundle is checked before registration. App Studio emits compact JSON to keep export and import aligned. Ordinary IR program limits, diagnostic previews and runtime work limits remain independent.

The large-source walkthrough built and launched a 396,575-byte exported package with a 264,833-byte CTK executable and a 131,353-byte builder. It also confirmed rejection of an oversized package. This measures size acceptance only. Padding a source comment adds no work to an application handler.

### Reproduce the checks

Run `pnpm check:workstation`, `pnpm typecheck` and `pnpm workstation` in `workbench/`. With the built desktop served locally, run the browser scripts using Node. Pass the installed Playwright package path and the URL as positional arguments. The scripts open Chrome in a disposable browser profile. The size script runs from the workbench directory using standard input so Node resolves the existing esbuild dependency.

```sh
# From workbench/
ticket=../ttmp/2026/12/12/PATCHOS-024--migrate-workstation-applications-to-ctk-js
node < "$ticket/scripts/03-wire-size.cjs"
# Set playwright to the installed Playwright module path and url to the served patchos.html
node "$ticket/scripts/01-player-browser.cjs" "$playwright" "$url"
node "$ticket/scripts/02-files-documents.cjs" "$playwright" "$url"
node "$ticket/scripts/04-package-budget.cjs" "$playwright" "$url"
```

[Music Player](../sources/screenshots/music.png) · [Browser](../sources/screenshots/browser.png) · [Files](../sources/screenshots/files.png) · [Markdown](../sources/screenshots/markdown.png) · [Files bytecode](../sources/screenshots/files-bytecode.png)

## Later

- Move Paint and the other native tools separately because they own independent graphics and inspection interfaces.
- Add further compiler metadata only if these applications expose a concrete missing source coordinate.
- Publish the new workstation when requested. This ticket changes the local build.
