---
Title: From pointer events to workspace restore in CTK JS
Ticket: PATCHOS-025
Status: active
Topics:
    - patchos
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/workstation/ReactSession.tsx
      Note: Host resources and activation lifetime
    - Path: repo://workbench/workstation/apps/desktop-apps.ts
      Note: Bundled application definitions
    - Path: repo://workbench/workstation/archive.ts
      Note: Workspace import and export
    - Path: repo://workbench/workstation/desktop.ts
      Note: Registry launch and UI mount
    - Path: repo://workbench/workstation/graphics.ts
      Note: Brush surface and undo
    - Path: repo://workbench/workstation/workflow.ts
      Note: Terminal plans and delegation
ExternalSources: []
Summary: Move Paint, Image Viewer, Terminal and Settings into executable CTK-JS packages. Keep native resources with their owners and verify the complete drawing and restore workflow.
LastUpdated: 2026-12-12T21:44:19.524179367-05:00
WhatFor: ""
WhenToUse: ""
---

# From pointer events to workspace restore in CTK JS

## A picture as a test of the desktop

You are going to draw a line, save it in Pictures, open it from Terminal, edit it again and move it to a new desktop using Settings. That is a useful first assignment because a single image passes through four applications, two compilers, the broker, the file store and finally an archive. At the end you should be able to select each application in System Inspector and identify the instructions behind a button.

Start in `workbench/workstation/`. Paths in this guide are relative to that directory unless specified. The observations describe revision `38928d1`. The migration below is the proposed change. The other workstations in this repository are separate builds.

### Supported domain

- The desktop runs in a browser with trusted CTK JavaScript packages, React and the existing file and graphics services. Each Paint launch owns one window with one drawing surface. Two launches have different owners.
- Paint accepts the existing brush programs, pointer input, its two layers and images that the browser can decode within the current graphics limits. A saved PNG contains the composite. Undo history and editable layers belong to the running window.
- Terminal accepts the grammar in `workflow.ts` and registered `pipe/1` programs. It operates on PatchOS services. There is no operating-system command shell behind the command box.
- Settings handles the current `patchos.workspace/1` format and the existing light and dark themes. Restoration replaces the entire local workspace and closes windows. A file grant on one folder cannot authorize this operation.

### Establish a baseline

Build from `workbench/` with `pnpm workstation` and serve `workstation/dist/` locally. Open System Inspector, select Requests and turn on Capture bodies before opening Browser. Filter on `ui.mount`. Select Executable. You should see the module entry, functions and bytecode. Repeat with the original Paint.

In a fresh Chrome context, `scripts/01-probe.cjs` opened Inspector, Browser and the four target applications. It counted six `desktop.openWindow` requests and one `ui.mount`. The one mount belonged to Browser. This also explains why looking at a request alone can be confusing. The sender is the desktop, which is responsible for mounting the application. The owner displayed in the mount details identifies the new process. After migration, the same sequence should show five mounts. Inspector remains a host application until PATCHOS-027.

## Understand the existing execution path

An application can be described by a JavaScript builder. The builder runs once in the author worker and publishes data. It constructs a manifest, which declares windows and requested service methods, and programs, which contain the code that those windows will execute. A React window has a model whose view name points at a program, typically `@main/react`. That name is local to a package. Two different apps can use it.

The compiler worker in `jsx.worker.ts` calls `compileComponent` in `jsx.ts`. Sucrase lowers JSX. The compiler toolkit (CTK) compiles the resulting JavaScript modules into bytecode. `../bytecode.ts` records functions, instructions, constants, module links and original source. This serializable representation is the executable carried in a `ctk-js/1` program. When an application is imported, `runtime.ts::checkPackage` recompiles the source and compares it with the supplied executable.

```text
desktop-apps.ts + JSX text
        |
        v
    author worker ------> manifest and sources
                                  |
                             JSX worker
                                  |
                                  v
                       verified app package
                                  |
launcher -> registry.launch -> desktop.openWindow
                                  |
                                  v
                  ui.mount(id, program, executable)
                                  |
                  ModuleSession -> HostRuntime -> React
                                  |
                              os.call(...)
                                  |
                       broker -> service method
```

`desktop.ts` resolves an installed generation and allocates a process. A process has an owner ID and grants. A grant identifies a destination and the allowed methods. `ui.mount` checks that the incoming executable matches the program bound to the window. `ReactSession.tsx::startReact` creates a CTK module session, supplies named host libraries and mounts the default export with `{os,input}`. CTK translates the bytecode into an intermediate representation called ign. React calls the compiled functions through HostRuntime when rendering or dispatching events.

