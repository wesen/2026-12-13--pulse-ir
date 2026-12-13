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

## Delivery plan

### 1. Use upstream CTK and make a whole action traceable

The workstation pins [CTK PR #87](https://github.com/go-go-golems/compiler-toolkit/pull/87) at `67d4027`. The browser entry and Wasm backend supply the functionality previously added by source rewrites. Pulse asks for `keepOrigins: true` during emission.

Inventory's Load calls `storage.resolve` and `storage.readText`. The [observed trace](ttmp/2026/12/12/PATCHOS-023--run-multi-file-ctk-javascript-apps-and-inspect-async-service-calls/sources/screenshots/inventory-load.png) contains separate request IDs and one action root with the same window owner. Text Lens demonstrates nested calls across module boundaries.

### 2. Make ordinary applications easy to build

Ship shared form controls, dialogs, menus, theme tokens and service API documentation with the desktop. Start with the controls that Inventory and Synth Studio both need. Keep native React elements and hooks available. Apply the existing timer and subscription cleanup pattern to additional host resources.

Let App Studio edit a package of named source files. Resolve imports against the packaged files and declared libraries. Show compiler diagnostics in the offending file. Rebuilding a draft should leave the last working installation available until the new package passes verification. Demonstrate this by exporting an edited instrument and opening it on a fresh offline desktop.

### 3. Debug and supervise running applications

Extend activation history with source-level stepping, selected local values and measured timings. Keep invocation counts distinct from time spent executing and time waiting for services. Show cleanup, faults and restart controls per application. Test an audio reply arriving after Stop, a revoked grant and a rejected file write.

Before accepting untrusted JavaScript, isolate execution from the desktop realm and enforce resource limits there. Current service permissions control broker access. They cannot isolate arbitrary code running alongside React. Keep this distinction explicit in installation and sharing flows.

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
