---
Title: Building a multi file App Studio that can rebuild itself
Ticket: PATCHOS-026
Status: active
Topics:
    - patchos
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/Editor.tsx
      Note: CodeMirror completion and state
    - Path: repo://workbench/workstation/apps/Builder.tsx
      Note: Existing Studio controls
    - Path: repo://workbench/workstation/jsx.ts
      Note: JSX transforms and file diagnostics
    - Path: repo://workbench/workstation/main.tsx
      Note: Installation and permission flow
    - Path: repo://workbench/workstation/runtime.ts
      Note: Worker compilation and verification
    - Path: repo://workbench/workstation/sdk.ts
      Note: Package and named module builder
ExternalSources: []
Summary: Build an editable multi-file application project around the existing module compiler. Use that editor to rebuild App Studio and export an instrument for another desktop.
LastUpdated: 2026-12-12T21:44:20.724317479-05:00
WhatFor: ""
WhenToUse: ""
---

# Building a multi file App Studio that can rebuild itself

## What you will build

Imagine that App Studio's toolbar label comes from `labels.js`. Open the running editor's own project, change that label, build it and launch a second copy. The old editor must remain usable while you compare the two. Introduce a syntax error in the imported file and repeat the experiment. This time you should be able to jump directly to that file, fix it and rebuild without losing the working editor.

The compiler toolkit (CTK) translates the JavaScript modules into inspectable executable programs. This is self-hosting at the application level. App Studio's tabs, project changes, build orchestration, diagnostics and install decisions run as a CTK JavaScript application. The host still provides CodeMirror, compilation workers, a permission dialog and the module runtime. Keeping those facilities in the desktop lets an editor rebuild itself without taking over the process that is verifying its replacement.

The source survey and measurements use `38928d1`. File paths are relative to `workbench/workstation/`. PATCHOS-025 supplies the method-level permission boundary and moves the four ordinary desktop tools before this ticket. This document specifies the next increment. The project APIs described below are proposed.

### Supported projects

- Trusted PatchSDK applications with JavaScript or JSX sources and existing package resources, including Pulse and score programs. An application may declare more than one window. Each React window selects an entry from its own module set.
- Static and dynamic imports within that set and host libraries explicitly supplied by the UI server. Use `react` and `patchos/ui` as the starting libraries. Package-relative filenames follow the existing compiler rules.
- Current single-source examples and declarative applications remain editable as author programs. The multi-file path covers packaged modules. Add the structured project data to the examples that need whole-project editing.
- Keep the existing 2 MiB compact UTF-8 application package budget. Builder source, original files, generated code, metadata and assets all count. Trusted programs execute in the desktop realm. Source editing does not imply permission to run an installed application.

## Read the current program in execution order

`apps/Builder.tsx` owns a single text buffer. It selects entries from `apps/examples.ts`, calls the injected `ctx.build` function, displays a returned bundle through `PackageData` and calls `ctx.install`. The imported-package path calls `ctx.verify` first. Export writes the compact application JSON. The current editor knows how to color some JSX embedded in a template string through `apps/Data.tsx::packageLanguage`. That is highlighting, not a project representation.

Follow a build through `main.tsx` to `runtime.ts::author`. The author worker executes the outer JavaScript with `PatchSDK` and `publish`. The builder in `sdk.ts` creates the manifest, models and named programs. Its `react` method accepts either a source string or an object containing an entry and a map of files. The JSX worker compiles each such program. `verify` checks the resulting package, service names and requested rights. A saved package follows `checkPackage` on import. The compiler regenerates the program from its stored sources and compares the executable before use.

```text
Author JavaScript ------> author.worker.ts
Project files ------------------+
                                |
                         named React program
                                |
                    jsx.worker.ts / compileComponent
                                |
             Sucrase per file -> CTK compileModules
                                |
                     encodeModules -> verify
                                |
                          build candidate
                          /             \
                  preview window     approved install
                                       |
                              registry generation
```

A generation is the registry's identity for one installed version. It is different from the version string in the manifest. `desktop.ts::registry.launch` checks the generation passed by the launcher against the resolved application. A running window retains the session it already mounted. That lets an editor continue to run after another instance has installed its successor.

