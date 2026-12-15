---
Title: Building and loading reusable PatchOS executables
Ticket: PATCHOS-036
Status: active
Topics:
    - patchos
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/ctk-js-wasm/abi.ts
      Note: Existing image contract and site numbering
    - Path: repo://workbench/workstation/build.mjs
      Note: Build inputs for the workstation
    - Path: repo://workbench/workstation/files.ts
      Note: IndexedDB transaction patterns
    - Path: repo://workbench/workstation/main.tsx
      Note: Registration and startup
    - Path: repo://workbench/workstation/runtime.ts
      Note: Authoring and package verification
    - Path: repo://workbench/workstation/wasm.ts
      Note: Shared preparation and replay
ExternalSources: []
Summary: Produce reusable WebAssembly images for bundled and installed programs, bind them to verified bytecode and load them in independent application instances.
LastUpdated: 2026-12-13T21:40:27.760425607-05:00
WhatFor: ""
WhenToUse: ""
---

# Building and loading reusable PatchOS executables

## 1. Follow one launch from source to state

Imagine that you open Counter twice, increment the first counter and reload the desktop. The two counters must have independent React state. What should survive the reload is the expensive work of turning a known program into WebAssembly. Today only the source and portable program survive for installed applications. The in-memory compilation result disappears with the page.

This ticket makes a compiled executable a resource that PatchOS can build, identify, inspect, store and load. It combines three changes because they have the same correctness requirement. An image produced on the build machine, an image retrieved from IndexedDB and an image built in a browser worker must all mean the same thing to one loader. Each launch must still establish the caller's permissions, construct its own imports and create a new instance.

This is an implementation guide for the next revision. The source baseline is PatchOS `178cff0` and compiler-toolkit `1a6f87b`. Paths below start at the repository root. Current names refer to that checkout. Types and algorithms marked proposed describe work to do.

### Supported inputs and ownership

- Use bundled PatchSDK examples and validated `patchos.app/1` packages containing one or more `ctk-js/1` scripts or linked module programs. Include service-only packages, apps with multiple windows and packages mixing JS with other dialects.
- Support installed user applications restored at boot, new installations, reviewed previews, editor builds and the scheduler's checked selector. The last three are transient unless a package is installed. They use the same executable definition and loader but do not automatically persist code.
- Keep every other program in a mixed package on its current executor. A declarative view still uses `startProcess`. A Pulse score or DSP graph still follows the audio service.
- Target the existing standalone browser document and the static and live Slop distributions. Persistence is local to the browser's storage origin. A page with unavailable durable storage must still be able to prepare a program in memory.

The outer builder describes a package. It can contain source strings for inner React programs. Generating a built-in package at release time involves evaluating only the repository's trusted builders. It never executes an imported user's builder on the build machine. Browser authoring keeps the isolated worker and the current review flow.

## 2. Learn the three representations

A **package** describes an application. Its manifest declares windows, service exports and required rights. Its programs contain portable representations. The package can be edited, transferred, reviewed and restored. In `workbench/bytecode.ts` the type named `Executable` already means a portable bytecode wire. It includes the root address, function table, positions, JSX and optional module linkage. Use that existing type. Changing its meaning would make it hard to tell what a capture of `ui.mount` contains.

An **executable image** is the backend output for one such wire. The existing `Image` in `workbench/ctk-js-wasm/abi.ts` contains Wasm bytes, integer candidates, refusal reasons and counts. A single module can contain many functions. Counter's five application functions produce five general exports and a checked updater export. The module includes runtime exports as well. A count of exports therefore cannot stand in for a count of program functions.

A **session** is a live execution of an image. It includes CTK's translated operations, lexical context, React hooks, imported functions, activations, grants and timers. A module can be shared. An instance captures concrete host functions, so each session must instantiate independently. Every time you are about to put something into the persistent cache, ask whether it can refer to a window or a caller. If it can, it belongs to the session.

```text
Trusted release builders                 Browser install or edit
           |                                       |
     package + wire                       checked package + wire
           |                                       |
   CTK build-time emitter                   CTK worker on miss
           |                                       |
     embedded image      <--- same format --->  stored image
                    \                         /
                     resolve checked program
                              |
                     WebAssembly.compile
                              |
                     reusable native module
                        /             \
               new instance A     new instance B
               runtime A          runtime B
               count = 1          count = 0
```

