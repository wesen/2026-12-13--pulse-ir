---
Title: Moving the player, browser and document tools into CTK-JS packages
Ticket: PATCHOS-024
Status: active
Topics:
    - patchos
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Move four desktop workflows into inspectable CTK-JS packages. Keep resource access behind the existing broker and native widgets."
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

## What already works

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
| Browser | Load a path, follow links, render safe Markdown, store bookmarks, launch viewer | `main.tsx` hypertext service and current Preview renderer |
| Files | List and watch, create, import/export, rename, move, trash, restore and open | `files.ts` with exact metadata revisions and existing associations |
| Markdown | Read, write, save a copy, reload, transform, clipboard, draft and preview | Document in `apps/Files.tsx`, `files.ts`, `runtime.ts` |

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

## Later

- Move Paint and the other native tools separately because they own independent graphics and inspection interfaces.
- Add further compiler metadata only if these applications expose a concrete missing source coordinate.
- Publish the new workstation when requested. This ticket changes the local build.