Compare `apps/Music.jsx` with the original `apps/Paint.tsx`. The former runs this full path. The latter is referenced by a component field in `catalog.ts`. Its callbacks run in the desktop's JavaScript bundle. Registering that same whole component under a new library name would make its wrapper visible in the inspector while hiding all the consequential callbacks. Move those callbacks into the package. Keep only specific browser resources in host widgets.

## Design the boundary before moving the controls

A package requests services in its builder. It imports React hooks and reusable components by name. `os.call` sends a structured-cloned payload with the caller's grant. The browser cannot clone a live canvas into a normal request. Keep the element in the UI process, bind it to the current owner and send point records. This follows the precedent of the oscilloscope. A raw context object passed into application code would also expose desktop administration functions.

```js
const { app } = PatchSDK
publish(app("local.viewer").title("Image Viewer")
  .window("main", {title:"Image Viewer"})
  .require("files", {
    source:"builtin:files", iface:"directory/1",
    rights:["watch","list","read","resolve"]
  })
  .require("launcher", {
    source:"builtin:launcher", iface:"launcher/1",
    rights:["open"]
  })
  .react("main", {
    entry:"Viewer.jsx", files:{"Viewer.jsx": source}
  }).build())
```

Here `source` stands for the JSX text inserted into the editable example by `apps/desktop-apps.ts`. The actual source is included with the standalone HTML. App Studio and startup read the same examples. Remove the old components, catalog entries, source map entries in `apps/Inspect.tsx` and the native context helpers they made necessary. A single launch path makes the inspector a useful test of the migration.

### Authority and service surface

The old public service set in `runtime.ts` authorizes entire endpoints. Adding every method of `registry` or `ui` to it would let a package request installation or mounting. Express the subset available to packages at service registration or verification, and still check the actual method on every send. The registered service and the package's requested rights must both allow the call. Preserve the desktop-only launch and install grants.

| Caller | Requested operations | Payload or reply |
| --- | --- | --- |
| Paint | registry.programs | brush/1 programs |
| Paint | graphics.open | image Blob or null and extra brushes, returns names |
| Paint | graphics.start, points, finish | stroke parameters, sample array, cancel flag |
| Paint | graphics.undo, redo, png | current surface, PNG Blob |
| Paint | files.read, createFile, write | file ID, name and expected content revision |
| Image Viewer | files.watch, list, read, resolve | current scoped image and changes |
| Viewer and Terminal | launcher.open | approved title and selected ID |
| Terminal | workflow.run, cancel | command or plan, rows and optional open target |
| Terminal | registry.programs, ui.list, ui.inspect | pipe/1, windows and selected snapshot |
| Terminal | files.list, resolve, readText, mkdir | delegated workflow operations |
| Settings | workspace.theme, export, restore | new theme, archive Blob, selected archive |
| Settings | files.list, watch | visible file totals |

Use the existing shipped-object trust check in `main.tsx`. An imported copy of Terminal needs explicit approval even if its ID matches a bundled tool. Call out inspection and whole-workspace access in the permission dialog. Require host confirmation for destructive restore. The desktop supplies the owner's identity. Never take it from request data. Packages run in the same JavaScript realm as the host. Grants control broker operations and do not isolate arbitrary JavaScript.

## Paint and the graphics service

Two compilation jobs happen here. The UI program chooses a brush, collects points, handles Escape and issues Save. The brush is a different program. `graphics.ts::surface` asks `compiler.worker.ts` to compile each brush using `brush.ts::compileBrush`. The compiler builds a typed Mid function, verifies it and emits a Wasm module exporting `pixel`. The service calls this function to produce the stamp bitmap and caches the last stamp by brush, radius and color. It places this stamp along the path between successive points. The React component need not produce individual pixels.

```text
CTK pointer callback                      graphics service
  pointer down -> start(pos,brush,...) -> snapshot layer
  move -> collect samples
  animation frame -> points(batch) ----> interpolate, stamp
  up -> drain pending batch -> finish -> commit undo entry
  Escape or lost capture -> finish ----> restore snapshot
  Save -> png -> files.write ----------> new content revision
```

A DOM canvas has a CSS rectangle and a backing bitmap. A point at the center of a displayed 480 by 300 rectangle must land at (480,300) on the existing 960 by 600 blank bitmap. Subtract the rectangle's left and top first. On image load use the actual bitmap dimensions. The graphics service changes the target size to the decoded dimensions. Preserve the existing image budget and radius constraints at the service boundary.

