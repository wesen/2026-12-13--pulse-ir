# PatchOS roadmap

[Project overview](README.md) · [Current application design](ttmp/2026/12/12/PATCHOS-022--executable-ctk-javascript-windows-for-patchos/design-doc/01-compiling-and-mounting-react-applications-through-ctk.md) · [Implementation diary](ttmp/2026/12/12/PATCHOS-022--executable-ctk-javascript-windows-for-patchos/reference/01-diary.md)

## The goal

A musician should be able to open a sequencer, change how it generates notes, build a new control for it, save the result as an application and send the package to someone else. A developer should be able to select any of those controls and find the handler, the messages it sent and the code that ultimately ran. Both workflows should work offline.

The desktop supplies windows, storage, graphics, audio and the service broker. Applications supply programs and declare which services they want. The compiler toolkit (CTK) makes those programs executable and inspectable. Keeping the boundary visible is a design requirement. If an application can issue a request, its author should be able to find out which window issued it, which service received it and what happened.

## Where the six-part UI plan stands

[PATCHOS-022](ttmp/2026/12/12/PATCHOS-022--executable-ctk-javascript-windows-for-patchos/index.md) introduced the JavaScript application path. [PATCHOS-023](ttmp/2026/12/12/PATCHOS-023--run-multi-file-ctk-javascript-apps-and-inspect-async-service-calls/index.md) integrates the compiler's language features into the workstation. [PATCHOS-024](ttmp/2026/12/12/PATCHOS-024--migrate-workstation-applications-to-ctk-js/index.md) moves Music Player, Browser, Files and the two document editors through the same compiler and package lifecycle.

| Area | Working today | Next observable result |
| --- | --- | --- |
| Browser compiler | A worker transforms JSX per file and compiles through CTK's browser entry. | Show file-specific diagnostics directly in App Studio. |
| Executable format | `ctk-js/1` preserves file-qualified bytecode, positions and ordered module bindings. Imported packages are recompiled for comparison. | Offer a rebuild when a saved package targets another compiler. |
| UI server | Module windows share editing, preview, file and scope widgets while keeping separate sessions and grants. | Expose the widget API in App Studio. |
| Process lifecycle | Resuming a handler retains its service budget. Closing its window aborts the signal and clears timers and subscriptions. | Surface uncaught asynchronous application errors per window. |
| Inspector | Activity links a suspension to source, bytecode and ign. Root IDs group related service calls. | Link the call row directly to broker request and reply details. |
| Language | Text Lens uses async functions, modules, a private field, an async generator and for await. | Expose a package editor for the existing named files. |

## Current integration