A crucial dependency remains after removing the compiler from a warm launch. `linkHosted` builds an operation table by enumerating the translated ign functions. An imported operation receives a constant site number identifying attributes in that table. Browser validation of a Wasm function signature says nothing about whether site 153 refers to the intended operation. The loader must bind bytes to the exact wire and matching compiler and host conventions. It must still translate the wire for its private runtime. Serializing an entire mutable CTK graph would introduce a second graph reader and is unnecessary for the first reduction in launch cost.

## 3. Establish the measured baseline

Read these current call sites in order.

1. `workbench/workstation/main.tsx` runs `mount` and `loadPackages`. It invokes `author` for the shipped examples, checks stored packages and starts Picture Summary. This background program can incur backend work before the user opens a window.
2. `runtime.ts` runs the isolated builder, checks included project files and uses `compileWindows` for JSX compilation. `checkPackage` recompiles imported source and compares its wire. `verify` checks the manifest, service imports and package budget. The release build currently embeds worker code and sources through `build.mjs` and `workbench/document.mjs`.
3. `desktop.ts` resolves a registered generation or preview. A service is prepared before allocation. For a window, `ui.mount` compares the incoming program against its binding, then prepares the bound wire. A captured mount therefore remains intelligible without decoding native bytes.
4. `wasm.ts` has a WeakMap of preparation promises indexed by wire object. A first request spawns the hosted worker. Inside `ctk-js-wasm/worker.ts`, translation, lowering, optimization and encoding produce an image. The host compiles the bytes and shares the module for that wire object. Two JSON-equivalent wires in different page loads have different identities.
5. `ReactSession.tsx` and `background.ts` create an owner-specific runtime. The scheduler sends checked wire and image bytes to an isolated policy worker. Its simulation still performs local instantiation.

The earlier PATCHOS-034 fixture `scripts/07-cost.cjs` measured a fresh System Inspector compiler run. Translation took 1,034.9 ms, lowering 438.5 ms, optimization 572.9 ms, emission 988.7 ms and browser compilation 6.6 ms. These are one machine's observations. They exclude startup, host-side translation and first render. They suggest a useful target for ahead-of-time compilation, abbreviated AOT. Saving encoded bytes removes the first four phases of the **backend worker** from a hit. Saving only the browser's last native compilation result addresses a much smaller measured component and complicates portability.

### A small persistence experiment

The ticket's `scripts/01-probe.cjs` opens an isolated Chrome profile, uses a blank document at the standalone file URL, writes the actual Counter byte array to a temporary IndexedDB database, closes the connection, reloads and reads the record. It computes SHA-256 and compiles the recovered bytes. It also calls the workbench's existing `packBlob`. Run it from `workbench` with an installed Playwright module path as its argument. The output is `sources/01-probe.json`.

| Observation in Chrome 138.0.7204.168 | Result |
|---|---|
| Original and recovered length | 2,447 bytes |
| Original and recovered exports | 9 |
| SHA-256 comparison | Identical |
| `packBlob` output for the binary alone | 1,784 base64 characters |

The CTK unpack and packBlob round trip also recovered the original bytes exactly. The experiment establishes a viable storage and packaging primitive. It did not measure a complete AOT release, Slop storage partitioning, startup savings or successful linking without a wire. The experiment intentionally omits those claims.

## 4. Define one image contract

Introduce a small module beside `abi.ts` for the persistent metadata and decoding checks. Reuse `Image` in memory. The logical record is independent of whether the bytes come from a named HTML resource or the structured clone of a typed array.

```ts
// Proposed. Executable is the existing bytecode type.
type ImageHeader = {
  format: "patchos.executable/1"
  key: string
  compilerId: string
  wireHash: string
  abi: string
  bytesHash: string
  byteLength: number
  metadata: Omit<Image, "bytes">
}
type Artifact = { header: ImageHeader, bytes: Uint8Array }
type BoundProgram = {
  app: string
  program: string
  wire: Executable
  origin: "shipped" | "installed" | "transient"
}
```

The trusted registry constructs the binding from its own package references. An application cannot select `origin` by putting a string into a request. The header is data. A native module, WebAssembly instance, promise, capability and runtime closure are never fields of this record.

### Content identity

Compute a wire digest over a deterministic JSON projection of the checked wire. Reuse the wire's ordered arrays for instructions, functions, bindings and positions. Sort object keys recursively in this projection, encode UTF-8 once and keep array order intact. Use the same code for the build and browser. Round-trip the existing JSON package convention before hashing so absent optional fields have identical treatment. Include the bootstrapped source and file information already present in the checked wire. Changing a source location may cause a conservative miss. A stale position would be worse for the inspector than that miss.

