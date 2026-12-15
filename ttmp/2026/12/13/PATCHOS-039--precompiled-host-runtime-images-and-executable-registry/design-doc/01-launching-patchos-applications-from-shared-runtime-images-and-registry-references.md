---
Title: Launching PatchOS applications from shared runtime images and registry references
Ticket: PATCHOS-039
Status: active
Topics:
    - patchos
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://compiler-toolkit/apps/js/src/module-session.ts
      Note: Module plans and live imports
    - Path: repo://ttmp/2026/12/13/PATCHOS-039--precompiled-host-runtime-images-and-executable-registry/sources/before.json
      Note: Chrome baseline
    - Path: repo://workbench/ctk-js-wasm/session.ts
      Note: Wasm imports and closure dispatch
    - Path: repo://workbench/workstation/desktop.ts
      Note: Scoped mount contract
    - Path: repo://workbench/workstation/wasm.ts
      Note: Image preparation and registry
ExternalSources: []
Summary: Emit reusable host data beside Wasm and use a scoped executable key for launches while retaining private sessions and on-demand inspection.
LastUpdated: 2026-12-13T23:43:23.771130325-05:00
WhatFor: ""
WhenToUse: ""
---

# Launching PatchOS applications from shared runtime images and registry references

## What an application launch does

Open Counter and click Increment. A JavaScript builder has already described the window and named its view. JSX has become calls to React. CTK has compiled the component, event handler and updater into distinct functions. The browser has a binary module containing code for those functions. That module cannot supply a React setter, look up a lexical binding or decide which process owns the window. The workstation supplies those operations and values when the program starts.

Our goal is to make launch proportional to the work of creating a new instance and evaluating the application. We can share generated code, operation attributes and the description of imports. We must allocate a fresh set of variables, closures, module cells, counters, pending calls and service rights. A second Counter should start at zero even when the first one is at seven.

**Supported input.** Use the existing checked `patchos.app/1` packages containing `ctk-js/1` scripts and module graphs produced by the pinned compiler. Include built-ins, installed applications, reviewed previews, background services and isolated scheduler simulations. Retain the existing declarative renderer for `view/1`. The workstation and the browser's host implementation are trusted. An app, an incoming request and a file supplied for installation cannot introduce executable image bytes into the trusted image store. This project does not change the trust model of hosted JavaScript.

## Establish a measurement first

The original distribution at `96bd2db` was 3,551,968 bytes. The included `scripts/01-launch.cjs` starts a new local Chrome context, opens applications through their actual launcher buttons and observes the first application-specific DOM node. It closes each window before starting the next one. Five applications give five rotations, so every application goes first once. In the installed pass the permission button starts the clock. Package verification during desktop boot and display refresh after DOM mutation are outside this interval.

| Application | Functions | Embedded ms | Repeat ms | Installed miss ms | Stored ms |
|---|---:|---:|---:|---:|---:|
| Counter | 5 | 10.3 | 8.1 | 209.4 | 15.7 |
| Files | 41 | 89.7 | 59.9 | 635.7 | 111.2 |
| Coding Agent | 85 | 300.3 | 268.9 | 1392.6 | 414.0 |
| System Inspector | 170 | 489.3 | 409.3 | 2415.6 | 703.6 |
| Service Lab | 52 | 151.4 | 126.9 | 1128.0 | 203.0 |

These are medians from `sources/before.json` in this ticket. Worker counts were zero for the embedded and repeat paths. A new Wasm code generator is unlikely to help that particular wait. Read `workbench/workstation/ReactSession.tsx` at the starting commit. Each repeat decodes the bytecode and translates a fresh compiler module. Read `desktop.ts` alongside it. The desktop sends the entire checked executable and the receiver serializes two copies to compare them. The aggregate measurements do not isolate the cost of either operation.

## Vocabulary and execution path

- **Wire** is a serializable program. `workbench/bytecode.ts` encodes instructions with numeric opcodes, ordered operands, constants and source positions. Module packages also carry entry, files and ordered import/export maps.
- **ign** is CTK's control-flow IR for dynamic JS. Blocks contain values and control operations. Static attributes include property names, closure targets and literal descriptors. Arguments are values produced by other operations.
- **Hosted Wasm** encodes the control flow and dispatches dynamic operations through imports. An `externref` can hold a real JavaScript object. CTK also specializes eligible pure, bounded integer leaves. The old fuel cost and the parameter count matter to that fast path.
- **Image** is the reusable compiler output. A browser compiles its byte buffer into a `WebAssembly.Module`. Each session then creates a `WebAssembly.Instance` with its own imports.
- **Registry** binds a verified wire and its compiler identity to a prepared image. A key identifies code. A broker grant identifies the authority to request an operation.

