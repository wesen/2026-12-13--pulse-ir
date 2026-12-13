# PatchOS roadmap

[Project overview](README.md) · [Current application design](ttmp/2026/12/12/PATCHOS-022--executable-ctk-javascript-windows-for-patchos/design-doc/01-compiling-and-mounting-react-applications-through-ctk.md) · [Implementation diary](ttmp/2026/12/12/PATCHOS-022--executable-ctk-javascript-windows-for-patchos/reference/01-diary.md)

## The goal

A musician should be able to open a sequencer, change how it generates notes, build a new control for it, save the result as an application and send the package to someone else. A developer should be able to select any of those controls and find the handler, the messages it sent and the code that ultimately ran. Both workflows should work offline.

The desktop supplies windows, storage, graphics, audio and the service broker. Applications supply programs and declare which services they want. The compiler toolkit (CTK) makes those programs executable and inspectable. Keeping the boundary visible is a design requirement. If an application can issue a request, its author should be able to find out which window issued it, which service received it and what happened.

## Where the six-part UI plan stands

[PATCHOS-022](ttmp/2026/12/12/PATCHOS-022--executable-ctk-javascript-windows-for-patchos/index.md) introduced the JavaScript application path. Its three examples exercise the first five areas below. The sixth area concerns the language those applications can use.