Generate `compilerId` at build time from the actual bundled JSX and hosted-compiler worker texts and an explicit host ABI revision. Add a hook in `documentPage` to obtain those already-built texts before constructing the resource map. Include effective code generation options, such as debug instrumentation and the lowering policy, in the identity tuple. Compiler flags must be resolved by the same configuration used to emit the image. Use a JSON array of typed fields with stable order, then hash its UTF-8 bytes. No delimiter parsing is needed.

```text
wireHash   = digest(stableJSON(checkedWire))
compilerId = digest([jsxWorkerDigest, hostedWorkerDigest, hostAbi])
key        = digest([format, compilerId, wireHash, effectiveOptions])
bytesHash  = digest(rawWasm)
```

A package ID alone cannot distinguish two builds of Counter. A Git revision alone cannot detect local compiler edits. A hash of the entire desktop would discard valid artifacts after a stylesheet edit. Worker content plus explicit ABI convention is a small, conservative identity. Changes to the import layout, hidden arguments or site numbering must revise the ABI even if an exported function keeps its old name. PATCHOS-037 is the first consumer of this rule.

The bytes digest detects an incomplete or mixed record. It is not proof of authorship. Only the release process and the local trusted compiler produce executable records. Package import, workspace restore, agent input and service request payloads are not sources of executable bytes. This design assumes the existing trusted desktop realm and its private origin storage. A party able to rewrite arbitrary application storage and the executable host is outside this integrity boundary. Do not claim that an unkeyed digest protects the page against such a party.

## 5. Produce the bundled resources

Add a build entry under `workbench/workstation`. Use the browser-conditioned esbuild approach already exercised in `check.mjs` and PATCHOS-033's corpus fixture. Execute repository examples with `PatchSDK`, their actual named files and the same component source extraction, debug flag and JSX frontend as the browser. Extract the common pure package finalization steps from `author` so that named files, source and project markers are preserved. Keep browser isolation specific to interactive authoring.

The build helper is allowed to evaluate the outer builders shipped with the repository. It must never mount the React component, issue a broker call or accept workspace text. Run the same structural checks that are independent of live service registration. Full `verify` still runs during registration after desktop endpoints and public methods exist. The existing check harness shows how to register contracts for a package-level build check.

```text
for each built-in example in launcher order
    package = finalize trusted builder using shared frontend
    for each program with dialect ctk-js/1
        translated = translate(decode(program.wire))
        require no skipped functions
        image = compileHosted(translated.module)
        compute identity and header
        emit one binary resource per distinct key
        remember program name -> header for this package
    append the portable package and its bindings to the shipped catalog
embed catalog and raw resources through documentPage
```

Use `packBlob` on the raw bytes exactly once. `documentPage` already packs resources. Let it accept byte arrays as well as strings for those entries. `source(name)` currently decodes text. Use `unpack(blobText(name))` from CTK's workbench to retrieve binary content. Do not convert an array to thousands of decimal strings in application JSON. Load the catalog at boot and defer binary decompression until first use. Embedding a separate file per application would break offline opening. Putting the native images inside the editable package would also consume its existing 2 MiB budget and make it too easy to import executable bytes.

Replace the shipped `author` batch in `loadPackages` with catalog iteration. Retain launcher order, the `shipped` and `desktopTools` sets, the bundled App Studio fallback and registration of installed overrides. The catalog must bind these identities through trusted release metadata. A user-installed app reusing the same title must not inherit desktop privileges. Compare the installed list and validate the app startup sequence against today's build.

## 6. Load and persist a program

Use `workstation/wasm.ts` as the single entry point. Both UI and background services already call it. Add an internal preparation API for checked bindings and keep the compiler behind it. A public remote compiler accepting arbitrary Wasm would add an unrelated authority surface. Services that need an executable resolve their own checked artifact, for example the scheduler's build receipt.

Store installed images in a dedicated derived-data database on the same origin. Use the transaction patterns from `files.ts`. The simpler alternative of a new store in the existing workspace database would couple cache schema upgrades to opening a user's documents. A separate, disposable database lets blocked or unavailable cache storage fall back to the existing volatile path. It also keeps the cache out of `archive.ts`, workspace journal entries and the user file quota calculation.

Use one current record per installed app and program slot. This bounds historical growth by surviving slots. An IndexedDB compound key can be implemented as the stable JSON encoding of the pair. Each record carries the full content key. Compare it on every read. A stale writer in another tab might cost a recompilation but cannot choose the program. Remove records for removed slots on package replacement or restore, and offer an explicit clear of derived data. The persisted package remains authoritative even if storage pressure prevents a cache write.