### Evidence from a two-file experiment

From `workbench/` run `node < ../ttmp/2026/12/12/PATCHOS-026--self-hosting-multi-file-app-studio/scripts/01-probe.cjs`. It uses the repository's existing esbuild configuration and calls the real JSX compiler with these files.

```js
// App.jsx
import {label} from "./label.js"
export default function App() {
  return <p>{label}</p>
}

// label.js
export const label = "Version A"
```

Both the original and the version with the label changed to Version B yielded five functions and 4,391 executable JSON bytes. Inspecting the constant table showed the changed string. Byte length is therefore unsuitable as a change detector. Replacing the dependency with an unfinished expression produced `label.js · SyntaxError: Unexpected token (1:23)`. This result exercises the compiler, including the filename. The current worker bridge returns a message. Clickable ranges still need structured diagnostic data.

## One source of editable project data

Use a project containing one builder script and a map of source texts. Give the author worker a read-only snapshot of that map as a third argument. A builder refers to source names directly. A separate build-time AST parser for JavaScript templates would break when the builder computes a filename or chooses a component inside a lambda. Passing source text through a map works with ordinary JavaScript.

```js
// Proposed author input
const {app} = PatchSDK
publish(app("local.studio").title("App Studio")
  .window("main", {title:"App Studio"})
  .require("builder", {
    iface:"builder/1", source:"builtin:builder",
    rights:["build","verify"]
  })
  .react("main", { entry:"App.jsx", files })
  .build())
```

The actual Studio manifest must also declare the reviewed project-read and installation operations described below. The fragment illustrates how files reach `react`. For a multi-window project the builder can construct a subset of the map for each window. Keep paths unique across the project. An imported builder that generates source internally can remain a single editable script. Do not reconstruct arbitrary JavaScript source from its compiled output.

### Persistence and identity

Keep the builder in `bundle.source`. For a named project, reconstruct the editable file map by taking the union of the checked React programs' `wire.files` maps. Use each project-relative path for the same text wherever it occurs. Report a collision at build time if two windows assign different text to that path. Include every project file in a window's source set so export retains even a module that is not yet imported. For single-window Studio this follows directly from passing `files` to the builder. This avoids a second copy of the text or a separate index to keep synchronized. Verify the bundle before materializing imported project files.

Keep the UI's draft separate from the build result. A draft has an application ID, builder, file map, selected path and edit revision. Every content change advances the revision. File selection and cursor motion update presentation only. A build result records the revision that produced it. A single pending generation token distinguishes two builds of the same revision. Use React state for visible data and a ref for the latest token so completions never compare against a stale render.

```text
on edit(path, text):
    replace only the changed file
    advance draft revision
    mark candidate stale
    if live build is enabled: request build

request build:
    snapshot the draft and its revision
    queue the newest snapshot if a build is running
    otherwise start builder.build(snapshot)

on completion:
    publish diagnostics or candidate only for current draft
    if newer input is queued: build that snapshot next
```

Coalescing to the most recent queued revision avoids an arbitrary time threshold and an unbounded worker queue. Build-only is the default. Running code and installing a replacement remain separate user actions. A full rebuild uses the already verified compilation path. Incremental module compilation would require dependency invalidation and is unnecessary to prove live editing here.

## Host and application responsibilities

### The editor widget

Start in `../Editor.tsx`. The existing React component constructs a CodeMirror view, enables completion, generates hover text from the docs property, responds to text changes and takes source sites for highlighting. Reuse those extension points. Expose an editor component in the `patchos/ui` library with value, path, language, diagnostics, declarations and onChange. Wrap the existing editor only where the host must supply actual language objects or own a CodeMirror view. Keep file tabs, tree selection and build sequencing in compiled modules.