```text
  JSX and module files
         |
  compileComponent -> verified wire -------------------> source and bytecode
         |                                                   |
  translateBuild -> ign -> lowerHosted -> mid -> Wasm        | on inspection
                      |                         |             v
                      +-- site descriptors      |        translateBuild
                      +-- function headers      |             |
                                  +-------------+       annotated graph
                                  |
           embedded blob / installed record / worker
                                  |
                        prepared image by key
                          /               \
                runtime and instance   runtime and instance
                    window A                window B
```

Follow an updater such as `n => n + 1`. Its caller obtains the setter from a context slot. At compile time `layout` assigns the read a site number and the operation has static slot and depth attributes. At execution time the Wasm body passes that number and the actual context to a host import. The host reads the attributes from the image and the value from this runtime's context. A slot number is reusable. A value in the slot belongs to a particular render. The updater can be invoked later by React, so its closure must retain the same runtime until disposal.

## Decision 1. Compile the runtime description with the code

Caching an ign graph would be a smaller code change. It retains blocks, SSA use edges, source locations and builder objects in every running desktop. More seriously, the existing link step assigns `module.run`. Sharing that object redirects old callbacks into a new instance. Serializing the complete graph would also require reconstructing compiler objects and reattaching executable callbacks. Store the data needed by the imports instead.

The site census in `scripts/02-sites.cjs` walks the shipped programs using the existing JS frontend. Of 44,295 non-argument sites, 15,957 have empty attributes. The probe found no bigint, function, symbol, undefined or noncanonical number in those attributes. Reuse an empty descriptor or a compact absent field for empty attributes. Preserve the logical index even if a site has no attributes. A census of examples is evidence about size, not proof that a serializer accepts all future operations.

### Image contract

| Data | Producer | Reader and invariant |
|---|---|---|
| Strict mode and function identifiers | CTK translator | HostRuntime creates closures with stable names and receivers |
| Declared arity, argv flag, resume kind | CTK `declaredParams` and function metadata | Hidden closure, receiver, arguments and resume frame stay distinct from user parameters |
| Original function cost | CTK function size | Checked integer entry requires enough fuel |
| Ordered site, operation name, static attributes, local index | Same `layout` that assigned Wasm constants | Dispatch uses global index, profiler uses local index |
| Imported operation signatures | `lowerHosted` | Resolve through CTK's ign operation table once per signature |
| Byte buffer, counts and digests | `artifact.ts` | Bind a compiler revision, wire, debug mode and ABI to the record |
| Module link plan | Verified package file records and root function IDs | Per-session linker creates fresh namespaces, slots, generators and live bindings |

```text
emit(module):
    sites, siteIds, signatures = layout(module)
    host = describe(module.functions, sites, signatures)
    lower function bodies using siteIds
    verify and optimize mid
    return {bytes: encode(module), host, counters, integerEntries}

link(prepared, globals):
    allocate runtime with fresh dispatch and immutable function declarations
    instantiate prepared.code with runtime-bound host and ign imports
    connect runtime dispatch to this instance's exports
    if a module plan exists:
        instantiate cells and start each root in the linked runtime
    evaluate entry, then publish component or service exports
```

The ABI must change when the old header cannot describe this new image. Hash the host data as well as the bytes. The existing stable wire hash normalizes object key order while retaining array order. A digest detects a mismatched record, it does not authenticate a package. The registry accepts images generated by the trusted catalog builder or local compiler only. A bad stored image is a cache miss. Use the existing compiler worker for regeneration.

For a built-in, keep the extra data alongside its compressed Wasm resource so reading the launcher does not parse tens of thousands of operation records. Retaining everything in the catalog would be simpler and penalize users who open only one app. For an installed package use the existing IndexedDB slot and epoch logic. Complete a write only while the checked wire still owns its slot and the cache generation matches.

## Decision 2. Split CTK verification from module instantiation

`compiler-toolkit/apps/js/src/module-session.ts` currently checks file identity, constants and slot counts, calls `translate` and creates a HostRuntime. It then calls `body.next()` on a generator for each file. This first resume exposes getters for the file's bindings. The linker can resolve imports, including cycles, before the remaining statements execute. A live import reads a cell each time. Copying exported values once at launch breaks later updates.

Keep that linker in CTK. Extract a preparation function that verifies the package and records the root for each file. Accept a prepared plan and a runtime whose dispatch is already linked. The ordinary CTK execution mode can use the same linker with the translator's module. A separate PatchOS linker would duplicate cyclic import resolution, namespace identity, star re-exports, dynamic import and generator state. Services with live mutable exports and React components with module state both need the same machinery.

```text
      shared                         per launch
      file and root map -----+-----> new module generators
      declarations ----------|-----> new HostRuntime
      compiled code ---------+-----> new WebAssembly.Instance
                                            |
                                   first resume yields cells
                                            |
                                    link import readers
                                            |
                                  run entry and dependencies
```

