---
Title: Linking compiled JavaScript into the PatchOS application lifecycle
Ticket: PATCHOS-034
Status: active
Topics:
    - patchos
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/ctk-js-wasm/session.ts
      Note: Entry hooks and imports
    - Path: repo://workbench/workstation/ReactSession.tsx
      Note: Private host runtime
    - Path: repo://workbench/workstation/desktop.ts
      Note: Binding and launch
ExternalSources: []
Summary: Worker preparation, instance ownership, asynchronous execution, profiling and opaque policy workers.
LastUpdated: 2026-12-13T20:51:01.828657827-05:00
WhatFor: ""
WhenToUse: ""
---

# Linking compiled JavaScript into the PatchOS application lifecycle

## 1. Start at an observable effect

Launch Counter twice. Press Increment in the first window. The first count should change from zero to one while the second stays at zero. In System Inspector find the first owner. Find its mount message, the bytecode containing `setCount`, the entry for the click closure and the invocation of its updater. Close that window. The other one must still work. These operations exercise the distinction between compiled code and a running instance.

PATCHOS-033 produced a CTK backend that supports this experiment in a standalone React fixture. This ticket moves that backend into the workstation that people use. The installed package, message capture, permissions, application editor and debugger already have a contract. We retain the contract and change how executable bodies run.

### Scope

The input is a checked `ctk-js/1` program produced by this checkout's JSX and JS frontend. It can be a single script with `publish`, a linked package with an entry file and module records, a service program with declared methods, or a scheduler selection function compiled from the two supported policy frontends. The contract covers CTK's translated JavaScript subset and the globals explicitly supplied to each entry point. It includes nested functions, state setters, imported components, service promises and resumed activations. The browser must support WebAssembly reference types and the existing PatchOS worker, React and storage APIs.

The browser is responsible for React, DOM objects, the Promise queue and graphics. The OS owns services and grants. Package authoring, host tools, the action model interpreter and audio compilation have different inputs. They do not use this JavaScript function dispatcher. Keep them out of the migration. Host JavaScript with a live React object remains trusted code. Changing the representation of control flow cannot establish a sandbox.

## 2. Identify the program and the owner

Read `workbench/workstation/desktop.ts` before the compiler. `registry.launch` resolves an installed generation or a reviewed preview. The kernel creates an owner, assigns it the declared capabilities and asks the desktop to open the windows declared by the bundle. A window is registered before it becomes visible. This enables `ui.mount` to locate its model and verify the executable attached to the request. Capture records the request ID so a developer can retrieve the original material later.

`workbench/bytecode.ts` defines the wire representation. It stores a root address, instructions, source positions, constants and enough linkage information to rebuild module records. `decode` reconstructs a CTK Program. `decodeModules` reconstructs the ModulePackage that the host needs to link libraries. Neither representation needs to contain an external module supplied by an author.

```mermaid
sequenceDiagram
  participant R as registry.launch
  participant D as desktop.openWindow
  participant U as ui.mount
  participant W as compiler worker
  participant H as HostRuntime
  participant B as React
  R->>D: owner, window
  D->>U: id, program, bound executable
  U->>U: compare against registered program
  U->>W: decoded program on cache miss
  W-->>U: bytes, function decisions, counts
  U->>U: WebAssembly.compile and check cancellation
  U->>H: create private runtime and link instance
  H->>H: evaluate entry through compiled exports
  H-->>U: component and session
  U-->>D: mount result
  D->>B: display element
  B->>H: callback with live event
  H->>B: state update
```

A service launch has no window. Locate its program via `manifest.service.program` and prepare it before the synchronous service registration. Never publish an endpoint until its session can accept calls. Each call still enters through the broker with its caller, request, signal and causal budget. The service wrapper in `background.ts` counts pending operations and clones the answer.

## 3. Compile once for each bound program