The workstation pins CTK main at `d15191e` including [PR #88](https://github.com/go-go-golems/compiler-toolkit/pull/88) and [PR #87](https://github.com/go-go-golems/compiler-toolkit/pull/87). The browser entry and Wasm backend supply the functionality previously added by source rewrites. Pulse asks for `keepOrigins: true` during emission.

Inventory's Load calls `storage.resolve` and `storage.readText`. The [observed trace](ttmp/2026/12/12/PATCHOS-023--run-multi-file-ctk-javascript-apps-and-inspect-async-service-calls/sources/screenshots/inventory-load.png) contains separate request IDs and one action root with the same window owner. Text Lens demonstrates nested calls across module boundaries.

## Three implementation tickets

These milestones cover the seven applications still in the [native catalog](workbench/workstation/catalog.ts). They target trusted CTK-JS packages on the current browser desktop. Each milestone pairs service work with the applications that exercise it. A single migration ticket would tie everyday file and graphics workflows to the completion of the debugger.

### [PATCHOS-025](ttmp/2026/12/12/PATCHOS-025--desktop-graphics-terminal-and-settings-in-ctk-js/design-doc/01-from-pointer-events-to-workspace-restore-in-ctk-js.md) · Paint, Image Viewer, Terminal and Settings

Move the four applications into [desktop packages](workbench/workstation/apps/desktop-apps.ts). Start with [Paint and Image Viewer](workbench/workstation/apps/Paint.tsx). Expose canvas attachment through a window-owned widget, run pointer handlers in CTK-JS and reuse the graphics service for strokes, undo and PNG export. Give Terminal and Settings explicit grants for their existing workflow, file and workspace operations. Keep restore and process inspection restricted to authorized callers.

**Walkthrough.** Draw and save a PNG, open it from Terminal in Image Viewer, then return to Paint through **Edit in Paint**. Export the workspace in Settings and restore it on a fresh desktop. Check each application's `ui.mount` and service calls in System Inspector.

### [PATCHOS-026](ttmp/2026/12/12/PATCHOS-026--self-hosting-multi-file-app-studio/design-doc/01-building-a-multi-file-app-studio-that-can-rebuild-itself.md) · Multi-file App Studio that can rebuild itself

Move [App Studio](workbench/workstation/apps/Builder.tsx) into a CTK-JS package and use its own source as the first multi-file editing project. The existing compiler accepts named files. Add a file tree, autocomplete, file-specific diagnostics and live rebuilds to the editor. Route build and verification through the builder service and keep installation approval in the shell.

Document the shared widgets and service APIs in App Studio. Start with the form controls, dialogs, menus and theme tokens that Inventory and Synth Studio both need. Keep native React elements and hooks available.

**Walkthrough.** Edit an imported module in App Studio's own package. Verify that a failed build identifies the file and leaves the running editor usable. Fix the error, launch the rebuilt editor and use it to export an edited instrument for a fresh offline desktop.

### [PATCHOS-027](ttmp/2026/12/12/PATCHOS-027--inspection-debugging-and-process-supervision/design-doc/01-tracing-requests-and-supervising-applications-from-ctk-js.md) · System Inspector, IR Studio and process supervision

Move [System Inspector](workbench/workstation/apps/Inspect.tsx) and [IR Studio](workbench/workstation/apps/IR.tsx) into CTK-JS packages. Extend the existing broker, telemetry and process services for application messaging, background services and restart. Use the same request IDs and owner information for supervision and debugging so an operator can trace a failing call before restarting its owner.

**Walkthrough.** Trace a request from an application to a background service, open a captured compiler input in IR Studio and step through its caller with selected local values visible. Separate execution time from service wait time. Revoke a grant, inspect the fault, restart the owner and confirm that old subscriptions have stopped. Check a rejected file write and an audio reply arriving after Stop.

### Later

- Isolate untrusted JavaScript from the desktop realm before accepting it. Broker permissions alone cannot isolate arbitrary code running alongside React.

## JavaScript support

The [CTK JavaScript guide](https://github.com/go-go-golems/compiler-toolkit/blob/main/apps/js/README.md) explains the execution path. The [language roadmap](https://github.com/go-go-golems/compiler-toolkit/blob/main/apps/js/ROADMAP.md) links to each ticket and its runnable examples. The links below open the designs on CTK’s main branch. The pinned compiler includes host implementations for all six.

| Priority | Ticket and design | What an application gains |
| --- | --- | --- |
| Critical | [CTK-JS-ASYNC-001](https://github.com/go-go-golems/compiler-toolkit/blob/main/ttmp/2026/12/12/CTK-JS-ASYNC-001--async-functions-and-await-in-the-ctk-javascript-host-runtime/design-doc/01-compiling-async-functions-and-await-for-the-ctk-javascript-host-runtime.md) | Await service replies inside ordinary try, catch and finally blocks. |
| Critical | [CTK-JS-MODULES-001](https://github.com/go-go-golems/compiler-toolkit/blob/main/ttmp/2026/12/12/CTK-JS-MODULES-001--es-modules-and-dynamic-import/design-doc/01-link-and-evaluate-javascript-modules-in-a-browser-package.md) | Split code across files with import, export and dynamic import. |
| High | [CTK-JS-CLASSES-001](https://github.com/go-go-golems/compiler-toolkit/blob/main/ttmp/2026/12/12/CTK-JS-CLASSES-001--classes-inheritance-super-and-private-fields/design-doc/01-compile-class-bodies-and-preserve-receiver-semantics.md) | Extend a base model, call super and keep private state. |
| Medium | [CTK-JS-GENERATORS-001](https://github.com/go-go-golems/compiler-toolkit/blob/main/ttmp/2026/12/12/CTK-JS-GENERATORS-001--generators-and-yield/design-doc/01-resume-generators-through-next-throw-and-return.md) | Generate score events lazily and receive values through yield. |
| Medium | [CTK-JS-ASYNC-ITER-001](https://github.com/go-go-golems/compiler-toolkit/blob/main/ttmp/2026/12/12/CTK-JS-ASYNC-ITER-001--async-iterators-and-for-await/design-doc/01-consume-and-produce-asynchronous-iterators.md) | Consume asynchronous streams with for await and close them on early exit. |
| Medium | [CTK-JS-TEMPLATES-001](https://github.com/go-go-golems/compiler-toolkit/blob/main/ttmp/2026/12/12/CTK-JS-TEMPLATES-001--tagged-template-literals/design-doc/01-preserve-template-identity-and-tag-receivers.md) | Use tagged templates for formatting and component libraries. |

The compiler's browser bundle test exercises all six in one package. PatchOS uses the host interpreter for the application path. The Pulse audio compiler continues to emit Wasm.

## Later

- Native compilation of UI code needs evidence of a runtime bottleneck. Audio already has its own Wasm path.
- General npm acquisition and network imports need a package trust and distribution policy.
- BigInt, additional syntax and broader compatibility should follow concrete application requirements.