```text
on pointer down when ready:
    remember the active pointer and capture it
    scale the point into bitmap coordinates
    send start with layer, color, radius, brush and erase

on move of the active pointer:
    append a plain point
    arrange one flush on the next animation frame

on pointer up or cancellation:
    ignore unrelated or already-finished pointers
    clear the active pointer
    cancel the scheduled flush
    send remaining points before committing
    send finish with the cancellation flag
    mark the document dirty for a committed stroke
```

The old component can receive a lost-capture event immediately after pointer up. Finishing once prevents a spurious second cancellation. If a request fails, surface it in the status line. Close must detach the canvas and cancel a scheduled flush. Check tool changes and the stroke's layer index before indexing arrays. Reject non-finite positions before computing interpolation work. A huge coordinate otherwise leads to a large loop even for one sample. Batch moves using the browser's frame callback. Sending each move to the broker wastes the existing rate and pending-call budgets.

Use `os.useCloseGuard` from the document migration. A save encodes the surface, then either writes with `expectedRev` or creates a file under Pictures or the current directory grant. Keep unsaved changes dirty until that revision is confirmed. Export downloads the encoded Blob without treating the workspace file as saved. Use one host download operation for images, Terminal results and archives.

## Image Viewer and file handoffs

The viewer calls `useFiles(os)` from `patchos/ui`. Keep the selected ID in component state so the same selection survives a rename. Read the selected file again when its content revision changes. An object URL gives an image element access to the returned Blob. Release it on replacement or unmount. Ignore stale completions after the selection changes.

Edit in Paint sends `launcher.open({title:"Paint",id})`. `navigation.ts` resolves that ID under the caller's scope. The target receives metadata and reads the bytes with its own grant. Passing a file ID avoids sending image content as launch input and preserves the target's permission decision.

## Terminal and delegated requests

Enter `open Pictures/Study.png` after saving in Paint. The handler sends `workflow.run({input})`. `workflow.ts` tokenizes the command and delegates `files.resolve`. The returned metadata includes a MIME type. The component calls the shared association function and asks the launcher to open Image Viewer. Opening a directory must reach Files. Resolve the current directory relative to the caller's grant for listing and creation.

A second exercise is `ls Pictures | mime image/ | take 1`. The service builds a `pipe/1` plan with a paged file source, filter and take stage. The runner bounds work, row count, requests and result bytes. Return the plan with the rows so the application can display it using the same listing and YAML widget as the inspector. Reimplementing the parser in JSX would introduce a second command language.

```text
run(input):
    remember a new command generation
    result = await workflow.run(input)
    if generation still current:
        show rows and plan
        if result.open: send launcher.open
cancel():
    invalidate the pending result
    send workflow.cancel
```

The workflow service already owns cancellation per process. The generation check protects the visible result when an older reply arrives later. The two mechanisms have different responsibilities. The UI also keeps editable command history, the pipeline selector and result export.

## Settings and restore ordering

`archive.ts` writes a four-byte manifest length, UTF-8 JSON and distinct binary contents addressed by SHA-256. The manifest includes nodes, theme, installed applications, records and a digest table. `unpack` validates the table, hashes, required folders, package shape and journal before calling the transactional store in `files.ts`. Keep these checks on the service side. The application only selects the file, requests the operation and displays progress.

```text
workspace.restore(file):
    ask the user to confirm replacement
    consult each live window's close guard
    unpack and commit the archive
    complete the request
    release owners and persist the restored theme
    reload a durable desktop or rebuild the memory session
```

If the service destroys the caller while processing the request, owner cleanup can reject the pending reply. Run the desktop restart after the service operation. Restored packages still pass the normal recompilation check at registration. An archive contains private data and should be tested in a disposable browser profile.

## Implementation order and review

1. Extend `runtime.ts` and `desktop.ts` at the grant boundary. Register the appropriate service methods in the browser and the package check. Verify that an app cannot request `ui.mount` or `registry.install`.
2. Add the host canvas binding to `ReactSession.tsx` and `graphics.ts`. Move application logic to `apps/Paint.jsx` and `apps/Viewer.jsx`. Register them alongside Browser. Test drawing in two windows, cancellation, undo, redo and opening an existing file.
3. Move Terminal and Settings to `apps/Terminal.jsx` and `apps/Settings.jsx`. Remove obsolete host branches in `main.tsx`. Verify an approved scoped Terminal and confirm a cancelled restore leaves the session open.
4. From `workbench/` run `pnpm check:workstation`, `pnpm typecheck` and `pnpm workstation`. In Chrome follow the opening exercise, restore into a fresh profile, check the pixels and inspect the four mount requests. Record evidence in this ticket.

### Later

- PATCHOS-026 will edit these modules directly as named files.
- PATCHOS-027 will make the remaining inspector and process controls executable packages.
- A separate isolation project is required for untrusted JavaScript.