`workbench/ctk-js-wasm/compile.ts` translates the control flow of each ign function to Mid. Its dynamic instructions become imports with a constant site number. Branches, block arguments, locals, returns and dispatch execute inside Wasm. Speculation can also produce a checked i32 function for a pure bounded arithmetic leaf. The ABI is defined in `abi.ts`. The compiler and the linker must enumerate the same original blocks and values in the same order. Passing a precompiled image from a user package would violate that invariant.

Use the existing `spawn`, `call` and `serve` functions. The script is bundled into the standalone HTML by `workbench/workstation/build.mjs`. Send a decoded program using structured clone. A probe in `scripts/01-boundary.cjs` recovered both `main` and `Counter` after passing the decoded program through a MessageChannel. Compiler functions, object identities, React libraries and per-session grants stay in their own realms. Return a plain image with a byte array and metadata.

```text
prepareWasm(wire)
    if prepared.has(wire) return prepared.get(wire)
    task = compileInWorker(decode(wire))
           .then(image => compileNativeModule(image))
    prepared.set(wire, task)
    on rejection release task from cache
    return task

ui.mount(id, program, executable)
    window = find active window
    bound = lookup declared view in that window's package
    verify executable against bound
    ready = await prepareWasm(bound.wire)
    verify signal and window are still live
    startProgram(bound, ready, window.api)
```

**Why a WeakMap?** A second launch of the same installed object can reuse its pending compilation and the resulting `WebAssembly.Module`. Replacing a package gives the new build a new identity. A string key based on app name would reuse the wrong code after an edit. A content hash would add serialization and cache eviction work. Eager compilation at startup would pay for every unlaunched app. A lazy worker adds a cold launch cost but leaves the desktop thread available and the cache lifetime tied to the package. Measure this cost in the running browser.

**Why keep bytecode in messages?** Switching the payload to a binary would also require shipping the site tables, deciding who is allowed to produce a module and updating archive, inspection and provenance code. Retaining a single trusted compiler at the receiving side keeps the current validation path. Never place native executable objects, compiled bytes or live reference values in a broker response that expects JSON.

## 4. Execute and resume

`startProgram` currently builds either `new HostRuntime(module, globals)` or a `ModuleSession` configured with `react` and `patchos/ui` libraries. Insert `linkHosted` after creating that private runtime and setting its fuel and before evaluating the first script or module initializer. The linker instantiates the reusable native module with imports capturing only that session. It installs `module.run` on this particular module. CTK's closure machinery and activation driver use the same operation on entry and resume. Calling a compiled top-level export and leaving nested calls on the original dispatcher would only compile the initial registration.

```text
Counter render
  React.useState(0) -> [n, setCount]
  capture setCount in lexical context
  return element with onClick closure

React dispatch
  JS closure -> module.run("onClick") -> Wasm js:onClick
  imported call(setCount, updater)
  React invokes updater -> module.run("f0", [closure, receiver, n])
  if n fits and checked export is available use i32:f0
  otherwise execute js:f0 with ordinary JavaScript values
```

On a service call the imported operation passes the original promise through an externref. CTK preserves the activation at suspension. `ReactSession.tsx` remembers the associated turn with the activation object. When the promise settles, the activation driver re-enters the same linked module. Preserve the existing `onAsync` callback and the distinction between active execution and waiting. A session can have many suspended operations and nested executions.

### Lifetime table

| Resource | Owner | End of lifetime |
|---|---|---|
| Wire and shared preparation promise | Bound application generation | Last reachable reference |
| Compiler worker | One cold compilation | Worker response, timeout or error |
| Instance and import functions | One window or service | Session close |
| Closure contexts and activations | HostRuntime | Last reference after close |
| Event subscriptions, timers | Session | Explicit cancellation or close |
| Broker grants | Application owner | Last window or service retirement |
| Scheduler simulation | Opaque worker | Completion, cancellation or timeout |