| Area | Working today | Next observable result |
| --- | --- | --- |
| Browser compiler | A worker runs Sucrase and the CTK frontend offline. The pinned build still rewrites CTK sources. | Build from a clean checkout using [CTK #86](https://github.com/go-go-golems/compiler-toolkit/pull/86) without either loader hook. |
| Executable format | `ctk-js/1` stores functions, constants, bytecode and positions. Imported packages are recompiled for comparison. | A multi-file application restores with the right file and line for each instruction. A compiler mismatch offers a rebuild. |
| UI server | `ui.mount` binds a verified program to a window. The host provides React, selected globals, `os.call`, `os.watch` and program resources. | Write a file editor and an instrument with shared controls and documented service methods. |
| Process lifecycle | Windows own sessions, watches and an abort signal. A render boundary displays errors. | Close or replace an app during a pending operation without leaving a subscription, updating a stale window or losing a handler error. |
| Inspector | JSX, bytecode, ign, invocation counts, service traffic and instruction origins are visible. | Select a suspended handler and follow its await, request, reply and continuation back to source. |
| Language | Synchronous components, closures, hooks and Promise chains run. | Write a multi-file application with native async handlers and no generated callback scaffolding in its listing. |

## Delivery plan

The milestones below describe outcomes. Only the JavaScript language features have new design tickets. Open desktop implementation tickets when their interfaces are ready.

### 1. Use upstream CTK and make a whole action traceable

Update the submodule, switch the worker and UI server to `@go-go-golems/ctk-js/browser` and request `keepOrigins: true` when emitting inspectable Wasm. Remove [the load hooks](workbench/toolkit.mjs) and their scratch patch together. The [upstream experiment](https://github.com/go-go-golems/compiler-toolkit/blob/1769a75e0ba120ed53399d6f9d4626f006cda748/ttmp/2026/12/12/CTK-BROWSER-001--portable-javascript-function-keys-and-wasm-instruction-origins-for-patchos/log/01-implementation-diary.md) already exercised that path in a temporary consumer. This repository still pins `3d99208`.

Use Inventory as the acceptance case. Its Load handler calls `storage.resolve` and then `storage.readText`. Today each `os.call` creates a separate action root. After async integration those requests should retain separate request IDs, share one action root and show the window as the sender of both. A second click should have a separate identity even if it stops at the same await.

### 2. Make ordinary applications easy to build

Ship shared form controls, dialogs, menus, theme tokens and service API documentation with the desktop. Start with the controls that Inventory and Synth Studio both need. Keep native React elements and hooks available. Add timers and other host resources with window-owned cleanup.

Let App Studio edit a package of named source files. Resolve imports against the packaged files and declared libraries. Show compiler diagnostics in the offending file. Rebuilding a draft should leave the last working installation available until the new package passes verification. Demonstrate this by exporting an edited instrument and opening it on a fresh offline desktop.

### 3. Debug and supervise running applications

Add activation history, source-level stepping, selected local values and measured timings. Keep invocation counts distinct from time spent executing and time waiting for services. Show cleanup, faults and restart controls per application. Test an audio reply arriving after Stop, a revoked grant and a rejected file write.

Before accepting untrusted JavaScript, isolate execution from the desktop realm and enforce resource limits there. Current service permissions control broker access. They cannot isolate arbitrary code running alongside React. Keep this distinction explicit in installation and sharing flows.

## JavaScript support

The [CTK JavaScript guide](https://github.com/go-go-golems/compiler-toolkit/blob/main/apps/js/README.md) explains the execution path. The [language roadmap](https://github.com/go-go-golems/compiler-toolkit/blob/main/apps/js/ROADMAP.md) links to each ticket and its runnable examples. The links below open the designs on CTK’s main branch. The submodule pinned here predates these documents.

| Priority | Ticket and design | What an application gains |
| --- | --- | --- |
| Critical | [CTK-JS-ASYNC-001](https://github.com/go-go-golems/compiler-toolkit/blob/main/ttmp/2026/12/12/CTK-JS-ASYNC-001--async-functions-and-await-in-the-ctk-javascript-host-runtime/design-doc/01-compiling-async-functions-and-await-for-the-ctk-javascript-host-runtime.md) | Await service replies inside ordinary try, catch and finally blocks. |
| Critical | [CTK-JS-MODULES-001](https://github.com/go-go-golems/compiler-toolkit/blob/main/ttmp/2026/12/12/CTK-JS-MODULES-001--es-modules-and-dynamic-import/design-doc/01-link-and-evaluate-javascript-modules-in-a-browser-package.md) | Split code across files with import, export and dynamic import. |
| High | [CTK-JS-CLASSES-001](https://github.com/go-go-golems/compiler-toolkit/blob/main/ttmp/2026/12/12/CTK-JS-CLASSES-001--classes-inheritance-super-and-private-fields/design-doc/01-compile-class-bodies-and-preserve-receiver-semantics.md) | Extend a base model, call super and keep private state. |
| Medium | [CTK-JS-GENERATORS-001](https://github.com/go-go-golems/compiler-toolkit/blob/main/ttmp/2026/12/12/CTK-JS-GENERATORS-001--generators-and-yield/design-doc/01-resume-generators-through-next-throw-and-return.md) | Generate score events lazily and receive values through yield. |
| Medium | [CTK-JS-ASYNC-ITER-001](https://github.com/go-go-golems/compiler-toolkit/blob/main/ttmp/2026/12/12/CTK-JS-ASYNC-ITER-001--async-iterators-and-for-await/design-doc/01-consume-and-produce-asynchronous-iterators.md) | Consume asynchronous streams with for await and close them on early exit. |
| Medium | [CTK-JS-TEMPLATES-001](https://github.com/go-go-golems/compiler-toolkit/blob/main/ttmp/2026/12/12/CTK-JS-TEMPLATES-001--tagged-template-literals/design-doc/01-preserve-template-identity-and-tag-receivers.md) | Use tagged templates for formatting and component libraries. |

Async functions and modules solve independent problems and can proceed together. Generators reuse suspension. A host-provided async iterable can be consumed before author-defined async generators exist. Tagged templates are independent. Keep each feature testable in a small host program, then verify it through the offline browser entry.

## Later

- Native compilation of UI code needs evidence of a runtime bottleneck. Audio already has its own Wasm path.
- General npm acquisition and network imports need a package trust and distribution policy.
- BigInt, additional syntax and broader compatibility should follow concrete application requirements.