The function headers must be sufficient for `HostRuntime.newClosure` and the activation driver in `runtime.ts`. Keep the existing runtime semantics for strict calls, constructors, generators, async resumes and teardown. Avoid a second JS interpreter. Resolve evaluator functions from the trusted `Ign` definition in `ir.ts`. Functions and arbitrary JavaScript source do not belong in the host data.

## Decision 3. Dispatch by reference

At registration associate each checked wire with its identity and source of images. A weak binding keeps a live window tied to the original package even when the installed slot changes. Reuse a single preparation promise across concurrent opens. A rejected preparation must become retryable. A client that closes while the compiler works may abandon its own continuation without destroying another client's result.

```text
Registry.launch     Desktop.openWindow      UI.mount              Image registry
      | allocate owner     |                   |                         |
      |------------------->| create window     |                         |
      |                    | id, program, key  |                         |
      |                    |------------------>| verify grant + view     |
      |                    |                   | resolve(bound, key)     |
      |                    |                   |------------------------>|
      |                    |                   |<----- prepared code ----|
      |                    |                   | recheck window, link    |
      |                    |<--- mounted ------|                         |
      |<--- window ids ----|                   |                         |
```

The program name alone is ambiguous. Two packages can both declare `@main/react`. A desktop-wide lookup by digest alone would allow the caller to substitute another application's code. Resolve from the window's checked package first and require the matching key. Compare the window again after awaiting a compiler. Installed slot names are for eviction, never for selecting what a live process runs. Reviewed previews get ephemeral bindings. An uninstalled preview must not replace a persisted slot.

An example message for Counter has the following shape. The value in angle brackets stands for the full content key.

```yaml
id: 6
program: "@main/react"
executableKey: "<key for this checked Counter wire>"
```

A service launch already has its authoritative package in `registry.launch`. Use the same preparation function directly. A second broker message would add a round trip without adding authority. The isolated policy worker still needs executable image data because it runs in another realm. It should consume the image directly. Do not make a global key service that bypasses the original capability checks.

## Decision 4. Keep the inspector useful

Record the compact message as delivered. The inspector's View IR action should present the resolved program independently of Input. Retain bounded provenance for captured launches, preserve private preview redaction and avoid resolving an old key to the latest installation. Preserve function IDs and operation ordering so a profile still highlights the exact branch chosen. Build a full compiler graph only for an inspection that needs one. A separate always-running compiler for inspection would recreate the launch overhead.

- `workstation/ReactSession.tsx` owns the session lifecycle. The first request for the original IR can memoize `translateBuild(wire)`. Normal callbacks and service method calls use the image.
- `workstation/profiling.ts` counts local sites and tracks React setters. It must not change which JS object a closure observes. `trace-service.ts` and `trace.ts` project hits onto original instructions.
- `workstation/capture.ts` bounds request history. `apps/Inspect.jsx` distinguishes a resolved view from the message.
- `apps/Performance.jsx` should name runtime setup and linking explicitly. An absent compiler phase is different from an elapsed time of zero.

## Implementation and review procedure

All workbench paths below are relative to `workbench/`. The toolkit is pinned under `compiler-toolkit/` at repository root.

1. Change the CTK JS host and module linker. Exercise a live import in two sessions using one plan. Check the first generator resume reaches the selected runtime. This is the cheapest test of binding identity.
2. Implement the host data in `ctk-js-wasm/abi.ts` and `compile.ts`. Link with `session.ts`. Exercise literal, branch, exception, integer and resumed execution after a data round trip. Verify the original fuel and observer behavior.
3. Extend `ctk-js-wasm/artifact.ts`, `workstation/catalog.ts` and `workstation/wasm.ts`. Verify a stale ABI and a changed host payload cannot be reused. Use `image-store.ts` for persistent records. Leave the verified package as the sole source of truth.
4. Replace the large request in `desktop.ts`. Check the binding for a new version with the same application ID. Inspect a captured mount, then close and reopen the window. Check that closing it cannot reactivate a pending callback.
5. Run `pnpm typecheck`, `pnpm check:workstation` and `pnpm workstation` from `workbench`. Run `node ../<ticket>/scripts/01-launch.cjs <playwright-module> after`. Compare `sources/before.json` to `sources/after.json` by application and cache path. Report distribution size as well as elapsed time. A worker miss still includes actual code generation.

The acceptance criterion is structural. Reopening a checked program must never call the translator just to start the app. Mount arguments must have no bytecode, source or image bytes. The measured comparison answers whether these changes help the large programs. It is not a fixed timing threshold.

## Later

- Reducing dynamic host calls changes generated code and needs operation-level profiles.
- Typed arithmetic and fixed layouts belong to PATCHOS-040 and require explicit source semantics.
- Cross-realm distribution would require a transport and authority model beyond this in-process registry.