The simple close implementation removes the session and schedules the React update. An effect disposer can itself be compiled code. The order must therefore be React unmount, local teardown and final owner release. The browser probe recorded `entered`, `cleaned up`, `after flush` in that order using `flushSync`. Apply this to window removal and desktop restart. Do not try to cancel shared compilation when only one consumer closes. Check each caller's signal after the await. Inspect deferred continuations separately during verification.

## 5. Observe the code that actually runs

`profiling.ts` currently clones the ign module, inserts probes, substitutes it while recording and doubles the fuel allowance. That scheme would measure a different executor. Use the existing hooks of the hosted linker instead. Count a call at each entry including a resume. Record inclusive active time on return with a stack of parent samples. Increment a site count for every executed non-argument value. Keep the ordinary call hook which recognizes React state setter identities and records broker request numbers. The rendered trace can still illustrate where the sites are.

```text
enter(name)
    save previous sample
    current = sample[name]
    record entry and clock
    return function leave()
        add elapsed to current
        restore previous sample
step(localIndex)
    current.hits[localIndex] += 1
    current.site = localIndex
```

A checked integer body has no ign call for each arithmetic instruction. While recording detailed sites, use the general Wasm export for accurate correspondence. Report this choice in the UI. Leave calls, integer successes, arithmetic bailouts and operation counts available even when recording is off. `operations` measures executed metered sites. It is neither a Wasm instruction count nor a CPU estimate. The next ticket presents the actual compiler transformations.

## 6. Schedule with the same backend

`programs.ts` already turns JavaScript source and the compact scheduler language into a `select(queue, params)` function. Validate and compile the resulting program during the build. When simulating, forward its image and the checked wire to `policy.worker.ts` through the private port. Instantiate there. Keep the worker in the opaque frame and authorize only Wasm compilation for that frame if required. The builder and coding tools need no change to their policies. Preserve the timeout, existing task and interval checks, fuel and the final permutation validation. A simulation proposes a plan. Only the existing reviewed start operation enables a real timer.

Compiling a second time inside each simulation would require bundling the complete backend into the isolated worker. Reusing the generated bytes avoids the cost and permits the inspector to identify the same artifact. The host still owns scheduling and streams events to the grantee.

## 7. API and review map

| Location relative to workbench | Responsibility |
|---|---|
| `ctk-js-wasm/worker.ts` | Translate a clone and return an Image |
| `workstation/wasm.ts` | Prepare trusted wire and retain code for repeat launches |
| `ctk-js-wasm/session.ts` | Link imports, guard integer inputs, meter dynamic operations and close |
| `workstation/desktop.ts` | Validate launch identity and mount after compilation |
| `workstation/main.tsx` | Allocate owner, dispatch windows and order cleanup |
| `workstation/background.ts` | Register methods and retire service |
| `workstation/ReactSession.tsx` | Host bindings, runtime, events, cancellation and inspection |
| `workstation/profiling.ts` | Count execution and preserve service provenance |
| `workstation/programs.ts` and `policy.worker.ts` | Compile, simulate and validate scheduler scripts |
| `workstation/check.ts` | Exercise checked fixtures with identical compiled exports |

Run `pnpm workstation`, `pnpm typecheck` and `pnpm check:workstation` in `workbench`. Open the built HTML in Chrome, launch two Counters and inspect the two sessions. Check Inventory, a background service, Service Lab simulation and Coding Agent's project surface. Close and reopen the apps. Capture actual compiled module sizes, live execution and cleanup evidence. Save the scripts, screenshots and raw results under this ticket. Do not send prompts to a model to prove that a component rendered.

### Later

- PATCHOS-035 owns selected-function compiler history, binary inspection and performance comparison. Keep collection separate from ordinary launch cost.
- Porting the desktop host itself would require a new bootstrap and has no bearing on executing submitted programs.
- Expanding CTK syntax belongs in the shared frontend when a concrete app requires it.