```text
prepare(binding, context)
    look up or start one promise for this checked wire and configuration
    inside the shared task
        compute expected identity
        if shipped, retrieve named bytes from the catalog
        if installed, try a matching slot record
        if no usable record, compile the checked wire in the hosted worker
        validate header and payload, then compile the native module
        for installed misses still current, save a completed record
        return image, code, key, source of image and phase measurements
    await through the existing bounded preparation mechanism
    check this caller's signal and binding again
    link a new instance only for a still-live owner
```

A single shared pending job prevents duplicate simultaneous launches. Keep the current WeakMap for binding lifetime. The key calculation is content based for persistent lookup. If the same wire can be prepared with different active options, make options part of the in-memory lookup as well. A rejected job is released. A cancelled waiter must not tear down the work another launch is using.

At the read boundary check expected format, compiler identity, wire and configuration key, exact payload length and digest. Validate the native module with the browser compiler. Compare expected callable import names and exported general bodies with the verified host layout. Retain the existing library and capability checks at linking. Refuse image metadata from the application. For an unusable derived record the loader discards the candidate and generates from the checked wire. On a bad bundled release surface a build diagnostic and allow the same checked compilation path to recover. Never silently reinterpret the code.

For this milestone, keep `checkPackage` on restored user packages. Its source-to-wire comparison is part of the existing trust boundary. Such reloads can still pay frontend validation costs. They should avoid backend emission on a matching warm hit. Stored source edits, imported archives and debug changes must remain subject to verification. Preserve `ui.mount`'s comparison and request capture, adding only compact image information to inspection. `compilerTrace` may still recompile on explicit demand and must compare the traced bytes with the chosen image.

### Proposed API and inspection fields

| Call or record | Purpose |
|---|---|
| `buildArtifact(wire, config)` | Use the single hosted emitter and create metadata for release and browser builds |
| `prepareWasm(binding, context)` | Resolve bytes and return the existing prepared module plus key and measurements |
| `linkHosted(runtime, image, code)` | Existing per-session linker. Never cache its result |
| `compilerTrace(wire, fn, context)` | Existing on-demand traced replay and byte comparison |
| `source`, `shared`, `key`, `bytes` | Identify embedded, persistent or generated output and whether a caller reused a preparation |
| `lookupMs`, `emitMs`, `nativeMs`, `linkMs` | Timed phases. Leave unavailable values absent. Linking is per session |

Keep origin of the bytes separate from reuse of the in-memory module. A second window can share code whose initial source was an embedded resource. Record the compilation once and the second instantiation separately. PATCHOS-038 consumes this distinction.

## 7. Implementation sequence and acceptance

- **Shared artifact contract.** Start in `ctk-js-wasm/abi.ts`, `compile.ts`, `worker.ts` and `workstation/wasm.ts`. Round-trip Counter and one module service. The bytecode and source remain inspectable. A changed compiler identity forces a miss even with identical source.
- **Bundled release.** Extend `workstation/build.mjs`, `document.mjs` and `main.tsx`. Confirm a fresh page registers the same examples, starts Picture Summary and opens Inspector without running the JSX and backend worker for bundled programs. Keep the worker available for edits.
- **Durable installed path.** Follow `runtime.ts`, `files.ts`, `desktop.ts`, `background.ts` and `programs.ts`. Install a modified Counter, reopen it twice, reload and observe an installed hit. Edit the updater again and verify the new result. Deny storage in a disposable profile and verify a checked in-memory launch.
- **Evidence.** Run the existing workstation build, typecheck and package check. Adapt the Chrome fixture from PATCHOS-034. Record release size, cold boot, launch, link and first visible update separately, plus counts of workers started. Validate a wrong-key cache record and a workspace restore. Demonstrate two independent counters sharing one module. Save the measurements beside the original persistence probe.

The acceptance criterion is observable removal of redundant work with correct execution and source correspondence. Do not impose a percentage speedup from the small persistence experiment. Include any growth in the standalone HTML when deciding whether the new release format is worth shipping.

## Later

- A portable signed binary distribution would need a publisher identity and a separate trust model for imported native code.
- Precomputed host operation tables could remove remaining translation work after measurements identify it as a significant cost.
- A cross-origin cache would require its own privacy and ownership rules. Keep the first implementation local to one origin.