- Give each file its own CodeMirror state so undo cannot cross into another source. Keep that state inside the editor component, never inside the serialized project.
- Use JSX mode for a component and the existing builder language for the outer script. The project tree supports create, rename and delete. A rename should trigger a new build. Show unresolved imports using the normal diagnostic path.
- Feed declarations for PatchSDK, `os.call`, `os.watch` and host widgets through the existing completion source. Use package imports to limit the visible library names. Service method suggestions come from the manifest's granted aliases. Completion is a writing aid. The broker still checks the call.
- Put shared text inputs, dialogs, menus and theme-aware controls in the same library when both Studio and another app use them. Keep ordinary HTML elements available. Compare App Studio's module selector with the file selector in Image Viewer before extracting a common picker.

### Compiler diagnostics

`jsx.ts` currently catches a per-file transform failure and embeds the path in a string. Extend the worker response at the capture site. Carry `{file,line,column,message}` when a location exists. Preserve the original compiler text. Capture linkage diagnostics at the module resolver and show errors with no reliable location in the build panel. The editor should only move the cursor to a real coordinate. An offset into transformed JavaScript may be on the right line and the wrong JSX column. Keep the source stage explicit and highlight the line when only that is known.

Use `../os/service.ts` and `../os/host.ts` to carry the diagnostic record from the worker to the caller. Apply the change in the common worker path if it benefits both the author and JSX workers. Do not infer a module path by splitting every error string on punctuation. The colon before a line number in a parser message has a different meaning from a module identifier.

### Proposed broker operations

| Request | Data returned or action | Host responsibility |
| --- | --- | --- |
| builder.project | builder and files for the chosen registered application | resolve an approved source selection |
| builder.build | verified candidate or diagnostics | call the author and JSX workers |
| builder.verify | checked imported bundle | recompile and compare existing executable |
| builder.preview | window identity for a temporary candidate | show permissions, mount without persistence |
| builder.install | approved registered generation | delegate to shell-owned registry installation |

Keep Studio's installation entry narrower than a general registry grant. The host must decide whether to show the ordinary trusted-code warning and directory picker. A manifest ID does not identify a shipped binary. A replacement cannot inherit the one-click rights of the original. A temporary preview must have a distinct process owner. Use the same allocation, grant and mount code as installed windows. Pass a candidate selected by the host to that path instead of implementing a second interpreter.

## How Studio bootstraps itself

Place the compiled editor entry and its modules alongside the other editable desktop applications. Keep one bundled editor definition available through the shell's existing shipped package path, even when an installed version is selected. On a fresh launch with no replacement the shipped editor reads its own project. When an installed editor cannot launch, the user must be able to open the shipped editor explicitly and repair the stored project.

```text
Studio A (installed generation g)
    | reads project, changes labels.js
    v
candidate revision r -> preview B with another owner
    | user accepts installation
    v
registry saves generation g+1
    | A still holds its current session
    v
next launch resolves generation g+1
```

Update `main.tsx::savePackage` so the successful durable write precedes activation of the replacement for installed revisions. The current code registers first and can report a session-only install if persistence fails. Make that state clear to the user. Do not close the editor that owns a dirty draft during a rebuild. Integrate the existing close guard and recovery journal. Draft state needs its own record shape because a code project has more than one buffer. Validate it in `archive.ts` before restore.

## Implementation sequence and checks

1. Keep `scripts/01-probe.cjs` as the compiler baseline. Update `author.worker.ts`, `runtime.ts` and `sdk.ts` for named project input and file extraction. Test a two-file edit and a multi-window package referencing the same file.
2. Use `apps/Builder.tsx` as the functional inventory. Implement the tree, independent buffers, completion and build diagnostics in the new Studio package. Exercise selecting another file while compilation is outstanding.
3. Add reviewed preview and install actions through the desktop. Reuse `apps/Data.tsx::PackageData` and the inspector for generated programs. Remove native Studio from `catalog.ts` once the shipped editor can rebuild itself.
4. Build with `pnpm workstation`. In a disposable desktop, break an imported module, follow the error, fix it, preview it and install the result. Launch the new editor. Export an edited Synth Studio and verify it in an empty offline workspace. Confirm that its original source files, executable and permission requests all survive.

### Later

- Automatic rewriting of imports on rename needs syntax-aware edits and is independent of the file editor.
- Package registries and external dependency resolution would expand the current offline import domain.
- PATCHOS-027 owns debugger stepping and runtime supervision.
