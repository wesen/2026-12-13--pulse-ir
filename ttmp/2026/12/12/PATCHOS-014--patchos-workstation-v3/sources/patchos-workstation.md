---
title: "PatchOS: The Programmable Workstation"
subtitle: "Architecture, application SDK, service IRs and implementation guide"
lang: en-US
---

<!-- md-navigation-start -->
# PatchOS: The Programmable Workstation

**Architecture, application SDK, service IRs and implementation guide**  
**Edition:** 0.2 / implementer handoff, December 2026  
**Target:** a self-contained browser workstation, not a synthesizer with a desktop skin.

## Contents

- [Preface: build an operating environment, not a demo](#preface-build-an-operating-environment-not-a-demo)
- [1. The workstation we want to ship](#1-the-workstation-we-want-to-ship)
- [2. Architecture: ownership and service boundaries](#2-architecture-ownership-and-service-boundaries)
- [3. Contracts, capabilities and IPC](#3-contracts-capabilities-and-ipc)
- [4. The application package and SDK](#4-the-application-package-and-sdk)
- [5. The generic UI service](#5-the-generic-ui-service)
- [6. Action/1: state, event handling and asynchronous service calls](#6-action1-state-event-handling-and-asynchronous-service-calls)
- [7. Desktop, windows, application registry and filesystem](#7-desktop-windows-application-registry-and-filesystem)
- [8. Filesystem Query IR and document editing](#8-filesystem-query-ir-and-document-editing)
- [9. Graphics: pixels, surfaces, brushes and frames](#9-graphics-pixels-surfaces-brushes-and-frames)
- [10. Synth, Score IR and Pulse audio](#10-synth-score-ir-and-pulse-audio)
- [11. Telemetry, workflow and hypertext services](#11-telemetry-workflow-and-hypertext-services)
- [12. Building complete applications in JavaScript](#12-building-complete-applications-in-javascript)
- [13. Implementing the fluent builders and custom compiler pipeline](#13-implementing-the-fluent-builders-and-custom-compiler-pipeline)
- [14. The workstation runtime: data flow, lifecycle and failure](#14-the-workstation-runtime-data-flow-lifecycle-and-failure)
- [15. Repository, browser packaging and development workflow](#15-repository-browser-packaging-and-development-workflow)
- [16. Verification, tests and implementation milestones](#16-verification-tests-and-implementation-milestones)
- [17. Appendix: compact public API reference and reading map](#17-appendix-compact-public-api-reference-and-reading-map)
<!-- md-navigation-end -->

# Preface: build an operating environment, not a demo

The first PatchOS design established the idea of programmable services: a UI event program could send a score to a synth service, which could generate Pulse IR and install it into the audio service. This handbook extends that experiment into an operating environment in which people can create, open, edit, save, organize and exchange real documents, images, music and programs. The same general-purpose UI and application SDK must be sufficient for every application, including the musical example.

A sequencer grid is an application. It is not a UI primitive. A file browser is an application. It is not a special branch in the window renderer. A paint program is an application that owns a graphics surface and supplies brush computation. A Markdown editor is an application that composes a text editor, a document handle, a preview and file operations. The implementation succeeds when a developer can write another application without changing the kernel, the UI service, the renderer, or any unrelated service.

> **The design rule:** build general mechanisms at the service boundary; put product behavior in application packages. Service-specific IRs encode general computational structures in their domain, not serialized application names or preselected demonstrations.

There are two legitimate routes to application development. A JavaScript author can use fluent builders to produce a complete, installable, inert bundle of service programs, views, typed actions and resource requirements. A trusted first-party developer may also write ordinary asynchronous TypeScript against the same public SDK for orchestration that is not worth expressing in an IR yet. Neither route bypasses the service APIs. Imported applications are inert data by default. The runtime does not execute downloaded JavaScript merely because it appears in a package.

## What this book is and is not

The original Pulse workbench was inspected at `wesen/2026-12-13--pulse-ir` commit `5db3037b452d1b8031bdf4545efe456ba85b228a`, with CTK pinned to `3d992083636851c43c436425178d47c0ee950d98`. Its fluent builder, separate compiler and author workers, Wasm provenance, live controls, offline measurements and single-HTML packaging are practical precedents. The prior PatchOS 0.1 design and the earlier Pulse textbook are companion readings. The feedback that the implemented Synth Studio had a specialized, limited UI is a requirement supplied for this revision, not an independently inspected source-code finding. No newer Synth Studio checkout was supplied or tested.

This is a **proposed, implementation-level specification**, not a claim that the APIs exist today. Browser APIs named as implementation substrates (IndexedDB, Web Workers, MessageChannel, AudioWorklet, Canvas, CodeMirror, etc.) are real; the `@patchos/*` APIs and all new service dialects below are the contracts to build. Code listings are executable-style TypeScript or JavaScript sketches, with intentional omissions called out. In particular, the complete example bundles are acceptance fixtures to turn into tests once the builder library exists; they have not been run here. The existing Pulse/1 package is the exception: reuse its actual verifier and CTK adapter rather than reimplementing its semantics from these sketches.

The book proceeds from product requirements to the runtime and type system, then through the application SDK and each dialect, followed by six application case studies and a build sequence. Each major chapter closes with an implementer checkpoint. Treat the API tables and invariant statements as normative for v0.2; names may change uniformly in the implementation, but behavior and acceptance tests should remain intact. Neither browser workers nor a TypeScript verifier offer seL4's hardware or formally verified isolation guarantees.

# 1. The workstation we want to ship

## 1.1 One environment, many real programs

On startup, a desktop appears with a launcher, taskbar, windows, and a status area for storage and audio. A user can import a local Markdown file, edit it, insert an image created in Paint, follow a relative link in the hypertext browser, and save all the resulting files. They can open the synth, create a sequence with a procedural score, change a filter, and inspect the generated Wasm. They can export a workspace and reopen it without relying on the original browser profile.

```
+-------------------------------------------------------------------+
| PatchOS   Applications    File    Window    Help      Storage: OK |
+-------------------------------------------------------------------+
| +-- Files ------------+  +-- README.md -------------------------+ |
| | Home                 |  | File  Edit  View          Saved      | |
| | Documents/           |  | +------------+  +-----------------+ | |
| | Pictures/            |  | | # Notes    |  | Notes           | | |
| | Music/               |  | | ![sketch]  |  | [image]         | | |
| | Projects/            |  | +------------+  +-----------------+ | |
| +----------------------+  +-------------------------------------+ |
| +-- Paint ------------+  +-- IR Studio / System Inspector ------+ |
| | Tools | Layers       |  | App -> UI -> FS       IPC  Proof    | |
| |       canvas         |  | Program / IR / Mid / Wasm           | |
| +----------------------+  +-------------------------------------+ |
+-------------------------------------------------------------------+
| Files | Markdown | Paint | Browser | Terminal | Synth | Inspector |
+-------------------------------------------------------------------+
```

*Figure 1. Conceptual desktop. All window contents except trusted shell chrome are composed from the same generic UI contract.*

The success criterion is not the number of icons. It is whether applications can exchange objects through public interfaces, whether files survive restarts, and whether a new app is genuinely possible without adding application-specific behavior to the OS.

## 1.2 Product scope

| Required for the first workstation | Next applications using the same APIs |
|---|---|
| Window manager, launcher, taskbar, dialogs | Alternative tiling/window policies |
| Files: navigation, create, move, rename, trash, search, import/export | Tags, bulk operations, indexing |
| Markdown: real editor, preview, links, save/conflict recovery | Notebook, wiki, code editor |
| Paint: canvas, brushes, eraser, undo/redo, PNG import/export | Image viewer, filters, animation |
| Browser: local hypertext, history, bookmarks, permitted external content | Reader mode, docs browser |
| Terminal: typed command pipelines, file operations, logs | Shell scripts, project automation |
| Synth / Patch Studio: score, Pulse effect, live control | Music player, modular audio |
| IR Studio and System Inspector | General service debugger, trace replay |

Use one trusted runtime and a small number of service workers rather than one worker per button or window. Use standard browser components where they are good: CodeMirror for editing, DOM/CSS for retained UI, Canvas 2D for surfaces, IndexedDB for persistent metadata and blobs, WebAudio for audio. The experiment lies in the API, authority and computational boundaries, not in reimplementing every browser subsystem.

## 1.3 Two deployment modes

The portable build is `dist/patchos.html`, one offline HTML file with bundled workers, worklets, application bundles, styles, icons, examples and help. It must start without an internet connection. The workstation build serves the same assets from a stable local or HTTPS origin. Persistent browser storage and advanced device APIs are more reliable in this mode. A local file URL may have browser-specific storage/security behavior; probe it, report the actual persistence mode, and offer a workspace archive when durable storage is unavailable. Do not advertise browser-origin storage as a backup.

Network browsing is opt-in in a distinct network-enabled build or explicit policy. The offline build never silently relaxes CSP or fetches a remote font, script, image, analytics resource or document. Both modes have a local `patch://` hypertext router. External links can be handed to the host browser. A functioning local hypertext browser is a legitimate first release; universal external website embedding is not feasible under ordinary browser security policies.

## 1.4 End-to-end acceptance stories

| Story | Must actually happen |
|---|---|
| Write a note | Create a file in Files, open Markdown through the app registry, edit via a real editor, autosave with a revision, reload and read the exact bytes. |
| Draw an illustration | Paint using a custom brush, undo, save a real PNG, insert the relative image link in Markdown, edit the image again and see the preview refresh. |
| Build a new app | Load a JavaScript builder script for a small inventory/list app, inspect its emitted bundle, install it, interact with it after its author worker is gone. No host code changes. |
| Play music | UI Action installs/plays Score IR, synth produces a bounded phrase and sends validated Pulse to Audio, worklet plays, scope updates through a generic surface. |
| Browse documentation | Navigate local Markdown and safe rich text; Back/Forward and bookmarks work. Unavailable remote embedding has a clear external-open route. |
| Inspect computation | Open a brush or Pulse program in IR Studio, examine wire, verifier report, origin graph, backend and revision. Rejected edits leave the active program intact. |
| Portability | Export the workspace, open a clean profile or a second supported browser session, import into a staging workspace, reproduce saved files and app definitions without stale handles. |

The **new app test** is the strongest guard against a hardcoded Synth Studio. Add a new app after the UI service is considered complete. Run the same test with the synth removed from the build. The generic SDK must still suffice.

**Checkpoint.** Define the seven stories as browser integration tests before writing the full desktop. Use temporary workspaces and deterministic audio/render fixtures; manual listening or visual checks complement rather than replace automated assertions.

# 2. Architecture: ownership and service boundaries

## 2.1 A logical microkernel, not a browser emulator

```
  Trusted host shell                     Disposable author worker
  DOM / gestures / file picker            JS fluent builders
      |                                            |
      | typed host events                          | inert bundle
      v                                            v
  +------------------------------------------------------------+
  | Broker: instances, grant tables, message routing, quotas    |
  +------------------------------------------------------------+
      |       |        |        |        |         |        |
   Desktop   UI     FS/Docs  Graphics   Synth     Audio   Telemetry
   RPC     View/    Query/     Brush/    Score     Pulse    Reduce
           Action    Text      Frame                |
      |       |        |        |                   v
   shell   renderer   IDB     Canvas           AudioWorklet
```

*Figure 2. Logical domains and data ownership. Physical worker placement is an optimization, not authority.*

The broker is trusted code. It owns endpoint routing, application accounts, and capability tables. Each service owns its resources and validates its own wire programs. The main-thread shell owns actual browser user activation, native prompts, DOM and audio graph construction. Logical UI and Desktop service policy can run in the same trusted main-thread process in v0.2; general application behavior cannot. Workers execute the storage service, compiler, graphics if available, and optional control services. The audio rendering thread runs only bounded DSP plus trusted buffer copying, never the broker or application callbacks.

## 2.2 Service inventory and implementation responsibility

| Interface family | Ordinary service functions | Programmable dialects |
|---|---|---|
| `desktop/1`, `registry/1` | create/focus/close windows, launch, open-with, file associations | none in v0.2 |
| `ui/1` | mount a root, dispatch typed events, update state, mount adapters | `view/1`, `action/1` |
| `fs/1`, `directory/1`, `file/1` | durable files, metadata, permissions, watch | `query/1` |
| `documents/1`, `document/1` | open, text transactions, revisions, selections, save | `text/1` |
| `graphics/1`, `surface/1` | create/edit/export surfaces, layers, undo | `brush/1`, `frame/1` |
| `synth/1`, `instrument/1` | phrase lifecycle, synth control | `score/1` |
| `audio/1`, `voice/1` | load/attach processor, transport, parameter updates | existing `pulse/1` |
| `telemetry/1` | subscribe, inspect resources, reset/snapshot | `reduce/1` |
| `workflow/1` | run/cancel a typed command pipeline, report pages | `pipe/1` |
| `clipboard/1`, `hypertext/1`, `network/1` | data exchange, resolve local links, limited remote reader | none initially |

A service's RPC interface is useful even without its IR. Do not make rename, save, focus or a single control update into code installation. The IR is appropriate for a computation that is repeated, data-local, configurable or benefits from receiving a program rather than a list of remote calls.

## 2.3 Where to run what

| Context | Work | Must not do |
|---|---|---|
| Main shell | DOM renderer, desktop windows, user activation, audio graph, native pickers | Execute untrusted author JS, interpret long queries, compile in an animation frame |
| Broker/control | grants, typed envelopes, UI event transactions, lifecycle | Block on a service reply while holding broker state |
| FS/document worker | IDB, query cursors, document revisions | Read files outside granted objects |
| Compiler worker | decode, verify, CTK lowering, Wasm compile, inspect | Accept arbitrary JS or caller-provided executable modules |
| Graphics worker or time-sliced host | raster tiles, brush/frame execution, image codecs | Send every pixel through IPC |
| Synth/telemetry/workflow workers | bounded score generation, aggregation, resumable pipelines | Call browser DOM APIs as guest code |
| AudioWorklet | fixed-size buffer processing | allocate per sample, perform RPC, compile, await or access DOM |
| Author worker | trusted local JS builders | Receive real grants, broker endpoints, stored secrets or live resources |

A first implementation can colocate some control services. Maintain explicit service dispatch and grants even when calls are in-process. An optimized direct call is a transport choice, not permission to circumvent the public interface. Browser workers have their own event loops but do not automatically remove origin authority; the validated programs are the guest security boundary. Do not describe the system as protecting against a malicious browser, malicious host extensions, or malicious first-party code.

## 2.4 The application lifecycle is independent of windows

An `AppInstance` has an ID, package revision, resource account, grants, installed programs, persistent settings and zero or more windows. A window is a UI resource, not a process. Closing a window normally requests its app's close policy; background audio and workflow tasks can continue only under an explicit background lifetime policy visible in the taskbar. A kill operation revokes the instance's capabilities, cancels its tasks, destroys transient resources and leaves committed files intact.

The default for builder applications is **resident service computation with no resident app worker**. The authoring worker generates a package, the registry provisions it, the UI holds instance-local state and installed handlers, and the broker routes events. A trusted app worker is a convenience for complex orchestration, not a mandatory center of computation.

**Checkpoint.** Implement a counter app and an echo service using the same broker, first in-process and then across a Worker. The app manifest and wire payload must not change between transport choices.

# 3. Contracts, capabilities and IPC

## 3.1 One interface registry, not one universal IR

Every service publishes a versioned contract consisting of named methods, argument/result schemas, effect class and required rights. The SDK, builder type-checker, broker and service use generated or shared schemas from the same registry. `Interface` here means a structural protocol with named operations, not a TypeScript interface that vanishes at runtime. A schema mismatch is a protocol error before any operation runs.

```ts
// Proposed TypeScript API; runtime schemas are executable validators.
const directory = contract('directory/1')
  .method('list', {
    args: t.record({ cursor: t.option(t.cursor), limit: t.u32 }),
    result: t.page(Entry, 100), right: 'list', effect: 'read'
  })
  .method('createFile', {
    args: t.record({ name: t.name, mime: t.mime }),
    result: t.cap('file/1'), right: 'create', effect: 'write'
  })
  .finish();
```

Use a strict structural schema algebra: `bool`, `u32`, bounded signed integers, finite `f32`/`f64` for control data, bounded UTF-8 strings, bounded byte buffers, enums, records with exact fields, tagged variants, `Option<T>`, `Result<T,E>`, bounded lists and pages, `Cap<I>`, `Program<D>` and opaque cursors. An optional value is an explicit `none`/`some` tagged sum, not `undefined` or an arbitrary null. A builder may offer `null` as shorthand for `none` in typed literal contexts. `t.option(t.cap(...))` is allowed in session state but not durable state. No unrestricted JSON `any` in a service method; if an interface requires an opaque document, give the blob an explicit format and bounded decoder.

The shared type library is not a shared service bytecode. Each dialect chooses the types and operations it actually needs. Pulse retains its existing numerical semantics, including IEEE floating-point values inside the numerical engine; finite-value checks apply at control and rendering boundaries.

## 3.2 Capabilities are unforgeable handles in the broker, not strings in an IR

A grant links a holder to a resource, an interface and rights. The broker knows the authenticated holder from the connection, not from a claimed `sender` field in a packet. A guest sees only a token index in its local capability space or an opaque typed `Cap<I>` value; a number is not a capability. Do not expose token construction, equality across principals, arbitrary conversions or global lookup by object ID.

```ts
type Grant = {
  id: string; holder: PrincipalId;
  owner: AccountId; resource: ResourceId;
  iface: InterfaceId; rights: ReadonlySet<string>;
  parent?: GrantId; generation: number; live: boolean;
};
```

This is internal state. A service checks the resource's live generation and the rights required by the method. Delegation is explicit and attenuating: a child grant cannot acquire a right, interface or object outside its parent. Bind it to the receiving principal, charge it to an account, and register a revocation dependency. Revoking a parent invalidates descendants and subscriptions. A service returning a new child resource (e.g., a file under a directory) is a trusted capability-minting authority subject to the method policy; it does not hand the caller a global filesystem grant.

A `Program<D>` is an opaque immutable program value with declared dialect and signature. It has no authority merely by containing import names. To install it, the receiving service must resolve the requested import slots to grants in the installing context, validate the program, charge its resources and create an installed-instance handle. Forwarding a program reference and delegating a capability are separate operations. Passing a capability in IPC is forbidden unless the interface schema says it is a transferable grant and broker policy permits attenuation. No grant token is persisted in a workspace or exposed in the developer-facing JSON of a program.

## 3.3 Public protocol

```ts
type Req = {
  kind: 'request'; id: string; target: CapToken;
  method: string; args: WireValue;
};
type Reply = { kind: 'reply'; id: string; result: WireResult };
type Signal = {
  kind: 'signal'; subscription: string;
  seq: number; value: WireValue;
};
type Cancel = { kind: 'cancel'; id: string };
```

The broker adds a trusted trace ID, parent event ID, principal and target generation internally. Requests and replies are bounded and schema-checked. A success reply can transfer new typed resource handles, not raw JS host objects. Large binaries use a separate owned blob/stream handle or a bounded transfer through `postMessage` with an explicit `ArrayBuffer` transfer list. A request has a deadline, a cancellation token and a resource account. Services may complete out of order; the receiver handles results by request ID.

Error codes are structured: `E_DENIED`, `E_REVOKED`, `E_NOT_FOUND`, `E_EXISTS`, `E_BAD_ARG`, `E_CONFLICT`, `E_QUOTA`, `E_BUSY`, `E_CANCELLED`, `E_TIMEOUT`, `E_UNAVAILABLE`, `E_VERIFY`, `E_FAULT`. A result has a stable code and safe bounded message; details such as current revision are typed per method. Never expose an exception stack containing unrelated user data in an untrusted reply. A request may be cancelled before commit; after commit, cancellation cannot undo an already-performed effect. Timeouts on writes are ambiguous until the service's operation status is queried. Use idempotency keys or compare-and-swap for retryable mutations.

## 3.4 Dispatch and resource accounting

```ts
async function dispatch(conn: Conn, packet: unknown) {
  const req = decodeRequest(packet); // cap length, fields, size
  const grant = grants.resolve(conn.principal, req.target);
  const method = contracts.lookup(grant.iface, req.method);
  requireRight(grant, method.right);
  const args = method.args.decode(req.args);
  const reservation = accounts.reserve(conn.account, method.cost(args));
  try {
    const value = await services.invoke(grant.resource, method, args, {
      principal: conn.principal, account: conn.account,
      grant: grant.id, generation: grant.generation,
      cancel: req.id
    });
    // Recheck grant/instance lifetime before delivering handles.
    return deliverValidatedReply(conn, req.id, method, value);
  } finally {
    reservation.release();
  }
}
```

This sketch omits internal trace setup and error conversion. Do not keep an account lock across `await`. The service must also enforce authority at the effect's commit point; broker admission alone is insufficient if the grant can be revoked before an asynchronous write. Define linearization points. For reads, a revoked principal receives no new data after revocation; for a write that committed first, revocation does not retroactively undo it. The default service policy is cancellation before commit where possible.

Suggested initial limits (configuration, not benchmark results): 256 queued control messages per instance; 32 in-flight requests; 16 subscriptions; 64 KiB ordinary envelope; 2 MiB streamed binary chunks; 100 messages/s sustained with a burst of 200; per-instance 64 MiB logical resources and per-workspace 256 MiB persisted data. Audio has its own stricter profile. Reject or apply backpressure rather than growing a queue indefinitely. A stream that overflows must either coalesce snapshots or emit a reset event; it must never claim a contiguous change log when events were dropped.

Local termination is not global termination. Two terminating handlers can endlessly ping-pong messages. Propagate causal root IDs, cap hop counts for causally generated messages (e.g., 32), rate-limit by account, charge fan-out to a root budget, and cap subscriptions. Independent user input and timers create new roots subject to sustained rate limits. Quota exhaustion is observable in the Inspector. No synchronous nested IPC in the first release.

**Checkpoint.** Write negative tests for forged handles, sending to a stale instance, unauthorized delegation, cross-principal use of a valid token, late replies after revocation, queue saturation and ambiguous write timeout. These tests precede all app code.

# 4. The application package and SDK

## 4.1 What a JavaScript-authored application is

The source of an application may be one JavaScript file using fluent builder APIs. It describes a package rather than remaining installed as executable source. The result includes logical imports, program blobs, a window manifest, UI models, state declarations, event handlers and optional headless task definitions. The package can be authored, saved, inspected, installed, exported and reinstalled. It does not require one shared general-purpose service IR.

```
 JS source (local trusted author)
     |
     | ordinary JS composition, symbolic builder callbacks
     v
 AppBundle/1: manifest + inert typed programs + linkage
     |
     | registry checks, grants after consent, atomic provisioning
     v
 View / Action / Query / Brush / Score / Pulse / ...
     |                       each receiver validates its own bytes
     v
 Windows and resources, owned by a live app instance
```

*Figure 3. JavaScript is a staging language. The installed programs execute inside their respective services.*

An app may contain reusable components or functions expressed in ordinary JS that run at build time, including loops, higher-order functions and parameterized component factories. Values representing runtime inputs are symbolic. A JavaScript `if (symbolicValue)` is a bug; a JavaScript `for` loop executes during authoring. Use IR combinators such as `.if`, `.repeat` and `.map` for runtime computation. Since JS objects are truthy, a `Symbol.toPrimitive` trap cannot catch `if (expr)`; document that limitation, use an ESLint/type check where possible, and test generated wire. Do not promise a transparent JS-to-IR compiler.

## 4.2 Canonical fluent package API

```js
import { app, ui, act, t } from '@patchos/sdk';

export default app('org.patchos.counter')
  .title('Counter')
  .version('1.0.0')
  .window('main', { title: 'Counter', width: 360, height: 220 })
  .ui('main', ui.model('main')
    .state({ count: t.u32 }, { count: 0 })
    .on('increment', act.event(t.unit).run(b => {
      b.set('count', b.get('count').add(1));
    }))
    .view(v => v.column('root', { gap: 8 }, [
      v.text('number', v.get('count').formatInt()),
      v.button('plus', 'Increment').on('click', 'increment')
    ])))
  .build();
```

**Listing 4.1.** The first real application. No `CounterWidget` or counter branch exists in the renderer. The handler is an installed Action program. The generic renderer maps click to an event, then the Action interpreter increments state and publishes a new snapshot.

| Builder method | Meaning |
|---|---|
| `app(id).title(str).version(semver)` | Package identity and display metadata |
| `.require(alias, {iface, rights, source})` | Ask registry for a logical import; not a self-grant |
| `.input(schema)` | Typed launch arguments including optionally delegated resource grants |
| `.program(name, programBuilderOrWire)` | Add immutable program asset, indexed by local name and declared dialect |
| `.window(id, config)` | Declare window chrome and default geometry, optional secondary windows |
| `.ui(windowId, model)` | Install a view and named actions for that window's state |
| `.opens(mimePatterns)` | Register file associations, subject to user policy |
| `.action(name, schema)` | Declare application-level invocation entry and launch mapping |
| `.background(policy)` | Explicit lifetime rule: `none`, `until-task-complete`, or user-granted background |
| `.asset(name, bytes, mime)` | Bounded static data, content-addressed; no executable host code |
| `.build()` | Close builder, validate cross-references and emit canonical bundle data |

Window config supports `minWidth`, `minHeight`, `resizable`, `initiallyOpen` (default true for main), `title`, `width`, `height`. `.ui` is per window instance; named handler definitions are not global. A secondary window can be opened via `desktop.openWindow` scoped to the app's own declared windows; focus and close use a window handle. Applications can install multiple instances of one model. `app.action` entries are launch intents with a typed argument schema, not arbitrary direct calls into another app's state.

## 4.3 Bundle schema and loader

```ts
type Bundle = {
  format: 'patchos.app/1';
  manifest: {
    id: string; version: string; title: string;
    input: Schema; requires: ImportDecl[];
    windows: WindowDecl[]; opens: string[];
    actions: ActionDecl[]; background: LifetimePolicy;
  };
  programs: {name: string; dialect: string; wire: Json}[];
  models: {window: string; state: StateDecl; view: string;
           handlers: HandlerDecl[]}[];
  assets: {name: string; mime: string; hash: string; bytes: string}[];
};
```

`view` and each handler are references into `programs`, created automatically by `.ui`; user names and generated names have a reserved namespace. The package's stable digest is calculated over canonical UTF-8 data (sorted object keys, canonical numeric encoding, no non-finite numbers) and verified asset hashes; use SHA-256 where available. The digest identifies content, not an author signature or trust. `pulse/1` is embedded as its existing strict JSON object and is separately serialized and decoded by Audio. No JS function, DOM object, Worker, raw Wasm executable or live capability token is legal in an imported bundle.

Installation is a transaction: decode limits; check package references, schemas and interfaces; resolve requested imports with consent or first-party policy; validate required initial programs through owning services; create an inactive instance; mount generic views; activate it. On any failure, close the staging instance and revoke grants. For large optional assets, validate lazily at first use and keep the relevant UI disabled until successful. A pending program cannot be invoked as installed code. Updating a package creates a new immutable revision; persist schema-compatible settings through a validated migration or reset explicitly. Never replace a currently playing voice or unsaved document just because a draft builds successfully.

## 4.4 Import sources and application-scoped authority

A manifest `.require('files', { iface: 'directory/1', rights: ['list','read','create','move','trash','watch'], source: 'picker:directory' })` expresses a requested grant. The registry asks the user which directory to grant. Other sources include `builtin:documents`, `builtin:graphics`, `builtin:synth`, `builtin:registry`, `builtin:desktop`, `builtin:dialogs`, `builtin:clipboard`, `builtin:hypertext`, `builtin:workflow`, `builtin:telemetry` and `builtin:audio`; each source has a finite table of acceptable interfaces and default rights. Bundled apps may have pre-approved least-privilege defaults; third-party bundles get explicit permission. Launch input `file: Cap<file/1>` is separate from manifest imports. A child capability returned by a method belongs to the requesting instance; it cannot silently become an import of an unrelated window or app.

At runtime `b.cap('files')` and `b.program('filter')` resolve symbolic names through the installed instance's binding table. `b.get('dir')` may hold a session-scoped dynamic capability. The loader rejects unresolved names, dialect mismatches and unavailable methods. A `Program<score/1>` cannot be sent where a `Program<pulse/1>` is expected. Service install still verifies at time of use, even if a package was preflighted.

## 4.5 Ordinary SDK for trusted application code

```ts
const dir = await os.imports.directory('files');
const page = await os.call(dir, 'list', {cursor: null, limit: 100});
const file = await os.call(dir, 'openFile', {name: 'notes.md'});
const doc = await os.call(os.imports.documents, 'open', {file});
const sub = await os.subscribe(doc.changes, event => update(event));
try {
  await os.call(doc.doc, 'save', {expectedFileRev: doc.fileRev});
} finally { sub.close(); }
```

`os.call` uses the same generated schemas and broker as Action programs. Convenience objects may expose `dir.list()` or `doc.save()` as generated method proxies, but there must not be two service protocols. `os.subscribe` is the trusted-worker adapter to typed stream capabilities. A trusted app may render a validated view update, not attach arbitrary DOM callbacks to the shell. This route is useful for IR Studio itself or complex import workflows during development. The default apps in this book should be buildable as staged JS packages; any trusted exception must be named and kept behind a general public service interface.

## 4.6 Author worker and source provenance

Reuse the Pulse workbench pattern: one disposable author worker evaluates local, explicitly trusted builder source; a separate compiler worker accepts inert wire. Do not run an imported package's JS automatically. A local author can use ordinary JS helpers, imports from the bundled SDK, and static constants, but no live broker port. Use a timeout and terminate a wedged author. Worker separation is a reliability measure, not a hostile-JS security sandbox; even a same-origin worker may access browser storage/network permitted by the host. A strict hosted build can execute author JS only in a separate sandboxed origin with no credentials/storage or disable local evaluation and accept prebuilt JSON. CSP policy should distinguish these modes, not silently add `unsafe-eval` to the trusted shell.

Every builder node carries a stable local ID, optional source location, component instance path and revision. Capture source location at the builder call boundary or from a parser/source map; a line-only fallback is fine. Preserve it through validation, CTK lowering and execution traces. The runtime does not trust location metadata for authority, type or cost. This is the mechanism that lets the user select a button, brush or reducer and navigate back to the authoring expression.

**Checkpoint.** Build the counter from Listing 4.1, destroy its author worker and interact with it. Export/import the package, and create two instances. Each has independent state. Neither service has a case for the counter's app ID.

# 5. The generic UI service

## 5.1 A toolkit, not a menu of applications

The UI service is a retained, typed widget system. It knows buttons, labels, inputs, containers, lists, tables, menus, surfaces and document editors. It does not know what an oscillator is, what a sequencer does, which files belong to Markdown, or which toolbar a painting program needs. All application-specific labels, layout, state, actions, validation feedback, shortcuts and service calls are supplied by the package.

A generic host adapter is acceptable when a browser library provides a complex, reusable UI primitive. CodeMirror is an editor adapter, not a Markdown application. A Canvas presenter is a surface adapter, not a Paint application. A sanitized rich-text tree is a presentation adapter, not a web browser. A virtual table knows rows and columns, not filesystem objects. Every adapter has a typed public contract and is usable by an unrelated application. Adding a new adapter requires a reusable semantic primitive and a security review, not a new app name.

| Forbidden design | Required mechanism instead |
|---|---|
| `if (app === 'synth') renderSequencer()` | Grid layout, repeated buttons or inputs, app-supplied state and handlers |
| `onMessage: 'playSynth'` hardcoded in UI | Typed Action request to a `synth/1` capability |
| `FileBrowserWidget` containing navigation logic | List/table, path label, selection, dialog, application Action programs |
| Editor directly accesses global IndexedDB | Document capability with text transaction API |
| `renderHTML(app.html)` | Approved widget schema and typed rich-text nodes |
| Paint uses a host JS callback for each pixel | Surface adapter emits pointer events; Graphics executes Brush IR |
| Application modifies the desktop DOM | Window and View contracts; renderer owns elements |

The implementation must pass the counter, inventory and six application fixtures without renderer patches. Application packages live in a separate directory and are not imported by the UI service. Enforce this with a static import-boundary test and a review rule: no service may reference application package IDs, application action names, or application-defined state fields.

## 5.2 View/1 semantics

View IR evaluates a finite tree from an immutable snapshot of typed model state, launch inputs and permitted display resource references. It may perform bounded scalar expressions and list/record operations, choose between subtrees, and generate a bounded number of keyed child nodes. It cannot mutate state, call services, invoke programs, allocate durable resources or access browser APIs. It is intentionally closer to a render function than to Pulse's numerical IR.

A model declares both View and Action programs with a shared state schema:

```js
const model = ui.model('inventory')
  .state({ query: t.string(128), rows: t.list(Item, 100),
           selected: t.option(t.string(64)) },
         { query: '', rows: [], selected: null })
  .persist(['query'])
  .on('searchChanged', act.event(t.record({value: t.string(128)}))
    .run(b => b.set('query', b.event.field('value'))))
  .view(v => v.column('root', {gap: 8, pad: 12}, [
    v.input('query', v.get('query'), {label: 'Filter', max: 128})
      .on('change', 'searchChanged'),
    v.list('rows', v.get('rows'), {
      max: 100, keyBy: 'id',
      item: r => v.row('entry', {gap: 8}, [
        v.text('name', r.field('name')),
        v.text('quantity', r.field('quantity').formatInt())
      ])
    })
  ]));
```

Here `Item` is a schema declared by the application, for example `{id: text<64>, name: text<128>, quantity: u32}`. State is not a set of variables the renderer may arbitrarily mutate. It is an immutable revision produced by committed Action transactions. `.persist` selects bounded data-only fields; schema verification forbids capabilities, subscriptions, cursors and live program instances in persistent slots. Changing input text sends an event; it does not write state directly.

The view builder emits inert nodes and expressions. A possible compact wire fragment is:

```json
{
  "dialect": "view/1",
  "root": {
    "kind": "column", "key": "root", "props": {"gap": 8},
    "children": [
      {"kind": "text", "key": "count",
       "props": {"text": {"op": "formatInt", "arg":
         {"op": "state", "name": "count"}}}, "children": []},
      {"kind": "button", "key": "inc", "props": {"label": "Add"},
       "events": {"click": {"handler": "increment"}}, "children": []}
    ]
  }
}
```

Exact field names, literal versus expression tagging and common node fields should be codified in the decoder. This example abbreviates optional empty fields; do not implement loose `Object.assign` merging of unknown props. Decode into a fresh representation, reject unknown node types/properties, and never interpret arbitrary strings as expressions.

## 5.3 The v0.2 widget vocabulary

The following is a minimum public widget catalogue, not a request to implement bespoke versions of native HTML controls. Build wrappers over native controls and tested libraries. Every node takes an explicit local key. Every event declares its native payload schema and a handler reference. For brevity, common optional properties (`disabled`, `hidden`, `tooltip`, `ariaLabel`, `grow`, `minWidth`, `classToken`) are omitted from signatures.

| Builder method | Generic purpose and notable properties |
|---|---|
| `v.row(key, props, children)`, `v.column(...)` | Flex layout, `gap`, `pad`, alignment, overflow, grow/shrink |
| `v.grid(key, props, children)` | Bounded columns, rows, gap; placements and spans via typed props |
| `v.split(key, props, children)` | Two resizable panels; orientation, fraction, minima, `resize` event |
| `v.scroll(key, props, children)` | Scroll container, overflow policy, restored position |
| `v.text(key, value, props?)`, `v.icon(key, name)` | Escaped text, predefined or approved asset icon |
| `v.button(key, label, props?)` | Native button; `click: unit` |
| `v.input(key, value, props)` | Text or number entry, label, maximum, `change: {value}` and `submit: {value}` |
| `v.textarea(key, value, props)` | Bounded multiline input for forms and small code snippets |
| `v.slider(key, value, props)` | Min/max/step, `change: {value:f32}`; coalesced during drag |
| `v.checkbox(key, checked, props)` | `change: {value:bool}` |
| `v.select(key, value, options, props)` | Typed option values; `change: {value}` |
| `v.tabs(key, active, children)` | Child panel IDs and labels; `change: {key}` |
| `v.menu(key, items)` | Action entries, separators, enabled state; generic shortcut registration |
| `v.list(key, items, options)` | Bounded keyed repetition with an item template and optional virtualization |
| `v.table(key, rows, options)` | Virtualized typed columns, sorting events, selection keys, keyboard navigation |
| `v.tree(key, nodes, options)` | Visible tree nodes, expanded-key set, expand/select events; no implicit filesystem calls |
| `v.progress(key, value, props)` | Bounded progress, indeterminate option |
| `v.image(key, asset, props)` | Approved image asset/file presentation reference, never arbitrary URL injection |
| `v.surface(key, surfaceCap, props)` | Canvas presenter with typed pointer/resize events; no canvas context in guest |
| `v.editor(key, docCap, props)` | Generic document editor adapter; mode, read-only, wrapping, selection events |
| `v.richText(key, content, props)` | Sanitized rich-text AST, typed link activation |
| `v.when(cond, yes, no)` | Typed conditional subtree; no runtime JS callback |

`v.list` and `v.table` require a statically bounded list or a bounded page supplied by the app. A list item key comes from a declared field (`keyBy`), must be unique among siblings, and is never an array index for reorderable data. A table's columns describe field references, bounded formatters and titles; sorting emits an event instead of secretly querying the filesystem. Tree expansion requests data via the app's Action handler. Larger datasets use pagination, explicit continuation cursors and virtualization rather than huge tree construction.

A widget method is a fluent node builder with `.props(record)`, `.on(event, handler, payload?)`, `.style(tokens)`, `.label(text)` where supported. `.on` without `payload` forwards the native event value. With `payload`, the builder emits a typed expression record evaluated from the current model/item and optionally `v.event(field)` at event time. The record replaces the default native payload; no implicit concatenation. `v.event` is only valid in event bindings, never in ordinary view expressions. Payload capture of capabilities is allowed only as a reference to a live session value in the same model; the host never receives capability tokens as DOM attributes. Event payloads are reconstructed from trusted retained descriptors and validated native event fields, not accepted from arbitrary DOM text or messages.

Example:

```js
v.list('files', v.get('rows'), {
  max: 100, keyBy: 'id',
  item: row => v.row('file', {}, [
    v.button('open', row.field('name'))
      .on('click', 'openEntry', {entry: row}),
    v.button('select', 'Select')
      .on('click', 'selectEntry', {entry: row})
  ])
})
```

This is a general repeated subtree. A row from an inventory database can be rendered in exactly the same way. The UI service does not inspect the `entry` field's business meaning.

## 5.4 Stable identity, rendering and events

Use React or a small reconciler to turn validated evaluated trees into DOM elements. Keys are paths `(windowInstance, localKey, repeatedItemKey, childKey, ...)`. The renderer retains input focus, selection and scroll position across state updates; it does not remount the entire editor or canvas on each update. The UI service evaluates changed bindings after a commit and publishes one view revision. Start with whole small trees and React's reconciliation; add a patch protocol only when measured necessary.

```ts
type HostEvent = {
  windowId: string; generation: number; treeRev: number;
  nodePath: string[]; event: string; native: unknown;
  hostSeq: number;
};
```

The host forwards a validated native event. UI looks up the current retained node and its binding, rejects invalid generations/events, reconstructs the payload from the corresponding snapshot, checks its schema and queues the named handler. In v0.2, discard an event if the tree revision has been replaced and the binding is no longer equivalent. Never dispatch a stale row click against a new row index. A focused native text input can buffer edits during a render, but acknowledgement and sequence rules must preserve typing order.

View props use finite style tokens and bounded numeric dimensions, not arbitrary CSS, URLs or HTML. Use native inputs, labels and accessible names. Render text with text nodes. Support tab order, focus restoration, keyboard activation, high-contrast theme and pointer/touch events. App menus/shortcuts are scoped to focused windows; trusted system shortcuts override them. Do not trap keyboard focus in a guest view. Dialogs are presented by a generic trusted system dialog manager; app content cannot spoof a permission prompt.

## 5.5 Public adapters for heavyweight widgets

### Document editor

A document adapter accepts a `Cap<document/1>` with `read` and, if editable, `apply` rights. The UI service delegates an attenuated subgrant to the trusted editor host. The host opens a snapshot and subscription, uses CodeMirror's `EditorState`, `EditorView`, transactions and update listeners, and translates document changes to `document.apply` requests. It does not open a path or write a file directly. Read-only views have no apply right. The adapter keeps local transient selection and composition state; the document service is authoritative for committed text. Provide a `selection` event with UTF-16 range and `docRev` and a `command` method for generic undo/redo, find, replace and selection changes. Application code remains responsible for Save, preview, conflicts and toolbars. See Chapter 8 for the protocol.

### Surface presenter

A surface adapter accepts only a read/present-scoped surface capability. It obtains bounded frame snapshots or receives a host-approved canvas reference through Graphics; no raw canvas context is exposed. Pointer events carry logical coordinates, pressure, buttons, pointer ID, phase, timestamp and surface generation. They are transformed using the rendered rectangle and device-pixel ratio. The adapter supports pointer capture during drags; loss of capture becomes a `cancel` event. Coalesce move samples into bounded batches (for example, at most 32 points per animation frame). The application decides which brush to use and when to start/end a stroke.

### Rich text and media

Rich text is a typed document tree: paragraphs, headings, emphasis, lists, tables, code spans/blocks, images by authorized display reference, links by logical URI, and plain text. Markdown parsing is a Documents/Hypertext operation, not an arbitrary UI renderer plugin. Reject or sanitize raw HTML, script, inline style, event attributes and disallowed URI schemes; relative image resolution is performed by a capability-scoped service. Render link activation as an event to the app. An image or audio resource loaded by a service is represented by a scoped presentation handle, not a path or global Blob URL. Blob URLs are owned by the trusted adapter and revoked when their final use ends.

## 5.6 Validation and limits

Validate schema and event signatures, node kind/props, state and import references, per-repeat bound, maximum expanded nodes, total text bytes, depth, keys, child arity, adapter rights and event capture types. The layout/evaluation engine cannot perform IPC. For an expression tree, sum the costs of evaluation; for a conditional use the larger branch; for repeated templates use `maxItems * templateCost`. Set initial limits such as 2,048 expanded nodes, depth 32, 100 items per page, 64 KiB displayed text per snapshot, 16 adapters per window. A trusted editor can display a larger document through its own bounded text protocol; do not encode a 1 MiB document as a tree of per-character nodes. Evaluation failure leaves the previous valid view mounted and shows a generic diagnostic.

**Checkpoint.** Implement each primitive with Storybook-like fixtures independent of apps. The renderer must pass a nested form with a dynamic list, conditional input, menus, a text editor and a canvas; test keyboard focus, resizing, scrolling and stale events. Only then port Synth Studio using its public contract.

# 6. Action/1: state, event handling and asynchronous service calls

## 6.1 Why another IR is necessary

A pure view is not a program that opens a file, starts a synth, saves a document or creates a new window. Action IR is a first-order, effectful, event-oriented language with bounded synchronous segments. It is more expressive than fixed messages, but avoids unrestricted JS, arbitrary callbacks and a general heap. Its execution unit is an event handler with local SSA values, read/write access to the model's typed state, and explicit service effects. A handler finishes without waiting for another service. A reply schedules another bounded handler.

You can use the same Action fragment in a headless controller model later, but it is not necessary to use it inside Pulse, Brush or Query. Their security/temporal constraints are different. The Action verifier is independent and its effects are declared in the installed environment.

## 6.2 The author-facing API

All runtime expressions are `Expr<T>` objects. Ordinary literal JS values are lifted using the expected type; `b.lit(t.u32, 1)` disambiguates where necessary. Expressions have no direct evaluation method in author code. `b.get` reads the transaction's tentative state; `b.set` emits a state update. `b.cap` resolves an import alias, `b.program` a named bundle program. `b.input` and `b.event` are symbolic records. Locals are represented by expressions assigned to ordinary JS variables; an author does not invent SSA IDs manually.

| Fluent construct | Runtime meaning |
|---|---|
| `expr.field(name)`, `expr.eq(x)`, `.lt(x)` | Typed projection and comparison |
| `.add(x)`, `.sub(x)`, `.mul(x)`, `.div(x)` | Numeric operations with specified type/overflow semantics |
| `.and(x)`, `.or(x)`, `.not()` | Boolean operations; pure operands |
| `.formatInt()`, `.concat(x)`, `.contains(x)`, `.lower()` | Bounded string operations with defined overflow/error behavior |
| `.length()`, `.at(i)`, `.find(key, value)`, `.take(n)` | Bounded list operations; at/find return `Option<T>` |
| `b.record(schema, fields)`, `b.some(x)`, `b.none(type)` | Typed constructor; no unchecked casts |
| `b.if(cond, yes, no?)` | Build two possible action blocks; callbacks take branch builder |
| `b.ifSome(opt, yes, no?)` | Refine option; `yes(branchBuilder, value)` |
| `b.each(list, max, body)` | Bounded iteration; `(branchBuilder, element, index)` |
| `b.request(target, method, args, options)` | Stage typed async request; options include `ok`, `error`, `capture`, `latest` |
| `b.send(target, method, args)` | Stage one-way notification, only for explicitly one-way contracts |
| `b.subscribe(stream, {key, handler})`, `b.unsubscribe(key)` | Stage bounded subscription lifecycle |
| `b.timer({key, delayMs, handler})`, `b.cancelTimer(key)` | Bounded one-shot timer, min period and max active count |
| `b.fail(code, message)` | Abort event transaction, safe diagnostic |

Define `u32` arithmetic as wrapping, signed integer arithmetic according to its declared width, and float computation with explicit finite or IEEE semantics by dialect. Action/UI control floats must be finite at state and IPC boundaries. String operations have a statically or dynamically enforced maximum. Do not implement `eval`, `callJS`, arbitrary property access, indirect capabilities, or reflection. Comparisons and operations are typed. Runtime loops cannot exceed the declared maximum; there is no unrestricted recursion or arbitrary backedge. For branch-produced values use `b.choose(cond, a, b)` (pure) or structured result builders with explicit typed join parameters; no mutable JS closure is assumed to survive runtime.

Handler constructors are:

```js
act.event(payloadSchema).run(b => { /* build an event */ })
act.reply(interfaceId, method, captureSchema).run(b => { /* success */ })
act.failure(captureSchema).run(b => { /* error */ })
act.signal(valueSchema).run(b => { /* subscription snapshot */ })
```

Success payload is `{result: MethodResult, capture: C}`; failure payload is `{error: ErrorRecord, capture: C}`; signal payload is `{value: T, seq: u32}`. `t.unit` is the empty record `{}`. Request options without capture use `t.unit`. `latest` is an optional local slot name: issuing a new request supersedes the earlier pending request in that slot. Revoke or close late-returned temporary capabilities and ignore stale delivery; never pretend a superseded write did not commit. Capture values are frozen at issuance, not re-read from mutable state on reply. `ok` and `error` are required for requests except a specifically declared `ignoreResult` fire-and-forget method; mutating requests in this book always handle outcomes. A `mount` handler receives unit; a `closeRequested` handler receives unit and may ask for confirmation. A `timer` handler receives unit. Handler definitions are statically linked by name; no dynamic handler lookup from an untrusted string.

## 6.3 A real asynchronous button

```js
const load = act.event(t.unit).run(b => {
  b.set('busy', true);
  b.request(b.cap('files'), 'list', {cursor: null, limit: 100}, {
    ok: 'loaded', error: 'loadFailed', latest: 'listing'
  });
});
const loaded = act.reply('directory/1', 'list', t.unit).run(b => {
  b.set('rows', b.event.field('result').field('items'));
  b.set('busy', false);
});
const loadFailed = act.failure(t.unit).run(b => {
  b.set('busy', false);
  b.set('status', b.event.field('error').field('message'));
});
```

These handlers operate on ordinary typed state. UI knows nothing about files or the method `list`; it obtains its types and dispatch authority from the interface registry and bound directory capability. A generic reload button uses `.on('click','load')`. The request executes in the Filesystem service, not inside the Action interpreter. If a reply arrives after a newer list request, the generation check discards it. If it fails, the previous rows remain visible with an error status.

The illustrative lowered Action IR might look like this:

```text
handler @load(event: unit) {
  state.set busy, true
  %dir = import.cap files : cap<directory/1>
  %args = record { cursor = none, limit = 100 }
  request %dir, method=directory/1.list, %args {
      ok=@loaded, error=@loadFailed, latest=listing, capture={}
  }
  ret
}
handler @loaded(event: {result: Page<Entry>, capture: unit}) {
  %page = field event, result
  %rows = field %page, items
  state.set rows, %rows
  state.set busy, false
  ret
}
```

Use a closed JSON representation of typed blocks, value IDs, operation kinds, exact attributes, edges and terminators. Branches and bounded loops can use nested structured blocks at the wire level; normalize to custom CTK SSA for checking and inspection. A typical `request` node records the target expression ID, interface method, args expression ID, continuation names, capture expression ID and optional latest slot. All are independently checked by the receiver. No raw `mid` attributes, native code, or trusted JS callback can be supplied.

## 6.4 Transaction and continuation semantics

For each UI instance, process at most one handler segment at a time. Begin from the current model revision, maintain tentative state and an effect journal, run the verified handler with a fixed fuel/size budget, validate and reserve all queued effects, then atomically publish the new state and enqueue effects. If validation or reservation fails, discard the state changes and effect journal. This atomicity is local to the UI service; it is not a distributed transaction across services. Do not report a file saved or audio playing until the service confirms it.

```ts
function runEvent(model, handler, event) {
  const tx = model.begin();
  try {
    executeVerified(handler, event, tx, model.budget);
    const reserved = broker.reserveOutbox(model.account, tx.effects);
    // Commit is synchronous, no external await in this section.
    model.commit(tx, reserved);
  } catch (e) {
    tx.abort();
    model.reportFault(handler, e);
  }
}
```

The service keeps a bounded pending-request table with `{id, instanceGeneration, handlerRevision, ok, error, capture, latestEpoch, deadline}`. On reply, validate the schema and grant transfer, check instance and revision policy, enqueue the continuation event and release the pending reservation. On app closure, cancel pending requests, destroy subscriptions and timers, release captured handles and dispose of late results. Avoid unbounded chains of retry-on-error; causal and rate budgets apply across all continuations.

This model is essentially an actor with a typed, staged command language. A programmer can express an asynchronous chain in ordinary JS builders by naming continuations. A future `.request(...).then(...)` syntax can build the same graph, but do not accept JS Promise continuations in the wire format. The important constraint is that no service waits while holding a UI state transaction.

## 6.5 Example: sequential actions without a special workflow service

A file import flow asks the user for a file, receives a scoped blob, chooses a target directory, writes the file, then refreshes the list. These are separate bounded handlers with a captured result. In the first version, a user-mediated `dialogs.importFile` request opens a trusted visible dialog; the user presses a native picker button, preserving real browser activation. The interpreter cannot synthesize a browser user gesture. This same pattern works for confirmation, save-as, clipboard paste, open-external and audio enable. Trusted dialog widgets collect an answer and complete the original request; they never execute the application's callback directly.

Do not use a generic `executeAction` RPC that accepts arbitrary JS. Instead, schema-validated continuation records are the implementation of control flow. A method call that returns `Cap<file/1>` can be captured and passed to a later service only when the interface declares that transfer and the current grant allows it. A scalar request, a resource request and a program installation all use the same envelope, not special-case UI messages.

## 6.6 Verification and resource manifest

Verify exact decoding, SSA structure and dominance (or lexical structured-block scope), value/edge types, state schema and assignment bounds, capability/interface resolution, method argument types, handler signatures, capture types, bounded iteration and effect quotas. Every possible branch must be safe. An `ifSome` arm introduces a refined value, not an unchecked unwrap. A request can only use a target whose interface and grant rights authorize the selected method; recheck rights on dispatch. Static cost is a conservative upper bound on instructions, collection elements, serialized bytes, generated requests, subscriptions, timers and state size. For nested bounded loops multiply bounds; for branches use the maximum. Charge request cost separately in the receiving service.

For example, a `repeat 100` body that emits one request must reserve at most 100 requests, exceeding the suggested per-instance 32 in-flight cap. Reject statically or use a single bounded `query` request instead. A `query` that may process many entries is a long-running, resumable service operation, not an Action loop.

**Checkpoint.** Build a todo/inventory application that creates items, filters a list, uses a confirm dialog, issues asynchronous requests and handles delayed/reordered replies. Add it as a separate JS source file with no UI service modifications. Test failed transactions, forged method names, stale capability returns and handler replacement.

# 7. Desktop, windows, application registry and filesystem

## 7.1 A real window manager

The Desktop service is trusted generic infrastructure. A window has a stable ID, owner instance, view model reference, title, geometry, minimum size, visibility, minimized/maximized state, workspace and z-order. Focus is unique per workspace. The renderer owns pointer capture for title-bar movement/resizing and browser keyboard shortcuts. Layout state is serializable independently of live capabilities. Restore windows by logical package ID, revision and launch args after grants have been reacquired; omit transient handles and unsaved resource references unless recovered explicitly.

| Interface / method | Result and contract |
|---|---|
| `desktop/1.openWindow({id})` | `Cap<window/1>` for an app-declared window; cannot instantiate another app's view |
| `window/1.focus({})`, `.minimize({})`, `.maximize({})` | Unit; target window only |
| `window/1.setTitle({title})`, `.setBounds({rect})` | Unit; clamp to desktop and minimum size |
| `window/1.close({})` | Unit; closes after policy/confirmation where applicable |
| `registry/1.list({})` | Bounded list of launchable app descriptors |
| `registry/1.launch({appId,args})` | App instance handle/status; typed launch args resolved through package contract |
| `registry/1.open({file})` | Choose registered file association or ask user; delegate least-privilege file grant |
| `registry/1.openWith({file,appId})` | Same with explicit app; no arbitrary module path |
| `registry/1.perform({action,target,args})` | Resolve registered typed app action; permission and user policy apply |
| `dialogs/1.confirm({title,message})` | Bool; trusted modal, no spoofed system prompt |
| `dialogs/1.prompt({title,label,initial,max})` | Option of bounded text; `none` on cancel |
| `dialogs/1.pickDirectory({mode})`, `.pickFile({mime,mode})` | Option of attenuated directory/file grant |
| `dialogs/1.importFile({mime,maxBytes})` | Option of host-import blob descriptor and bounded byte handle |
| `dialogs/1.export({blob,name,mime})` | User-mediated download; unit on acceptance |

`registry.launch` is generic dispatch over a manifest-specific argument schema, not an unrestricted `any`; it resolves the named package and validates that schema before delegating grants. `registry.open` may need a user-mediated chooser if multiple handlers exist. `window.close` and user close use the same lifecycle protocol; a dirty document app may present a confirm or save dialog. The shell's force-close path always exists, with recovery behavior clearly documented.

The initial window manager uses CSS/DOM geometry and a trusted layout algorithm. It needs no custom IR. A later `layout/1` could accept a bounded list of window rectangles and produce validated placements, but it is deliberately outside the required builder surface in this edition. Do not delay the desktop for a custom compositor or constraint solver.

## 7.2 A filesystem service with durable objects

A virtual filesystem must contain actual bytes, not just project metadata or a serialized app state dump. Use a tree of durable nodes with immutable IDs and parent/name edges; paths are convenience views, not authority. Files have MIME, byte length, modification time, content revision and a blob reference. Directories have membership revision. A node's metadata revision increments for rename/move and content changes. Keep stable IDs across moves. No symlinks/hard links in v0.2: they complicate authority and cycle detection unnecessarily. Use a single writer worker per workspace; multiple browser tabs require an exclusive lease or read-only mode (do not assume shared memory locks solve crash recovery).

```ts
type FsNode = {
  id: string; parent: string | null; name: string;
  kind: 'file' | 'directory'; mime: string;
  size: number; contentRev: number; metaRev: number;
  dirRev: number; blobId?: string; modifiedMs: number;
};
```

Use IndexedDB object stores `nodes` (key `id`, unique index `[parent,name]`), `blobs` (key content ID, value Blob or bounded chunks), `journal` (operation/idempotency status and change sequence), `settings`, `packages`, `workspaceMeta`, and `trash`. The root has a special fixed ID. A workspace has logical system/application/user roots; only explicit grants permit traversal. Validate names (no empty, dot/dot-dot, NUL, slash, backslash, control characters; bounded UTF-8 length), normalize consistently (e.g. NFC), enforce uniqueness, and document case sensitivity. Resolve relative paths only from a granted directory and reject escape attempts. If the service offers a "parent" operation, the parent must be inside the granted navigation root; do not mint access to ancestors outside it.

### Interfaces

In the rest of the book use these named types: `Entry` is `{id: text<64>, name: text<255>, kind: enum(file,directory), mime: text<128>, size: u32, modifiedMs: f64, metaRev: u32}`. It is metadata, not a handle. `Page<Entry>` is `{items: list<Entry,100>, next: Option<Cursor>, dirRev:u32}`. `FileStat` includes `contentRev`, `metaRev`, name, mime, size. `BlobRef` is a capability `Cap<blob/1>` with bounded read rights; `BlobDescriptor` contains `{blob, name, mime, size}`. `DirChange` is `{dirRev:u32, seq:u32, reset:bool}`. Revisions and sequence numbers must never silently wrap; rotate epoch or refuse further writes before the numeric bound.

| Method | Arguments | Result / rights |
|---|---|---|
| `directory.list` | `cursor: Option<Cursor>, limit:u32` | Page; `list` |
| `directory.query` | `program: Program<query/1>, params, cursor, limit` | Page; `list`; receiver validates Query |
| `directory.child` | `id: NodeId` | `Cap<directory/1>`; `list`; only immediate child and inherited rights |
| `directory.openFile` | `name: Name` | `Cap<file/1>`; `read`; only immediate child |
| `directory.createFile` | `name, mime` | File cap; `create`, initial empty bytes |
| `directory.mkdir` | `name` | Directory cap; `create` |
| `directory.rename` | `id, name, expectedMetaRev` | Updated Entry; `move`; CAS |
| `directory.move` | `id, to: Cap<directory/1>, name, expectedMetaRev` | Entry; `move` source, `create` destination |
| `directory.trash` | `id, expectedMetaRev` | Trash receipt; `trash`; subtree remains recoverable |
| `directory.watch` | `{}` | `Stream<DirChange>`; `watch` |
| `directory.importBlob` | `name, mime, blob: BlobRef` | File cap; `create`; bounded blob validation |
| `file.stat` | `{}` | FileStat; `read` |
| `file.read` | `{}` | `{blob:BlobRef, stat:FileStat}`; `read` |
| `file.replace` | `blob, expectedContentRev, operationId` | FileStat; `write`; atomic compare-and-swap |
| `file.watch` | `{}` | `Stream<FileChange>`; `watch` |
| `blob.readChunk` | `offset, length` | Owned bytes; `read`; capped length |

All methods are under `/1` versioned interface IDs; abbreviated table names omit `/1`. `openFile` by name can race a rename; when an app selects a row it should use an added `directory.file({id,expectedMetaRev})` method that checks immediate membership and revision, returning the file cap or conflict. It is the preferred path in the File Browser fixture. A grant may contain write authority even when obtained through a method called `openFile`, but only if the parent has corresponding `write` rights and the method's derivation policy permits it. List does not imply read, and read does not imply write. `directory.child` similarly restricts the subgrant to the chosen subtree and original navigation root. Destination caps used in moves must be explicitly transferable within the FS service, never strings identifying arbitrary directories.

For a directory change, emit an event only after the mutation commits. A subscription coalesces invalidations; on sequence gaps reload. A pagination cursor is an opaque, short-lived service token bound to the directory resource, query fingerprint, sort order, revision and principal; on invalidation return `E_CONFLICT` or reset and start at page one. Cap memory for any server-side cursor and dispose of it on close or timeout. Use deterministic sort tie-break by node ID. Start with direct children and explicit recursive query extensions later.

## 7.3 Atomic writes, recovery and moves

A save uses a content-revision compare-and-swap. Put the new blob, update the node, update parent metadata/change counter if relevant and record the idempotency result in a single IndexedDB read-write transaction. No `await fetch(...)` or external asynchronous work inside the transaction; prepare input first. In IDB, use request callbacks or a tested transaction wrapper that does not accidentally let transactions become inactive. Report success on the transaction's `complete`, not the request's `success` event. `durability: 'strict'` is a browser hint, not a power-loss proof. Catch quota/abort errors and leave the old file intact. Implement garbage collection of unreferenced immutable blobs after commit.

```ts
async function replaceFile(grant, blob, expectedRev, opId) {
  const prepared = await prepareBlob(blob); // bounded, outside tx
  return fsWriter.transaction(['nodes','blobs','journal'], tx => {
    // Synchronous/IDB-request-driven transaction body, no remote await.
    if (tx.journal.has(opId, grant.holder))
      return tx.journal.previousResult(opId, grant.holder);
    const old = tx.nodes.get(grant.resource);
    requireLiveWrite(grant, old);
    if (old.contentRev !== expectedRev) throw conflict(old.contentRev);
    tx.blobs.put(prepared);
    const next = {...old, blobId: prepared.id, size: prepared.size,
      contentRev: old.contentRev + 1, metaRev: old.metaRev + 1};
    tx.nodes.put(next);
    tx.journal.record(opId, grant.holder, next);
    return stat(next);
  });
}
```

The transaction abstraction here is pseudocode, not synchronous IndexedDB. Implement it as a sequence of IDB requests while the transaction is active. Check that an idempotency key is scoped to method, target, principal and request digest, so it cannot replay a different write. Revocation and write commit need a defined order in the FS worker; a queued cancellation that loses the commit race cannot undo it. Notify observers only after durable completion as reported by the browser.

For move/rename, check membership, expected metadata revision, destination rights, uniqueness, and that a moved directory is not an ancestor of its target. Update both parents and the moved node in one transaction. A trash operation detaches the entry into a controlled trash root and records prior parent/name; restore checks rights and conflicts. Permanent deletion is a distinct confirmed operation. Quota checks must count all versions, trash and temporary staged blobs. Never recursively delete unknown archive paths or allow import to overwrite `/System` silently.

## 7.4 Persistence, import/export and the browser boundary

Use a stable origin for normal daily work; ask `navigator.storage.persist()` from the trusted main window if available and show the result, not a promise. Estimate storage via `navigator.storage.estimate()`, but handle quota failures as normal. OPFS can later hold large blobs; it is origin-private and not the user's ordinary desktop folder. If IDB metadata and OPFS bytes cannot share an atomic transaction, implement a journaled two-phase publish and orphan recovery, or keep the first release entirely in IDB to avoid that complexity.

Workspace archive `patchos.workspace/1` contains a manifest, node table, content-addressed blobs, inert app packages, saved logical settings and optional recovery documents. ZIP is an optional container, not a trust boundary. Validate all sizes, paths, duplicate IDs, parent graph, hashes, decompression quotas and package schemas before activation. Reject archive traversal, excessive compression ratios and unsupported versions. Import into a staging workspace and switch the active workspace pointer only after success; the original remains readable on failure. Export committed bytes and declared recovery drafts, never live grants or executable Wasm instances. File input and download use standard File/Blob APIs from a trusted user gesture; optional File System Access picker support is feature-detected, not a required browser API.

**Checkpoint.** Run a storage fixture that saves Markdown, imports an image, renames a file, moves a directory, attempts a cycle, forces a revision conflict and simulates a quota error. Reload from the same origin; export/import into a fresh workspace and compare content hashes. Test that a granted subdirectory cannot reach its parent outside the granted root.

# 8. Filesystem Query IR and document editing

## 8.1 Query/1: computation belongs beside the data

The filesystem's ordinary RPC API is the foundation. Query IR is an additional way to perform bounded, custom computations over an authorized stream of metadata. A file manager should not need to fetch thousands of entries just to decide which names match a filter. The query is not a list of predefined actions such as `findMarkdown` or `findImages`; it contains scalar expressions over a typed record, filtering, ordering and paging. Future relational operations can be added as separate dialect constructs, without granting arbitrary file access.

```js
import { query } from '@patchos/sdk';

const recentNotes = query.program('Recent notes')
  .param('search', t.string(128), '')
  .filter(({row, params}) =>
    row.field('kind').eq('file')
      .and(row.field('mime').eq('text/markdown'))
      .and(row.field('name').lower().contains(params.search.lower())))
  .orderBy(({row}) => row.field('modifiedMs'), 'desc')
  .orderBy(({row}) => row.field('id'), 'asc')
  .build();
```

The generic builder produces a pure expression DAG. Its `row` schema is `Entry` from Chapter 7. Parameter types and limits are part of the program; bind concrete values in a query request, not by recompiling source text. Extend the method's arguments to `directory.query({program, params, cursor, limit})`, where `params` is checked against the referenced program's declared schema. A query is capability-independent as an asset; the directory capability determines its scan domain at invocation. `query.program(...).param(...).filter(...).orderBy(...).build()` is the complete minimum v0.2 fluent API. Multiple filters combine with conjunction; repeated order keys are lexicographic. If no order is specified, use name and stable ID. Always append ID as a deterministic tie-break unless already present.

```text
query/1 @recent_notes
  param search: string<128>
  row: Entry
  predicate:
    %file = eq (field row kind), file
    %md = eq (field row mime), "text/markdown"
    %name = lower (field row name)
    %needle = lower (param search)
    %match = contains %name, %needle
    return and %file, (and %md, %match)
  order: field(row.modifiedMs) desc, field(row.id) asc
```

The verifier checks pure operators, record projection, parameter types, maximum expression size, string-operation costs and comparable order keys. No file content reads, dynamic directory traversal, IPC or capability creation in predicates. A query can take more than one event-loop turn because the number of entries is data-dependent. Execute in a worker with row/time slices, cancellation and bounded sorting memory. The first implementation may cap a directory at 10,000 entries and a query at that many candidates. Scan using an IDB cursor; use an index for a supported order, or collect bounded candidates and sort with a stable comparator. Use a versioned cursor to avoid silently mixing different snapshots. Return only pages of at most 100 entries. If the directory changes during a multi-transaction scan, detect revision mismatch and return conflict rather than presenting an inconsistent list. The query may not expand the grant's authorized domain.

For a metadata aggregation, reuse a separate Reduce program over a stream of authorized entries or add an explicit `directory.aggregate` interface later. Do not make `query` a universal service IR simply because it needs arithmetic. The filesystem service can optimize predicates into native index lookups where appropriate while retaining reference interpretation as a correctness oracle.

## 8.2 Documents as an object service

The Documents service provides text buffers, revisions, change sets, selections, history and a durable link to a file. A document is a working copy: several views of the same document may share one committed revision. A file remains a separate durable object. Opening a file does not create a new file; saving a document atomically replaces its backing file with compare-and-swap. Keep unsaved changes in memory and optionally write recovery drafts to a private journal. A dirty document must not be silently discarded on window close or overwritten by an external file edit.

Use UTF-8 on disk, JavaScript UTF-16 code-unit offsets in text transactions (matching CodeMirror), and explicit validation for valid ranges and surrogate pairs where applicable. Preserve line-ending policy or document the conversion. V0.2 can cap text documents at 2 MiB UTF-8 and use a persistent rope or piece table if needed; a plain string is acceptable if measured responsive. Undo/redo is an inverse change-set stack with a byte budget, not a full copy of every keystroke. Group typing into transactions; pasting is one operation. A full snapshot is appropriate on conflict, not on every keystroke.

```ts
type TextEdit = {from: number; to: number; insert: string};
type DocChange = {
  docRev: number; fileRev: number; dirty: boolean;
  origin: string; edits: TextEdit[]; reset: boolean;
};
type OpenDocument = {
  doc: Cap<'document/1'>; docRev: number; fileRev: number; dirty: boolean;
  changes: Cap<'stream/doc-change/1'>;
};
```

`TextEdit` offsets refer to the same pre-transaction document. Changes must be sorted, nonoverlapping and within bounds. Apply them atomically, in descending offset order or with a proper change-set implementation. Validate total inserted size and resulting document size before commit. On concurrent edits, reject stale `baseDocRev` and return the new revision; do not silently apply offsets to a changed document. Collaborative OT/CRDT is explicitly out of scope. Two open windows can share a document, but conflicting transactions require resynchronization.

| Method | Arguments | Result / behavior |
|---|---|---|
| `documents.open` | `file: Cap<file/1>` | `OpenDocument`; reuse or open working copy |
| `document.snapshot` | `{}` | `{text,docRev,fileRev,dirty}` |
| `document.apply` | `baseDocRev, edits, origin` | `{docRev,dirty}`; atomic edit transaction |
| `document.undo`, `.redo` | `baseDocRev` | Change result; conflict if history invalidated |
| `document.save` | `expectedFileRev, operationId` | `{fileRev,docRev,dirty}` |
| `document.saveAs` | `file: Cap<file/1>, expectedFileRev, operationId` | New binding, same working copy |
| `document.preview` | `format: 'markdown', docRev` | `{content:RichTree,docRev}` |
| `document.transform` | `program: Program<text/1>, params, baseDocRev, range` | `{docRev,dirty}` after validated edits |
| `document.watch` | `{}` | `Stream<DocChange>` |
| `document.close` | `{}` | Releases the caller's reference; no hidden save |

Save snapshots the current text and revision, performs FS replace, and records the file revision on successful commit. If typing continued while save was in flight, return `dirty:true` because the current text is newer than the saved snapshot. Distinguish clean, dirty, saving, conflict, error, read-only. An external file mutation may create a conflict with a dirty working copy; if clean, explicitly reload and notify editors. Never overwrite on conflict by default. Provide a reload/discard flow and Save As. Operation IDs are generated by the broker/SDK for each logical save; Action builders use `b.opId()` as a runtime intrinsic producing the current unique operation identifier, not a client-controlled magic string.

## 8.3 The CodeMirror adapter, concretely

Use CodeMirror 6 `EditorView`, `EditorState`, `EditorView.updateListener`, `ChangeSet`, `transaction.changes.iterChanges(...)` and `view.dispatch(...)`. These are actual library concepts, not a custom editor algorithm. Bundle the library and language extensions locally. The trusted UI adapter holds a mirror revision and an internal origin identifier; the document service holds the authoritative text.

```ts
const listener = EditorView.updateListener.of(update => {
  if (!update.docChanged || applyingRemote) return;
  // Transactions can be composed; use the aggregate update changes.
  const edits: TextEdit[] = [];
  update.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
    edits.push({from: fromA, to: toA, insert: inserted.toString()});
  });
  enqueueLocalEdits(edits, mirrorRevision);
});
```

A production implementation must manage optimistic local editing while requests are in flight. Keep the acknowledged base text, pending change set and speculative editor text; serialize transactions or compose unsent changes against the known base. Apply acknowledgements in order and update the mirror revision. External edits require rebase or explicit conflict resolution; v0.2 can freeze local mutation briefly, preserve the unsent draft and offer reload/reapply rather than implement automatic merge. Suppress echo from remote changes when dispatching them into CodeMirror. Test IME composition, selection, paste, undo, tab switching, Unicode and keyboard shortcuts. The adapter's internal request path must use the same document service and rights; no direct VFS write.

Markdown preview is a separate asynchronous request. Debounce it (e.g. 120 ms), correlate by `docRev`, and discard older results. Parse Markdown to a sanitized typed AST; disable raw HTML or convert it to text; cap tree depth and node count. A preview asset resolves relative to the document's granted base directory, not the browser origin. If a link points outside that grant, present an explicit user authorization or external navigation action. File watches invalidate local image references when bytes change.

## 8.4 Text/1: a general document transformation language

Text IR is not a Markdown parser. It is a safe, programmable way to compute text edits or annotations over a bounded text slice. Useful operations include a line/character iterator, string predicates and transforms, bounded capture spans, pure scalar computation, and output edits or decorations. The host document service owns actual buffers and commit. This keeps an editor extension from corrupting another document or holding a pointer across an edit.

```js
const trimTrailing = text.program('Trim trailing whitespace')
  .output('edits')
  .limits({maxBytes: 65536, maxLines: 4096, maxEdits: 4096})
  .run(b => {
    b.lines(({line, start, end}) => {
      const trimmed = line.trimEnd();
      b.if(line.eq(trimmed).not(), c => {
        c.replace(start, end, trimmed);
      });
    });
  })
  .build();
```

This builder's `b.lines` iterates lines in the input range excluding newline delimiters; `start` and `end` are absolute UTF-16 offsets of the line slice. `.replace` appends an edit; for `output('decorations')`, use `b.decorate(from,to,styleToken)`. `text.program(...).param(...).output(...).limits(...).run(...).build()` defines the public API. Inside the callback, generic expression operations work as in Chapter 6, plus `trimEnd`, `startsWith`, `slice`, `lengthUtf16`, and `b.lines` or `b.eachChar` with declared input limits. Use bounded scans and an allow-list of style tokens. No unrestricted regular-expression engine with catastrophic backtracking; if regex is added, use bounded or linear-time semantics. No cross-service IPC, writes, or access to text outside the supplied snapshot.

The receiver validates the IR, bounds input range length/line count, evaluates against immutable document text in a worker, validates emitted edit offsets, nonoverlap, count and total output bytes, then checks the original document revision before applying. A transform that fails leaves the document unchanged. Annotation output is ephemeral and stamped with the text revision. The same Text builder can express heading extraction, TODO marking, simple indentation or a custom highlight pass without adding per-feature switches in Documents. More complex parsers remain trusted libraries until a suitable parser IR is designed.

**Checkpoint.** Implement Query and Text reference interpreters first. Test 10,000 synthetic directory entries, stale cursors, Unicode offsets, text transformations that try to emit overlapping or oversized edits, and a document conflict while a transform is running. Then expose them through the same SDK and IR Studio.

# 9. Graphics: pixels, surfaces, brushes and frames

## 9.1 Graphics should serve real applications

The graphics service owns pixel buffers, layers, image decoding/encoding, undo transactions and presentation surfaces. Paint should not be a special case in the renderer. The image viewer, paint app, scope and future notebook plots all use surface capabilities and generic views. An app can request standard operations using ordinary RPC; arbitrary numerical computation is expressed as Brush or Frame IR. V0.2 uses Canvas 2D and typed arrays; move expensive raster tasks into a worker with OffscreenCanvas when supported. A worker implementation is optional if time-sliced main-thread rendering meets the responsiveness budget, but synchronous full-canvas computation inside an Action handler is not acceptable.

Represent an editable image as layers of premultiplied RGBA8 or explicitly specified linear floating-point pixels. Choose one canonical representation for v0.2: sRGB RGBA8 storage, non-premultiplied API color components in [0,1], trusted compositor performs source-over with documented conversion. All IR output is finite and clamped before conversion. Document rounding and color-space assumptions. Do not imply linear-light blending if the initial Canvas 2D implementation uses the browser's default color behavior. Export PNG via a trusted encoder/canvas path; never export an arbitrary executable SVG from a guest.

| Method | Arguments | Result / behavior |
|---|---|---|
| `graphics.create` | `width,height,background` | `Cap<surface/1>`; budget pixels/bytes |
| `graphics.openImage` | `blob: BlobRef` | Editable surface; decode with dimension/byte limits |
| `surface.info` | `{}` | `{width,height,rev,layers}` |
| `surface.beginStroke` | `program: Program<brush/1>, params, layer, point` | `{strokeId,rev}`; one active stroke per instance/layer |
| `surface.strokePoints` | `strokeId, points: list<Point,32>` | `{rev}`; ordered batch, bounded work |
| `surface.endStroke` | `strokeId` | `{rev}`; commit undo group |
| `surface.cancelStroke` | `strokeId` | Restore uncommitted changes; release budget |
| `surface.undo`, `.redo` | `expectedRev` | `{rev}` |
| `surface.clear` | `layer, expectedRev, color` | `{rev}`; undoable |
| `surface.addLayer`, `.removeLayer`, `.setLayer` | Typed layer arguments, revision | Layer metadata; bounded layer count |
| `surface.renderFrame` | `program: Program<frame/1>, inputs, params` | `{rev}`; stateless frame computation |
| `surface.export` | `format:'png', expectedRev` | `BlobRef`; snapshot at requested revision |
| `surface.watch` | `{}` | `Stream<SurfaceChange>`; invalidation/presentation |

`Point` is `{x:f32,y:f32,pressure:f32,timeMs:f64}`. Input coordinates are in surface pixels, finite and clipped/checked. `Color` is `{r,g,b,a:f32}`. A `SurfaceChange` includes revision and dirty rectangles; `present` grants permit display of scoped surfaces but not mutation. Use `surface.view` as an attenuating operation if the broker needs a separate presentation handle. In-flight stroke handles are local opaque tokens scoped to the surface and holder; they are not global integer indices. All mutating methods serialize per surface/layer and reject stale revision/ownership where required.

## 9.2 Brush/1: a programmable pixel kernel

A brush program computes the color/coverage contributed by a stroke stamp. The graphics host chooses a bounded affected rectangle, iterates pixels and invokes the kernel. Clients supply generic numerical operations, branches and bounded local computation; no arbitrary pixel pointers, DOM calls, texture allocation or unbounded loops. Access to a neighboring pixel, if added, uses a declared bounded footprint and an immutable read snapshot. No data race between simultaneous read/write pixels.

```js
import { brush } from '@patchos/sdk';

const softBrush = brush.program('Soft radial brush')
  .param('radius', t.f32, 12, {min:1, max:64})
  .param('opacity', t.f32, 0.8, {min:0, max:1})
  .param('color', Color, {r:0.08,g:0.28,b:0.65,a:1})
  .footprint({maxRadius:64})
  .pixel(({dx, dy, pressure, params, math}) => {
    const r2 = dx.mul(dx).add(dy.mul(dy));
    const normalized = r2.div(params.radius.mul(params.radius));
    const falloff = math.max(0, math.sub(1, normalized));
    const alpha = falloff.mul(falloff).mul(pressure)
      .mul(params.opacity).mul(params.color.field('a'));
    return math.rgba(params.color.field('r'),
      params.color.field('g'), params.color.field('b'), alpha);
  })
  .build();
```

The kernel has inputs `dx`, `dy` from the stamp center, `pressure` clamped to [0,1], parameters, and optionally destination color if explicitly declared read access. `math` provides symbolic constructors and a fixed intrinsic set (`min`, `max`, `abs`, `clamp`, `sqrt`, scalar/vector operations). `.footprint` declares a maximum radius; the service derives and enforces the actual affected rectangle from validated parameters, and clips it to the target. `.pixel` returns a source color or a typed `Skip`; the host performs the selected blend mode. A generic `blend` enum (source-over, destination-out, replace) can implement an eraser without a special eraser widget. The mode is a stroke parameter authorized by the surface, not an arbitrary function.

```text
brush/1 @soft
  context dx:f32, dy:f32, pressure:f32
  param radius:f32 [1,64], opacity:f32 [0,1], color:rgba
  %r2 = fadd (fmul dx,dx), (fmul dy,dy)
  %den = fmul radius,radius
  %n = fdiv %r2,%den
  %f = max 0, (fsub 1,%n)
  %a = fmul (fmul %f,%f), (fmul pressure,opacity)
  return rgba(color.r,color.g,color.b, fmul %a,color.a)
```

Validate operation signatures, allowed intrinsics, finite parameter constraints, static footprint, return type and maximum per-pixel work. `maxRadius:64` bounds a single stamp to at most 129×129 = 16,641 candidate pixels (using a conservative inclusive integer box). A 32-point batch must not necessarily perform 532,512 full brush evaluations in one turn: interpolate points with bounded spacing, cap generated stamps per batch, account for affected pixel count times kernel cost, and slice work or reject overload. Coalesce input instead of silently dropping a stroke end. The execution policy must explicitly bound interpolation amplification. A simple prototype can enforce 4,096 pixels per work slice and a maximum total work per stroke batch. The user sees a busy indicator or reduced input rate if necessary.

A reference interpreter evaluates one pixel; a CTK lowering maps scalar arithmetic to `mid`, emits a Wasm function or a trusted outer tile loop, and uses private fixed buffers. Compile once per program revision. Use a native Wasm loop over the affected tile instead of JS-to-Wasm calls per pixel if performance matters. Browser Canvas writes are host operations after the kernel completes. The compiled code has no import granting ambient browser authority. Differential-test output of interpreter vs Wasm on representative coordinates, colors and edge cases.

## 9.3 Frame/1: bounded rendering computation

Frame IR covers procedural drawings and custom data visualizations. It accepts a bounded input snapshot (e.g. 128 waveform values), a time and target dimensions, and produces bounded geometry. It is not a library of hardcoded charts. A sine plot, particle display and waveform all use the same line/rect/circle/polygon operations and generic expressions/iteration.

```js
const waveform = frame.program('Waveform')
  .input('samples', t.list(t.f32,128))
  .limits({maxCommands:130, maxWork:4000})
  .draw(b => {
    b.clear({r:0.04,g:0.06,b:0.09,a:1});
    const samples = b.input.field('samples');
    // Adjacent pairs of at most 128 values; runtime count is checked.
    b.pairs(samples, 128, ({a, next, i, count}) => {
      const x0 = i.toF32().mul(b.width).div(count.sub(1).toF32());
      const x1 = i.add(1).toF32().mul(b.width)
        .div(count.sub(1).toF32());
      const y0 = b.height.mul(a.clamp(-1,1).mul(-0.45).add(0.5));
      const y1 = b.height.mul(next.clamp(-1,1).mul(-0.45).add(0.5));
      b.line(x0,y0,x1,y1,{color:'#72d5c8',width:1.5});
    });
  })
  .build();
```

`frame.program(...).input(...).param(...).limits(...).draw(...).build()` supports bounded geometry emission (`clear`, `line`, `rect`, `circle`, `polyline`, `text` with bounded strings and approved font tokens), structured conditionals and bounded iteration (`b.each`, `b.pairs`). `b.pairs` executes at most `N-1` times, and only when `count>=2`, which makes the denominator safe for this program. Style color literals are parsed into finite RGBA values during validation. Runtime coordinate values are clamped or clipped and finite-checked; do not let NaNs or huge transforms escape into Canvas. The renderer applies command lists in the validated order, discards partial output on failure and limits command count and geometry complexity. No file/network access or IPC in a frame.

For live streams, do not send audio samples at audio rate through the main broker. The host audio service publishes a bounded downsampled or latest waveform snapshot (e.g. 20 Hz). A UI model subscribed to that stream may stage `surface.renderFrame` with the current data; use latest/coalesced requests and a maximum render rate. Alternatively bind a validated Frame program directly to a presentation stream using a trusted `graphics.bindFrame` method with both capabilities and explicit lifetime. Implement the simple request path first. The UI service still does not know about the scope.

## 9.4 Undo, layers and asset transfer

Group a whole brush stroke into one undo transaction. Capture old tile bytes lazily before first modification; store only affected tiles under a byte budget. `cancelStroke` restores those tiles, `endStroke` commits the undo record, subsequent redo is cleared by a new edit. Do not store a full unbounded canvas copy for each mousemove. Start with one editable layer and implement the layer API with at most 8 layers; verify actual layer memory and surface pixels against per-app quotas (a 1024×1024 RGBA8 layer is 4 MiB). Exports snapshot a committed revision and may run asynchronously. A successful PNG save returns a real blob handle for `file.replace` or `directory.importBlob` and the user can open it in an unrelated image viewer. Decode imported images with byte/dimension checks and reject unreasonably large or unsupported formats before allocating huge surfaces. Where browser decoding cannot preflight reliably, use bounded trusted metadata parsing and a conservative size policy.

**Checkpoint.** Render the radial brush, a procedural checkerboard and a waveform from builder-generated IR; change the brush's computation without touching the graphics host. Test stroke grouping, cancellation, undo/redo, clipping, oversized radius, invalid parameters, finite conversion, pixel cost and actual PNG round-trip.

# 10. Synth, Score IR and Pulse audio

## 10.1 Reuse the real Pulse workbench

The pinned Pulse workbench already contains an author API (`workbench/builder.ts` and examples), `pulse/src/model.mjs`, `verify.mjs`, `ctk.mjs`, the compiler Worker, `inspection.ts`, the audio `Player`, and a worklet. `installCTK(wire)` decodes/verifies Pulse, lowers to `mid` and emits Wasm. The workbench's inspector collects origin rows across Pulse, Mid and Wasm, memory regions, accesses, controls, static work and measurement. Preserve those pieces, but make them independent of the old single-application UI. The audio adapter becomes a service implementation; no Synth Studio-specific callback remains in UI.

The existing Pulse/1 profile is 128 mono frames, `u32`/`f32`/`bool`, named memory regions, bounded calls/repeats and fixed memory. Its verifier and backend are the authoritative implementation for this experiment. The pinned workbench's compiler path and preset checks exist in source; rerun them in the new repository. Do not assume every source feature from the older design docs is implemented in the current checkout. Keep the reference decoder, type/effect rules and actual provenance patch or an updated, tested CTK pin.

## 10.2 Public synth and audio interfaces

| Method | Arguments | Result / behavior |
|---|---|---|
| `synth.create` | `{name}` | `Cap<instrument/1>` plus status stream |
| `instrument.play` | `score:Program<score/1>, scoreParams, effect:Program<pulse/1>, controls, bpm` | `{revision,playing}` after audio-ready acknowledgement |
| `instrument.stop` | `{}` | `{revision,playing:false}`; cancel pending start |
| `instrument.setParam` | `name,value,revision` | Ack; finite validated runtime control |
| `instrument.watch` | `{}` | `Stream<InstrumentStatus>` |
| `audio.enable` | `{}` | Trusted user-mediated audio unlock; no synth fake activation |
| `audio.install` | `program:Program<pulse/1>, controls, initial` | `Cap<processor/1>`; verify and compile off audio thread |
| `audio.createVoice` | `{source:PhraseOrBlob, processor:Cap<processor/1>}` | `Cap<voice/1>`; stage node and await ready |
| `voice.start`, `.stop` | `{}` | Ack; transport and revision managed by host |
| `voice.setParam` | `name,value,revision` | Validate authorized control slot; bounded update |
| `voice.watch` | `{}` | `Stream<AudioSnapshot>`; rate-limited stats and waveform |

`InstrumentStatus` includes `{revision:u32,playing:bool,pending:bool,error:Option<ErrorRecord>}` and optional scoped visualization stream metadata. `AudioSnapshot` includes the active revision, block count, invalid/trap/clip counters, peak/RMS and a bounded waveform list. `synth.create` returns `{instrument, status}`; for the flagship app also expose an authorized `instrument.scope({})` returning `Stream<AudioSnapshot>`; no audio capture is ambient. A synth service that calls Audio has its own attenuated service grant. It charges the originating application account, not a global unbounded synth budget. A score's output never grants additional authority.

Use a shared AudioContext for the workstation where practical rather than one per app; own nodes by voice, with explicit teardown. The browser activation gate is trusted shell UI. The initial phrase transport may use a pre-rendered bounded buffer and a looping `AudioBufferSourceNode` plus Pulse effect, as in the existing workbench. Stop cancels the pending generation; a late compiled voice is disposed instead of restarting audio. The ready acknowledgement corresponds to the actual loaded revision, not a button's optimistic state. Phase/voice scheduling and live MIDI can come later. For a real-time interactive instrument, define a separate event-buffer ABI and admission control before extending Pulse.

## 10.3 Score/1: computation over musical time

Score IR is a small program that generates a bounded note plan. It has arithmetic, finite arrays, conditionals, bounded repeats, optional deterministic seeded randomness, and a typed `emitNote` effect. It is not an instruction named `playBass`. It does not call audio directly, open files, or run indefinitely. It returns a plan of notes/rests with sample-independent musical ticks. The synth host converts validated plan and tempo into a bounded buffer. This reuses the current phrase renderer without making musical patterns a fixed menu.

```js
import { score } from '@patchos/sdk';

const arpeggio = score.program('Generated arpeggio')
  .param('root', t.u32, 48, {min:24,max:84})
  .param('steps', t.u32, 16, {min:1,max:32})
  .param('accent', t.f32, 0.8, {min:0,max:1})
  .ticksPerBeat(480)
  .limits({maxTicks:7680,maxNotes:32,maxWork:2000})
  .generate(b => {
    const intervals = b.array(t.u32,[0,7,12,15]);
    b.repeat(b.params.steps, 32, (c,i) => {
      const pitch = c.params.root.add(intervals.atProven(i.and(3)));
      c.if(i.and(7).eq(7).not(), d => {
        d.emitNote({tick:i.mul(240), duration:180, midi:pitch,
          velocity:c.choose(i.and(3).eq(0),c.params.accent,0.45),
          wave:'triangle'});
      });
    });
  })
  .build();
```

`score.program(...).param(...).ticksPerBeat(...).limits(...).generate(...).build()` accepts bounded array literals (`atProven` requires a static proof), structured `repeat(count,max,callback)`, `choose`, `if`, arithmetic and `emitNote`. `root+15<=99` and `steps<=32` must be proved or checked against the note contract. Notes require MIDI 0..127, finite velocity 0..1, start and duration within the declared tick horizon, and a supported waveform enum. The builder may expose pure time and scale helpers implemented as macros over the core operations. If `.seededRandom` is added, define a deterministic integer PRNG, bound its state and include the seed in the program parameters. No ambient randomness in deterministic replay mode.

The receiver validates work, array indexing, emission count and numeric ranges. Materialize the note list, check overlapping-note policy (monophonic in first release, either reject overlaps or specify a deterministic mixing rule), sort by tick, compute duration from actual tempo/sample rate, cap total phrase samples (e.g. 60 seconds initially), and render off the audio rendering thread. The synth service may assemble Pulse modules through a trusted builder, for example combining an effect template with a generated control graph. Whether a Pulse module originated from a user's bundle or a synth lowering, Audio independently validates it. Do not pass a supposedly trusted Wasm module from an app to the worklet.

## 10.4 The fluent Pulse author API and cross-dialect packages

The existing workbench's actual syntax is already a good model. For example, the pinned `Gain` example uses `pulse.program`, `.param(...slider...default...)` and `.process` with symbolic sample values. Preserve that fluent style. A package integration shim should call the existing author's `finish()` and embed its generated Pulse wire plus separately validated control/initialization metadata. The following shows the intended adaptation, not a claim that the exact `pulse.program(...).build()` method already exists upstream:

```js
// New SDK wrapper around the existing author()/finish() builder.
const effect = pulse.build(p => {
  p.program('Low-pass')
    .param('tone', q => q.slider(0.01,1).default(0.18)
      .runtime().doc('Smoothing coefficient'))
    .state('last', s => s.f32())
    .process(({input,output,params,state}) => {
      const y = state.last.read().mix(input.read(), params.tone);
      state.last.write(y);
      output.write(y);
    });
});
```

This shim returns a `ProgramAsset<pulse/1>`; use the actual reference `author` API to implement it, adapting metadata carefully. The existing builder also provides `.component`, `.use`, `.fragment`, `.block`, `.repeat(...).initial(...).body(...)` and symbolic branches. Reuse those rather than create another DSP source language. Keep compile-time parameters separate from runtime controls; a change in buffer length or program structure needs revalidation, while a runtime control writes a verified slot at block boundaries.

```js
const energy = pulse.build(p => {
  p.program('Block energy').block(({input,output,repeat,f32}) => {
    const sum = repeat(128).initial(f32(0)).body(({index,acc}) => {
      const x = input.read(index);
      return acc.add(x.mul(x));
    });
    const mean = sum.div(128);
    repeat(128).each(({index}) => output.write(index, mean));
  });
});
```

This is ordinary computation over an audio batch, not a fixed RMS helper. The worklet checks the real render quantum and negotiated ABI. The first version supports 128-frame mono blocks; if the host presents another size, use a defined adapter or silence with a diagnostic, rather than assume buffer length. Per-invocation work is an abstract bound, not hard real-time WCET. Admission limits, measured offline performance, bounded parameter updates and output finite/clipping handling are required. Compilation and node construction must not run inside the real-time `process()` callback. Monitor xruns or callback faults where observable; do not infer hard scheduling guarantees from browser timers.

**Checkpoint.** Port the existing workbench through the new `audio/1` service, compare the Pulse interpreter and compiled output across presets, and exercise revisioned Play/Stop/SetParam via an installed Action model. A UI test should show that a generic grid and button invoke these methods without any musical behavior in the renderer.

# 11. Telemetry, workflow and hypertext services

## 11.1 Reduce/1: programmable observation

The System Inspector should measure the actual system, not animate a fabricated activity graph. The broker publishes typed events after admission, dispatch, reply, rejection, cancellation and commit. Services publish lifecycle, validation, resource and fault events. A telemetry grant defines the events a principal may observe: an application usually sees its own account; a trusted user-approved inspector may see broader system metadata. Redact payloads, file contents and capability tokens by default. Observation is a capability, not a global debug flag.

```ts
type SystemEvent = {
  kind: EventKind; service: string; method: string;
  account: string; trace: string; parent: string | null;
  timeMs: number; elapsedMs: number; bytes: number;
  outcome: 'ok' | 'error' | 'cancelled' | 'pending';
};
```

Cap the trace ring (e.g. 4,096 events), retain a monotone sequence and report dropped entries. For statistics, install a Reduce program. It is a bounded, event-driven state machine: typed records, scalar/array computation, private persistent state, a pure snapshot expression and no general IPC. The service controls event delivery and only supplies authorized fields.

```js
import { reduce } from '@patchos/sdk';

const traffic = reduce.program('IPC traffic')
  .event(SystemEvent)
  .state({calls:t.u32, failed:t.u32, bytes:t.u32},
         {calls:0,failed:0,bytes:0})
  .onEvent(b => {
    b.if(b.event.field('kind').eq('ipc.reply'), c => {
      c.set('calls', c.get('calls').satAdd(1));
      c.set('bytes', c.get('bytes').satAdd(c.event.field('bytes')));
      c.if(c.event.field('outcome').eq('error'), d => {
        d.set('failed', d.get('failed').satAdd(1));
      });
    });
  })
  .snapshot(b => ({calls:b.get('calls'), failed:b.get('failed'),
                  bytes:b.get('bytes')}))
  .limits({maxWork:100,maxStateBytes:64})
  .build();
```

`satAdd` is unsigned saturating addition, explicitly different from wrapping `add`. The authoring API is `.event`, `.state`, `.onEvent`, `.snapshot`, `.limits`, `.build`, plus typed records and bounded numeric/array operations. `.snapshot` is pure and has a derived output schema. It cannot mutate state. An optional histogram uses a bounded array region and an index proven in bounds, exactly the technique used by Pulse. A `merge` entry may be added for per-worker reducers only when the merge algebra and semantics are defined; do not assume arbitrary state machines are associative.

| Method | Contract |
|---|---|
| `telemetry.install({program,scope})` | Validate Reduce, bind allowed event stream, return `{reducer, snapshots}` |
| `reducer.snapshot({})` | Typed result matching the program's snapshot schema |
| `reducer.reset({})` | Reset private state at event boundary |
| `reducer.close({})` | Remove hook and release state |
| `telemetry.trace({cursor,limit})` | Authorized bounded trace page, sequence/loss metadata |

Snapshots are coalesced at a configured rate, e.g. 5 Hz. Suppress instrumentation of telemetry's own delivery path or tag it and exclude it by policy to avoid recursive feedback. Count verifier resource units, actual worker execution observations, and wall-clock latency separately. CPU time and hard real-time guarantees cannot be inferred from a wall-clock timer. The reducer's work and state are charged to its installing account.

## 11.2 Pipe/1: a native structured shell

PatchOS does not need POSIX processes, pipes of bytes, or a pretend `bash`. It needs a useful command environment for structured service operations. Pipe IR is a typed, resumable pipeline over finite pages and records. It uses ordinary RPC for effects, and pure scalar expressions or independently validated subprograms for filtering and mapping. A command can take multiple turns; cancellation and bounded resource usage are mandatory. A finite loop bound per Action segment does not imply a whole file search must fit in one event turn.

```js
import { pipe } from '@patchos/sdk';

const largeImages = pipe.program('Large image files')
  .import('dir', t.cap('directory/1'), ['list'])
  .from(p => p.pages('dir', 'list', {limit:100}))
  .filter(r => r.field('mime').startsWith('image/'))
  .filter(r => r.field('size').gt(1024*1024))
  .map(r => ({name:r.field('name'), bytes:r.field('size')}))
  .take(20)
  .collect({max:20})
  .limits({maxRows:10000,maxRequests:100,maxBytes:65536})
  .build();
```

`pages(alias, method, args)` is valid only for a registered paginated method whose schema describes the cursor field and page items; it follows the cursor until exhausted, bounded or cancelled. `filter`, `map`, `take`, `collect` are ordinary typed stream operations. `map` may construct bounded records; it may not forge resources. For effectful operations introduce `.call(alias, method, row => args, {concurrency:1,onError:'stop'})`, which produces result records and declares a bounded number of requests. Mutating pipelines require explicit permission and preview/confirmation for bulk changes. No implicit authority escalation through a method name derived from user data. The receiver statically validates types, source schemas, capabilities and bounds, and enforces limits dynamically across pages and steps. A pipeline reports partial progress and terminal outcome; it does not pretend to be atomic across services.

A workflow worker owns a cursor, stage position, cancellation state and bounded result buffer. Process a page or a fixed step budget, yield, and resume. No recursion or unbounded `while` in v0.2. A program may finish because its row/request/byte limit is reached; the result must explicitly state truncation, not imply the entire dataset was processed. Provide `workflow.run({program,bindings}) -> {job,results}`, `job.cancel({})`, `job.status({})`, and a typed results stream. Bindings are attenuated capabilities declared by the program's import schema. They are supplied explicitly by the invoking app; a pipeline never receives the broker's global capability table.

The terminal can accept a small textual language, parsed by a trusted front end into the same Pipe IR. Example:

```text
ls | where mime startsWith "image/" | where size > 1048576 | take 20
```

`ls` is a source with a directory capability; `where` and `take` are compiler syntax, not hardcoded renderer actions. Add `cat`, `open`, `mkdir`, `mv`, `cp`, `write`, `help`, `jobs`, `cancel` incrementally by mapping them to the documented interfaces. The textual grammar is intentionally limited: quoted literals, typed fields, comparisons, pipes and a small set of registered source/sink names. No OS command execution, JS evaluation, shell substitution, arbitrary network URLs or hidden root access. To run an interactive typed command, expose `workflow.parseAndRun({source,bindings})` which parses, returns diagnostic or calls the same verified pipeline runner. Show emitted IR in the terminal's Inspect action. Autocomplete comes from the public command/interface registry, not a table in UI. Destructive commands require explicit confirmation through the trusted dialog service or an already confirmed scoped authorization.

## 11.3 Hypertext: a browser that respects the host browser

Build the Browser app on a generic Hypertext service. The logical URL scheme is `patch://workspace/...`, `patch://help/...`, `patch://apps/...`, `patch://programs/...` and optionally `https://...`. These are application resource identifiers, not registered operating-system protocols. A local resource is resolved from a supplied directory grant or a trusted built-in help catalogue. Do not let a string beginning with `patch://workspace` imply global read access. Resolve each component against the authorized root, reject traversal outside the grant, normalize encoding exactly once, and mint only scoped resource handles.

```ts
type Page = {
  location: string; title: string; content: RichTree;
  kind: 'local' | 'help' | 'external-link' | 'reader';
};
```

`hypertext.open({location, root:Cap<directory/1>, base:Option<string>}) -> Page` handles local Markdown, safe text, supported images and help. `base` is a previously resolved location within the same root or a valid absolute logical URI; revalidate it, do not trust it as authority. Navigation history and bookmarks are app state, not a hypertext-service singleton. A `Page` contains bounded rich-text nodes or typed image presentation handles. The renderer never executes scripts from a local HTML file. Treat raw HTML as text or sanitize to the allowed RichTree vocabulary. Internal links dispatch generic `link` events with `{location}`. A local image link can open the registered image app through `registry.open` when granted a file; provide an explicit `hypertext.resolveFile` method for that conversion.

An optional `network/1` service can fetch CORS-permitted HTTPS resources with explicit origin/method grants, byte and time limits, credentials omitted by default, and redirect policy that does not widen authority. Parse reader content into RichTree; never inject remote scripts or use fetched HTML as the application shell. Some URLs cannot be read or framed due to CORS, `frame-ancestors`, `X-Frame-Options`, browser permission policies or network conditions. Do not try to bypass these protections. An optional remote iframe adapter should be explicitly sandboxed, have no broker bridge, and never combine same-origin and script permissions for untrusted same-origin content. The default portable build simply returns an `external-link` page with a user-mediated `dialogs.openExternal({url})` action, allowing only approved schemes and a trusted click. Browser top-level navigation/popup policy still applies. No promise of a general-purpose browser engine inside PatchOS.

**Checkpoint.** Run a custom reducer on real IPC events and verify its snapshot against the event log within the same observation interval. Run a pipeline over the filesystem and cancel it halfway. Navigate a local Markdown link and relative image; test blocked traversal and unavailable external embedding.

# 12. Building complete applications in JavaScript

## 12.1 A note about the listings

The following are implementation fixtures for the SDK, not new privileged application hooks. They use the proposed builder methods defined in Chapters 4-11. Each listing is ordinary JS executed during authoring; builder callbacks construct the appropriate IR. Application-local helper functions execute at build time and can be reused across packages. Where a listing omits routine secondary handlers (e.g. a confirmation dialog), the omitted behavior is explicitly required by the corresponding acceptance table. It is preferable to implement these fixtures as checked JavaScript modules with TypeScript declaration files and unit tests before building polished demos.

Some common definitions are imported from `@patchos/contracts` rather than redeclaring them inconsistently: `Entry`, `FileStat`, `DocChange`, `OpenDocument`, `RichTree`, `Page`, `Point`, `Color`, `PointerBatch`, `AudioSnapshot`, `InstrumentStatus`, `SystemEvent`, `PipelineEvent`, and `t`. `PointerBatch` is `{gesture:text<64>,seq:u32,phase:enum(start,move,end,cancel),points:list<Point,32>}`. A host adapter emits this payload for the generic `stroke` event. `v.ifSome(option, value => node, () => emptyNode)` builds a typed conditional subtree. `v.choose` and `b.choose` are pure conditional expressions. The empty node is `v.text(key,'')`. Bounded list expressions also support `.append(value,max)`, `.dropLast()`, `.last() -> Option<T>`; reject overflow (or explicitly choose `.takeLast(n)` when a rolling history is intended). These are part of the general expression fragment, not app-specific methods. `.gt` and `.toF32` are typed comparisons/conversions; `math.sub`, `.clamp`, `satAdd`, `startsWith` and `trimEnd` use their dialect's declared semantics.

All examples use the exact same `app`, `ui`, `act`, and contract registry. No app contains a raw `onClick={() => service.doSomething()}` in the DOM. The host may use native event callbacks only to forward generic typed events.

## 12.2 Files: a functional file manager

The core model uses a root directory grant and a current directory capability. Rows are metadata, not capabilities. Clicking a folder requests its child capability, clicking a file requests a file capability with the row's identity/revision, and the registry opens it with an associated app. Search is a Query program with a runtime parameter. The application does not call IndexedDB, render a privileged filesystem widget, or know how the service stores nodes.

```js
import { app, ui, act, query, t } from '@patchos/sdk';
import { Entry, DirChange } from '@patchos/contracts';

const search = query.program('Name filter')
  .param('needle',t.string(128),'')
  .filter(({row,params}) => row.field('name').lower()
    .contains(params.needle.lower()))
  .orderBy(({row}) => row.field('name'),'asc').build();

const Dir = t.cap('directory/1');
const rowArg = t.record({entry:Entry});
const textArg = t.record({value:t.string(128)});
const refresh = b => b.ifSome(b.get('dir'), (c,dir) => {
  c.set('busy',true);
  c.request(dir,'query',{
    program:c.program('search'),params:{needle:c.get('needle')},
    cursor:null,limit:100
  },{ok:'listed',error:'failed',latest:'list'});
});
const watchDir = b => b.ifSome(b.get('dir'), (c,dir) => {
  c.unsubscribe('directory');
  c.request(dir,'watch',{}, {
    ok:'watched',error:'failed',latest:'watch'
  });
});
const setDir = (b,dir) => {
  b.set('dir',b.some(dir));
  b.set('selected',null);
  b.set('next',null);
  watchDir(b); refresh(b);
};

const model = ui.model('files')
  .state({dir:t.option(Dir),needle:t.string(128),
    rows:t.list(Entry,100),selected:t.option(Entry),
    next:t.option(t.cursor),busy:t.bool,status:t.string(256)},
    {dir:null,needle:'',rows:[],selected:null,next:null,
     busy:false,status:''})
  .on('mount',act.event(t.unit).run(b => setDir(b,b.cap('home'))))
  .on('refresh',act.event(t.unit).run(refresh))
  .on('search',act.event(textArg).run(b => {
    b.set('needle',b.event.field('value')); refresh(b);
  }))
  .on('listed',act.reply('directory/1','query',t.unit).run(b => {
    b.set('rows',b.event.field('result').field('items'));
    b.set('next',b.event.field('result').field('next'));
    b.set('selected',null); b.set('busy',false); b.set('status','');
  }))
  .on('watched',act.reply('directory/1','watch',t.unit).run(b => {
    b.subscribe(b.event.field('result'),{key:'directory',handler:'changed'});
  }))
  .on('changed',act.signal(DirChange).run(refresh))
  .on('select',act.event(rowArg).run(b => {
    b.set('selected',b.some(b.event.field('entry')));
  }))
  .on('open',act.event(rowArg).run(b => {
    const row = b.event.field('entry');
    b.ifSome(b.get('dir'),(c,dir) => {
      c.if(row.field('kind').eq('directory'), d => {
        d.request(dir,'child',{id:row.field('id')},
          {ok:'entered',error:'failed',latest:'nav'});
      }, d => {
        d.request(dir,'file',{id:row.field('id'),
          expectedMetaRev:row.field('metaRev')},
          {ok:'fileOpened',error:'failed',latest:'nav'});
      });
    });
  }))
  .on('entered',act.reply('directory/1','child',t.unit).run(b => {
    setDir(b,b.event.field('result'));
  }))
  .on('fileOpened',act.reply('directory/1','file',t.unit).run(b => {
    b.request(b.cap('registry'),'open',{file:b.event.field('result')},
      {ok:'launched',error:'failed'});
  }))
  .on('launched',act.reply('registry/1','open',t.unit).run(b => {
    b.set('status','Opened');
  }))
  .on('failed',act.failure(t.unit).run(b => {
    b.set('busy',false); b.set('status',b.event.field('error').field('message'));
  }))
  .view(v => v.column('root',{gap:8,pad:10},[
    v.row('toolbar',{gap:8},[
      v.button('reload','Refresh').on('click','refresh'),
      v.input('search',v.get('needle'),{label:'Search',max:128})
        .on('change','search')
    ]),
    v.list('rows',v.get('rows'),{max:100,keyBy:'id',
      item:r => v.row('entry',{gap:8},[
        v.button('open',r.field('name')).on('click','open',{entry:r}),
        v.text('kind',r.field('kind')),
        v.text('size',r.field('size').formatInt()),
        v.button('select','Select').on('click','select',{entry:r})
      ])}),
    v.text('status',v.choose(v.get('busy'),'Loading…',v.get('status')))
  ]));

export default app('org.patchos.files').title('Files').version('1.0.0')
  .require('home',{iface:'directory/1',source:'picker:directory',
    rights:['list','read','write','create','move','trash','watch']})
  .require('registry',{iface:'registry/1',source:'builtin:registry',rights:['open']})
  .require('dialogs',{iface:'dialogs/1',source:'builtin:dialogs',
    rights:['prompt','confirm','import','export']})
  .program('search',search)
  .window('main',{title:'Files',width:780,height:540})
  .ui('main',model).build();
```

**Listing 12.1.** The core navigation and search fixture. It is deliberately not a complete shipping file manager; extend it with the following public operations, and make them acceptance tests. Do not extend `ui.service` to get them working. A directory change can invalidate a query; on `E_CONFLICT`, retry once using a new snapshot, then show a refresh action rather than an unbounded retry loop. A production implementation also clears a stale list immediately when navigating to a different directory and releases no-longer-needed child grants.

| Required toolbar operation | Application action graph |
|---|---|
| Up / Back / Forward | Maintain bounded stack of scoped directory grants or request a `directory.parent` inside the root; rebind watch, load page one |
| Next page | Send same Query + parameters with `next`; on reply replace or append within page limit |
| New folder | Prompt name; `mkdir`; refresh on success |
| New Markdown file | Prompt name; `createFile` with MIME; registry opens returned grant |
| Rename | Selected Entry + prompt; `rename(id,name,expectedMetaRev)`; handle collision |
| Move | Pick destination directory; `move(id,to,name,expectedMetaRev)`; handle conflict/cycle |
| Trash and restore | Confirm selected entry; `trash`; display receipt and use scoped Trash UI to restore |
| Import | Trusted file picker; bounded blob; `importBlob`; refresh |
| Export | `directory.file` -> `file.read` -> `dialogs.export`; release temporary blob |
| Open with | Registry lists accepted apps; selected app passed to `openWith` |

A prompt flow needs a typed capture, for example:

```js
const RenameCapture = t.record({entry:Entry,dir:Dir});
const rename = act.event(t.unit).run(b => {
  b.ifSome(b.get('dir'),(c,dir) => {
    c.ifSome(c.get('selected'),(d,entry) => {
      d.request(d.cap('dialogs'),'prompt',{
        title:'Rename',label:'Name',initial:entry.field('name'),max:255
      },{ok:'nameEntered',error:'renameDialogFailed',capture:{entry,dir}});
    });
  });
});
const nameEntered = act.reply('dialogs/1','prompt',RenameCapture).run(b => {
  b.ifSome(b.event.field('result'),(c,name) => {
    const cap = c.event.field('capture');
    const entry = cap.field('entry');
    c.request(cap.field('dir'),'rename',{
      id:entry.field('id'),name,expectedMetaRev:entry.field('metaRev')
    },{ok:'renamed',error:'failed'});
  });
});
```

Register `renameDialogFailed` as `act.failure(RenameCapture)`, `renamed` as `act.reply('directory/1','rename',t.unit)` with `refresh`, and a generic Rename button. This shows why capturing the selected resource at issuance matters: the user may navigate while the prompt is open. The captured grant is live and scoped, and the metadata CAS prevents renaming a stale row. The service never trusts a mutable selected-row index.

## 12.3 Markdown: a real text editor and preview

The Markdown application receives a file grant as a launch argument. Documents owns text and save semantics; the generic editor adapter provides actual editing. The app owns toolbar, preview, autosave policy, error state and selected transformations. The Trim program from Chapter 8 is an ordinary bundled Text asset. No Markdown-specific UI widget is needed.

```js
import { app, ui, act, t } from '@patchos/sdk';
import { DocChange, RichTree } from '@patchos/contracts';
import { trimTrailing } from './text-programs.js';

const Doc = t.cap('document/1');
const renderPreview = b => b.ifSome(b.get('doc'),(c,doc) => {
  c.request(doc,'preview',{format:'markdown',docRev:c.get('docRev')},
    {ok:'previewed',error:'failed',latest:'preview'});
});
const save = b => b.ifSome(b.get('doc'),(c,doc) => {
  c.set('saving',true);
  c.request(doc,'save',{expectedFileRev:c.get('fileRev'),operationId:c.opId()},
    {ok:'saved',error:'saveFailed'});
});

const model = ui.model('markdown')
  .state({doc:t.option(Doc),docRev:t.u32,fileRev:t.u32,
    dirty:t.bool,saving:t.bool,saveBlocked:t.bool,preview:RichTree,status:t.string(256)},
    {doc:null,docRev:0,fileRev:0,dirty:false,saving:false,saveBlocked:false,
     preview:{kind:'document',children:[]},status:'Opening…'})
  .on('mount',act.event(t.unit).run(b => {
    b.request(b.cap('documents'),'open',{file:b.input.field('file')},
      {ok:'opened',error:'failed'});
  }))
  .on('opened',act.reply('documents/1','open',t.unit).run(b => {
    const r=b.event.field('result');
    b.set('doc',b.some(r.field('doc')));
    b.set('docRev',r.field('docRev')); b.set('fileRev',r.field('fileRev'));
    b.set('dirty',r.field('dirty')); b.set('status','Ready');
    b.subscribe(r.field('changes'),{key:'changes',handler:'changed'});
    renderPreview(b);
  }))
  .on('changed',act.signal(DocChange).run(b => {
    const c=b.event.field('value');
    b.set('docRev',c.field('docRev')); b.set('fileRev',c.field('fileRev'));
    b.set('dirty',c.field('dirty'));
    b.timer({key:'preview',delayMs:120,handler:'preview'});
    b.if(c.field('dirty').and(b.get('saveBlocked').not()), x => {
      x.timer({key:'autosave',delayMs:1000,handler:'autosave'});
    });
  }))
  .on('preview',act.event(t.unit).run(renderPreview))
  .on('previewed',act.reply('document/1','preview',t.unit).run(b => {
    const r=b.event.field('result');
    b.if(r.field('docRev').eq(b.get('docRev')),c => {
      c.set('preview',r.field('content'));
    });
  }))
  .on('save',act.event(t.unit).run(b => {
    b.if(b.get('saving').not().and(b.get('saveBlocked').not()),save);
  }))
  .on('autosave',act.event(t.unit).run(b => {
    b.if(b.get('dirty').and(b.get('saving').not()).and(b.get('saveBlocked').not()),save);
  }))
  .on('saved',act.reply('document/1','save',t.unit).run(b => {
    const r=b.event.field('result');
    b.set('fileRev',r.field('fileRev')); b.set('saving',false);
    // Dirty is authoritative in DocChange; do not erase newer edits.
    b.set('status','Saved revision');
  }))
  .on('trim',act.event(t.unit).run(b => {
    b.ifSome(b.get('doc'),(c,doc) => {
      c.request(doc,'transform',{program:c.program('trim'),params:{},
        baseDocRev:c.get('docRev'),range:{kind:'whole'}},
        {ok:'transformed',error:'failed'});
    });
  }))
  .on('transformed',act.reply('document/1','transform',t.unit)
    .run(b => b.set('status','Transformed')))
  .on('saveFailed',act.failure(t.unit).run(b => {
    b.set('saving',false); b.set('saveBlocked',true); b.cancelTimer('autosave');
    b.set('status',b.event.field('error').field('message'));
  }))
  .on('failed',act.failure(t.unit).run(b => {
    b.set('status',b.event.field('error').field('message'));
  }))
  .view(v => v.column('root',{gap:6},[
    v.row('tools',{gap:8},[
      v.button('save','Save',{disabled:v.get('saving').or(v.get('saveBlocked'))}).on('click','save'),
      v.button('trim','Trim trailing whitespace').on('click','trim'),
      v.text('dirty',v.choose(v.get('dirty'),'Modified','Clean')),
      v.text('status',v.get('status'))
    ]),
    v.ifSome(v.get('doc'),doc => v.split('split',{
      orientation:'horizontal',fraction:0.5,grow:1
    },[
      v.editor('edit',doc,{mode:'markdown',wrap:true}),
      v.scroll('preview',{},[v.richText('content',v.get('preview'),{})])
    ]),() => v.text('waiting','No document'))
  ]));

export default app('org.patchos.markdown').title('Markdown').version('1.0.0')
  .input(t.record({file:t.cap('file/1')})).opens(['text/markdown','text/plain'])
  .require('documents',{iface:'documents/1',source:'builtin:documents',rights:['open']})
  .program('trim',trimTrailing)
  .window('main',{title:'Markdown',width:900,height:650})
  .ui('main',model).build();
```

**Listing 12.2.** The editing, preview, transform and save fixture. The implementation must add a Save As flow, undo/redo commands, title/filename, a conflict-specific state with suspended autosave, and a close-request handler. The recovery flow explicitly clears `saveBlocked` after the user resolves the error or conflict; the example intentionally disables further automatic writes until then. `document.transform.range` is a tagged union (`whole` or `slice{from,to}`), and the receiver enforces the Text program's input limit; a whole-document request on an oversized document returns `E_QUOTA`, not a truncated edit. `DocChange` notifications must include save-state changes so the dirty indicator reflects the authoritative latest revision. On save success, if newer edits remain dirty, re-arm autosave once using the latest acknowledged file revision; after conflict, require an explicit resolution rather than retry. The adapter does not lose IME text or pending changes when the preview rerenders. Link activation opens a local resource via Hypertext/Registry using a scoped base grant; the preview itself never executes embedded code.

For an executable notebook later, code fences remain inert by default. Explicit Run builds or loads a named program and asks its service to validate/install it with user-approved capabilities. The Markdown parser must never turn a fenced code block into a host script. That permits documents containing both explanation and executable, inspectable service computation without creating an arbitrary HTML scripting surface.

## 12.4 Paint: real strokes and a programmable brush

There are two design problems: pixel work must execute beside the surface, and gesture sequencing must not depend on waiting for a slow IPC reply. The UI surface adapter emits generic ordered `PointerBatch` events. Implement a convenience RPC `surface.stroke({gesture,seq,phase,points,program,params,layer})` on top of the begin/points/end/cancel protocol from Chapter 9. Its per-surface queue maps `(holder,gesture)` to a stroke, checks sequence and phase, runs the chosen Brush program, and returns `{rev}`. It validates that program/parameters/layer stay fixed for an active gesture, rejects unexpected sequence gaps, and closes or cancels the gesture on failure. This is a general drawing interface for any program using a surface, not a Paint-specific message. Host capture loss guarantees a cancel event or service timeout. The app does not need to hold a new stroke ID before sending the next batch. Serialize mutations per surface; do not use `latest` for stroke requests because dropping the end would leak an undo transaction.

```js
import { app, ui, act, t } from '@patchos/sdk';
import { PointerBatch, Color } from '@patchos/contracts';
import { softBrush } from './brushes.js';

const Surface=t.cap('surface/1');
const numberEvent=t.record({value:t.f32});
const paint=ui.model('paint')
  .state({surface:t.option(Surface),rev:t.u32,radius:t.f32,
    opacity:t.f32,color:Color,filename:t.string(128),status:t.string(256)},
    {surface:null,rev:0,radius:12,opacity:0.8,
     color:{r:0.08,g:0.28,b:0.65,a:1},filename:'drawing.png',status:''})
  .on('mount',act.event(t.unit).run(b => {
    b.request(b.cap('graphics'),'create',{
      width:1024,height:768,background:{r:1,g:1,b:1,a:1}
    },{ok:'created',error:'failed'});
  }))
  .on('created',act.reply('graphics/1','create',t.unit).run(b => {
    b.set('surface',b.some(b.event.field('result')));
  }))
  .on('radius',act.event(numberEvent).run(b => b.set('radius',b.event.field('value'))))
  .on('opacity',act.event(numberEvent).run(b => b.set('opacity',b.event.field('value'))))
  .on('filename',act.event(t.record({value:t.string(128)}))
    .run(b => b.set('filename',b.event.field('value'))))
  .on('stroke',act.event(PointerBatch).run(b => {
    b.ifSome(b.get('surface'),(c,surface) => {
      const e=c.event;
      c.request(surface,'stroke',{
        gesture:e.field('gesture'),seq:e.field('seq'),phase:e.field('phase'),
        points:e.field('points'),program:c.program('soft'),layer:'base',
        params:{radius:c.get('radius'),opacity:c.get('opacity'),color:c.get('color')}
      },{ok:'stroked',error:'failed'});
    });
  }))
  .on('stroked',act.reply('surface/1','stroke',t.unit).run(b => {
    const r=b.event.field('result').field('rev');
    b.if(r.gt(b.get('rev')),c => c.set('rev',r));
  }))
  .on('undo',act.event(t.unit).run(b => {
    b.ifSome(b.get('surface'),(c,surface) => c.request(surface,'undo',
      {expectedRev:c.get('rev')},{ok:'undone',error:'failed'}));
  }))
  .on('undone',act.reply('surface/1','undo',t.unit).run(b => {
    b.set('rev',b.event.field('result').field('rev'));
  }))
  .on('export',act.event(t.unit).run(b => {
    b.ifSome(b.get('surface'),(c,surface) => c.request(surface,'export',
      {format:'png',expectedRev:c.get('rev')},{ok:'png',error:'exportFailed',
        capture:{name:c.get('filename')}}));
  }))
  .on('png',act.reply('surface/1','export',t.record({name:t.string(128)}))
    .run(b => b.request(b.cap('folder'),'importBlob',{
      name:b.event.field('capture').field('name'),mime:'image/png',
      blob:b.event.field('result')
    },{ok:'written',error:'failed'})))
  .on('written',act.reply('directory/1','importBlob',t.unit).run(b => {
    b.set('status','PNG saved');
  }))
  .on('exportFailed',act.failure(t.record({name:t.string(128)})).run(b => {
    b.set('status',b.event.field('error').field('message'));
  }))
  .on('failed',act.failure(t.unit).run(b => b.set('status',b.event.field('error').field('message'))))
  .view(v => v.column('root',{gap:8},[
    v.row('tools',{gap:8},[
      v.slider('radius',v.get('radius'),{label:'Radius',min:1,max:64,step:1})
        .on('change','radius'),
      v.slider('opacity',v.get('opacity'),{label:'Opacity',min:0,max:1,step:0.01})
        .on('change','opacity'),
      v.button('undo','Undo').on('click','undo'),
      v.input('name',v.get('filename'),{label:'File name',max:128})
        .on('change','filename'),
      v.button('save','Save PNG').on('click','export')
    ]),
    v.ifSome(v.get('surface'),s => v.surface('canvas',s,{grow:1,fit:'contain'})
      .on('stroke','stroke'),() => v.text('waiting','Creating canvas')),
    v.text('status',v.get('status'))
  ]));

export default app('org.patchos.paint').title('Paint').version('1.0.0')
  .require('graphics',{iface:'graphics/1',source:'builtin:graphics',rights:['create','decode']})
  .require('folder',{iface:'directory/1',source:'picker:directory',rights:['create','write','read']})
  .program('soft',softBrush)
  .window('main',{title:'Paint',width:1000,height:720})
  .ui('main',paint).build();
```

**Listing 12.3.** Brush, pointer event, surface ownership and PNG persistence. This example's `export` captures the filename; the `exportFailed` handler uses the exact same capture schema as its success handler, as required in Chapter 6. The receiver initializes the base layer ID `base` and revision zero for new surfaces. Add `surface.info` for loaded images. While a stroke is active, freeze tool parameters or stage them for the next gesture; the service rejects mid-stroke changes. Implement a generic busy/gesture state so Undo/Save is disabled until committed stroke completion; surface revision CAS protects races even if the UI is stale. Make request admission reserve stroke-end/cancel capacity and coalesce move points before posting. Failure in any stroke batch cancels that gesture rather than leaving an open undo group.

To complete Paint, add RGB inputs or a generic color picker adapter, eraser blend mode, redo, layer list, import image via `file.read` and `graphics.openImage`, and Save/Save As using the file revision protocol. A color picker, if added, is a reusable `Color` widget, not an application-specific Paint palette. File save should support replacing an existing PNG only after confirmation and CAS. An actual image viewer can use the same `v.surface` in present-only mode. No hidden special-case for `org.patchos.paint` is acceptable.

## 12.5 Browser: navigation is application behavior

Build a hypertext browser with address bar, Back/Forward, reload, bookmarks, history and a generic RichText presenter. A `Page` is structured content, not a document that executes arbitrary scripts in the PatchOS origin. History is a bounded list of successfully resolved locations. A failed navigation leaves the current page visible. The browser asks Hypertext to resolve resources using a scoped root. It never enumerates the user's filesystem through a URL alone.

The core model below shows normal navigation and Back. Use an optional `Page` state (the contract schema from Chapter 11), and `Page` location strings rather than serialized presentation handles in durable bookmarks. Add Forward by the symmetric transition. Use a capture record for the history operation so a stale reply cannot change the wrong navigation stack.

```js
import { app, ui, act, t } from '@patchos/sdk';
import { Page } from '@patchos/contracts';

const Location=t.string(2048);
const Nav=t.record({mode:t.enum(['push','back','forward','reload'])});
const nav=(b,location,mode) => {
  b.set('loading',true);
  b.request(b.cap('hypertext'),'open',{
    location,root:b.cap('home'),base:b.get('current')
  },{ok:'loaded',error:'navFailed',capture:{mode},latest:'nav'});
};
const browser=ui.model('browser')
  .state({address:Location,current:t.option(Location),page:t.option(Page),
    back:t.list(Location,100),forward:t.list(Location,100),
    loading:t.bool,status:t.string(256)},
    {address:'patch://help/start',current:null,page:null,back:[],forward:[],
     loading:false,status:''})
  .on('mount',act.event(t.unit).run(b => nav(b,b.get('address'),'push')))
  .on('address',act.event(t.record({value:Location}))
    .run(b => b.set('address',b.event.field('value'))))
  .on('go',act.event(t.record({value:Location}))
    .run(b => nav(b,b.event.field('value'),'push')))
  .on('follow',act.event(t.record({location:Location}))
    .run(b => nav(b,b.event.field('location'),'push')))
  .on('back',act.event(t.unit).run(b => {
    b.ifSome(b.get('back').last(),(c,loc) => nav(c,loc,'back'));
  }))
  .on('loaded',act.reply('hypertext/1','open',Nav).run(b => {
    const page=b.event.field('result');
    const mode=b.event.field('capture').field('mode');
    b.ifSome(b.get('current'),(c,old) => {
      c.if(mode.eq('push'),d => {
        d.set('back',d.get('back').appendRolling(old,100));
        d.set('forward',[]);
      },d => d.if(mode.eq('back'),e => {
        e.set('back',e.get('back').dropLast());
        e.set('forward',e.get('forward').appendRolling(old,100));
      },e => e.if(mode.eq('forward'),f => {
        f.set('forward',f.get('forward').dropLast());
        f.set('back',f.get('back').appendRolling(old,100));
      })));
    });
    b.set('current',b.some(page.field('location')));
    b.set('address',page.field('location')); b.set('page',b.some(page));
    b.set('loading',false); b.set('status','');
  }))
  .on('navFailed',act.failure(Nav).run(b => {
    b.set('loading',false); b.set('status',b.event.field('error').field('message'));
  }))
  .view(v => v.column('root',{gap:8,pad:8},[
    v.row('nav',{gap:8},[
      v.button('back','Back',{disabled:v.get('back').length().eq(0)
        .or(v.get('loading'))}).on('click','back'),
      v.input('address',v.get('address'),{max:2048,grow:1,label:'Location'})
        .on('change','address').on('submit','go'),
      v.button('go','Go').on('click','go',{value:v.get('address')})
    ]),
    v.ifSome(v.get('page'),p => v.scroll('body',{grow:1},[
      v.richText('page',p.field('content'),{}).on('link','follow')
    ]),() => v.text('empty','No page')),
    v.text('status',v.choose(v.get('loading'),'Loading…',v.get('status')))
  ]));

export default app('org.patchos.browser').title('Browser').version('1.0.0')
  .require('home',{iface:'directory/1',source:'picker:directory',rights:['read','list']})
  .require('hypertext',{iface:'hypertext/1',source:'builtin:hypertext',rights:['open']})
  .require('dialogs',{iface:'dialogs/1',source:'builtin:dialogs',rights:['openExternal']})
  .window('main',{title:'Browser',width:900,height:640})
  .ui('main',browser).build();
```

`appendRolling(x,N)` appends and, if necessary, drops the oldest item to preserve a bounded history; its truncation behavior is explicit. Back/Forward must be disabled during pending history traversal or track the captured history revision. A `reload` leaves history unchanged. The shipping app adds Forward, Reload, bookmarks persisted as strings, a page title and a user-mediated Open externally button. In the offline edition, `https:` navigation returns an external-link notice, not a fake remote page. Do not make arbitrary iframes a required feature. This Browser is also the help viewer and local project document viewer, which makes it useful without network access.

## 12.6 Terminal: commands are not special UI messages

Use the generic text area or document editor for a bounded scrollback buffer, an input widget for the command line, and a structured table for results. A `Terminal` app owns its current directory grant, command history, active job and output pages. It calls Workflow, which owns parsing and execution of Pipe IR. There is no privileged JavaScript `eval` in the terminal. A new service command becomes available by registering its schema and allowed command mapping, not by changing the terminal renderer.

```js
const command=t.record({value:t.string(4096)});
const submit=act.event(command).run(b => {
  b.set('status','Running');
  b.request(b.cap('workflow'),'parseAndRun',{
    source:b.event.field('value'), bindings:{dir:b.cap('home')}
  },{ok:'started',error:'failed',latest:'job'});
});
const started=act.reply('workflow/1','parseAndRun',t.unit).run(b => {
  const r=b.event.field('result');
  b.set('job',b.some(r.field('job')));
  b.subscribe(r.field('results'),{key:'job',handler:'output'});
});
const output=act.signal(PipelineEvent).run(b => {
  const e=b.event.field('value');
  b.set('lines',b.get('lines').appendRolling(e.field('summary'),500));
  b.set('status',e.field('status'));
});
const cancel=act.event(t.unit).run(b => {
  b.ifSome(b.get('job'),(c,job) => c.request(job,'cancel',{},
    {ok:'cancelled',error:'failed'}));
});
```

Define `PipelineEvent` as a bounded record with status (`running`, `done`, `error`, `cancelled`, `truncated`), text summary, processed row count and optional schema-checked result page reference. The terminal view composes a scrollable list of lines, input `.on('submit','submit')`, a Cancel button, status and result table. For arbitrary result record schemas use a typed `TableData` projection produced by Workflow: bounded columns `{key,title,type}` and cells of tagged scalar display values, not unchecked dynamic object properties. `workflow.parseAndRun` returns the same job/results types as `workflow.run`. Restrict this terminal to one live job initially; Cancel before starting a new one, and keep the last result until explicitly cleared. Later support multiple job handles and separate tabs using existing UI primitives.

Ship useful commands for listing files, filtering by MIME/size/name, reading text, creating a directory, opening a file, querying services, and exporting structured results. Include help generated from public contracts. File mutations use the same permission and CAS behavior as Files. The command line is also a testable source frontend: a textual command and a fluent `pipe.program` fixture with the same meaning must lower to equivalent verified plans.

## 12.7 Synth Studio: build the sequencer out of buttons

This is the most important regression fixture from the earlier system. A complete synth app comprises a Score asset, a Pulse effect asset, a Frame asset, typed Action handlers, a View tree and manifest imports. A 16-step grid is expressed as 16 normal buttons, built by a JS loop at author time. No `sequencer` widget, musical event handler name or `PlayBass` message exists in UI. The same grid API could build a calculator, inventory selection matrix, calendar or pixel-art editor.

Add the exact-length array schema `t.array(T,N)` to the shared type library. It is a list whose length must equal N. `atProven(i)` and `setAtProven(i,x)` require a statically proven in-range index (constant or branch-refined); the latter returns a new immutable array. These operations can also be used by non-musical applications. Start with an editable pattern of Boolean steps and a generated note sequence. Reuse the Pulse and Frame programs from Chapters 9-10.

```js
import { app, ui, act, score, t } from '@patchos/sdk';
import { AudioSnapshot, InstrumentStatus } from '@patchos/contracts';
import { effect, waveform } from './programs.js';

const Pattern=t.array(t.bool,16);
const defaultPattern=Array.from({length:16},(_,i)=>i%4!==3);
const patternScore=score.program('Pattern')
  .param('pattern',Pattern,defaultPattern)
  .param('root',t.u32,48,{min:24,max:84})
  .ticksPerBeat(480)
  .limits({maxTicks:3840,maxNotes:16,maxWork:2000})
  .generate(b => {
    const intervals=b.array(t.u32,[0,7,12,15]);
    b.repeat(16,16,(c,i) => {
      c.if(c.params.pattern.atProven(i),d => d.emitNote({
        tick:i.mul(240),duration:180,
        midi:c.params.root.add(intervals.atProven(i.and(3))),
        velocity:0.65,wave:'triangle'
      }));
    });
  }).build();

const Instrument=t.cap('instrument/1');
const Surface=t.cap('surface/1');
const transport=b => b.ifSome(b.get('instrument'),(c,instrument) => {
  c.if(c.get('playing').or(c.get('pending')), d => {
    d.request(instrument,'stop',{},
      {ok:'stopped',error:'transportFailed',latest:'transport'});
  }, d => {
    d.set('pending',true);
    d.request(instrument,'play',{
      score:d.program('score'),scoreParams:{pattern:d.get('pattern'),root:48},
      effect:d.program('effect'),controls:{tone:d.get('tone')},bpm:d.get('bpm')
    },{ok:'played',error:'transportFailed',latest:'transport'});
  });
});
const synth=ui.model('synth')
  .state({instrument:t.option(Instrument),surface:t.option(Surface),
    enabled:t.bool,playing:t.bool,pending:t.bool,revision:t.u32,
    pattern:Pattern,tone:t.f32,bpm:t.f32,status:t.string(256)},
    {instrument:null,surface:null,enabled:false,playing:false,pending:false,
     revision:0,pattern:defaultPattern,tone:0.18,bpm:120,status:'Enable audio'})
  .persist(['pattern','tone','bpm'])
  .on('mount',act.event(t.unit).run(b => {
    b.request(b.cap('synth'),'create',{name:'Pattern instrument'},
      {ok:'instrumentReady',error:'failed'});
    b.request(b.cap('graphics'),'create',{width:640,height:180,
      background:{r:0.04,g:0.06,b:0.09,a:1}},
      {ok:'surfaceReady',error:'failed'});
  }))
  .on('instrumentReady',act.reply('synth/1','create',t.unit).run(b => {
    const r=b.event.field('result');
    b.set('instrument',b.some(r.field('instrument')));
    b.subscribe(r.field('status'),{key:'status',handler:'instrumentStatus'});
    b.request(r.field('instrument'),'scope',{},
      {ok:'scopeReady',error:'failed'});
  }))
  .on('surfaceReady',act.reply('graphics/1','create',t.unit).run(b => {
    b.set('surface',b.some(b.event.field('result')));
  }))
  .on('scopeReady',act.reply('instrument/1','scope',t.unit).run(b => {
    b.subscribe(b.event.field('result'),{key:'scope',handler:'wave'});
  }))
  .on('wave',act.signal(AudioSnapshot).run(b => {
    const snap=b.event.field('value');
    b.if(snap.field('revision').eq(b.get('revision')),c => {
      c.ifSome(c.get('surface'),(d,s) => d.request(s,'renderFrame',{
        program:d.program('waveform'),inputs:{samples:snap.field('waveform')},params:{}
      },{ok:'frameReady',error:'failed',latest:'frame'}));
    });
  }))
  .on('frameReady',act.reply('surface/1','renderFrame',t.unit).run(_b=>{}))
  .on('instrumentStatus',act.signal(InstrumentStatus).run(b => {
    const s=b.event.field('value');
    b.if(s.field('revision').lt(b.get('revision')).not(),c => {
      c.set('revision',s.field('revision')); c.set('playing',s.field('playing'));
      c.set('pending',s.field('pending'));
    });
  }))
  .on('enable',act.event(t.unit).run(b => b.request(b.cap('audio'),'enable',{},
    {ok:'enabled',error:'failed'})))
  .on('enabled',act.reply('audio/1','enable',t.unit).run(b => {
    b.set('enabled',true); b.set('status','Ready');
  }))
  .on('transport',act.event(t.unit).run(b => b.if(b.get('enabled'),transport)))
  .on('played',act.reply('instrument/1','play',t.unit).run(b => {
    const r=b.event.field('result');
    b.set('revision',r.field('revision')); b.set('playing',r.field('playing'));
    b.set('pending',false);
  }))
  .on('stopped',act.reply('instrument/1','stop',t.unit).run(b => {
    b.set('revision',b.event.field('result').field('revision'));
    b.set('playing',false); b.set('pending',false);
  }))
  .on('transportFailed',act.failure(t.unit).run(b => {
    b.set('pending',false); b.set('status',b.event.field('error').field('message'));
  }))
  .on('toggleStep',act.event(t.record({i:t.u32})).run(b => {
    const i=b.event.field('i');
    b.if(i.lt(16),c => {
      const p=c.get('pattern');
      c.set('pattern',p.setAtProven(i,p.atProven(i).not()));
    });
  }))
  .on('tone',act.event(t.record({value:t.f32})).run(b => {
    b.set('tone',b.event.field('value'));
    b.if(b.get('playing'),c => c.ifSome(c.get('instrument'),(d,instrument) =>
      d.request(instrument,'setParam',{name:'tone',value:d.get('tone'),
        revision:d.get('revision')},{ok:'paramSet',error:'failed',latest:'tone'})));
  }))
  .on('paramSet',act.reply('instrument/1','setParam',t.unit).run(_b=>{}))
  .on('bpm',act.event(t.record({value:t.f32})).run(b=>b.set('bpm',b.event.field('value'))))
  .on('failed',act.failure(t.unit).run(b=>b.set('status',b.event.field('error').field('message'))))
  .view(v => v.column('root',{gap:10,pad:12},[
    v.row('transportRow',{gap:8},[
      v.button('enable','Enable audio').on('click','enable'),
      v.button('transport',v.choose(v.get('pending'),'Cancel',
        v.choose(v.get('playing'),'Stop','Play')),{disabled:v.get('enabled').not()})
        .on('click','transport'),
      v.slider('tone',v.get('tone'),{label:'Tone',min:0.01,max:1,step:0.01}).on('change','tone'),
      v.slider('bpm',v.get('bpm'),{label:'Tempo',min:60,max:180,step:1}).on('change','bpm')
    ]),
    v.grid('steps',{columns:8,gap:4},Array.from({length:16},(_,i)=>
      v.button('step'+i,v.choose(v.get('pattern').atProven(i),'●','○'),
        {ariaLabel:'Step '+(i+1)}).on('click','toggleStep',{i}))),
    v.ifSome(v.get('surface'),s=>v.surface('scope',s,{grow:1}),
      ()=>v.text('waiting','Creating scope')),
    v.text('status',v.get('status'))
  ]));

export default app('org.patchos.synth').title('Synth Studio').version('1.0.0')
  .require('synth',{iface:'synth/1',source:'builtin:synth',rights:['create']})
  .require('audio',{iface:'audio/1',source:'builtin:audio',rights:['enable']})
  .require('graphics',{iface:'graphics/1',source:'builtin:graphics',rights:['create']})
  .program('score',patternScore).program('effect',effect)
  .program('waveform',waveform)
  .window('main',{title:'Synth Studio',width:900,height:600})
  .ui('main',synth).build();
```

**Listing 12.4.** One JavaScript-authored multi-dialect application. The effect and waveform assets are the earlier fluent Pulse and Frame listings exported by `programs.js`. This fixture should be part of the repository's app SDK tests. It has no dependency on a Synth Studio renderer. The grid edits the *next* phrase; label this explicitly. To apply while playing, add an Apply button with an explicit replacement request and generation check, or define a validated `instrument.replaceScore` method. Do not claim sample-accurate sequence updates on the current pre-rendered phrase transport. Tempo also applies on the next start. Runtime Tone changes use a verified control slot and do not reset filter state.

An implementation must handle fast clicks while an instrument is starting, rate-limit waveform rendering and skip work for hidden windows. `latest:'frame'` suppresses stale results but does not cancel already executed effects; the Graphics service must also keep at most one pending latest frame per surface and reject an older generation. Status and play/stop acknowledgements need monotone generations; never allow an older status to restart playback. The generic architecture supports these lifecycle constraints without encoding any of them in a UI widget.

## 12.8 System Inspector and IR Studio

The Inspector is an application consuming Telemetry and registry/service introspection contracts, not an omniscient DOM overlay. A basic live dashboard can install the `traffic` Reduce asset, subscribe to its `snapshots`, store a bounded state record `{calls,failed,bytes}`, and render three generic text/progress widgets and a table of trace events. Use generic `telemetry.install` and `act.reply` handlers. The trace view correlates actual request/reply records by trace ID, shows missing events when the ring dropped data, and links a service program revision to IR Studio. The user approves broader observation; default apps cannot enumerate each other's capability tables.

IR Studio may be the one trusted first-party TypeScript app initially, because the existing CTK workbench provides specialized compiler graph views and selection logic. However, these are **general compiler inspection adapters**, not per-dialect hardcoded displays. Publish `programs/1.describe`, `.verify`, `.compile`, `.inspect`, `.activate`, `.history` interfaces under resource-specific grants. A report contains stage snapshots, operation IDs, types, origins, access facts, derived resources and diagnostics. A viewer can render any dialect's common graph projection, with optional dialect-specific panels registered by the compiler package. The renderer core must not import Pulse. Treat every diagnostic and source snippet as untrusted text. Editing a draft, verifying it, installing it, and activating it are distinct actions.

The existing workbench's `inspection.ts` report and revision-aware `Row` selection are practical models. Reuse `singleHtml`, the dock layout and CodeMirror where appropriate. Live compiler graphs can display `source -> dialect -> normalized dialect -> mid -> Wasm` for numeric kernels, and `source -> dialect -> verified executable plan` for interpreter-based services. Do not fake a mid/Wasm stage for View or Query if they do not lower to it. A user can select a brush pixel calculation, see its bounds and footprint, and activate a new verified revision without discarding the painting.

## 12.9 The independent application challenge

After the SDK is frozen for the first milestone, have another developer author a small inventory app or calculator using only published contracts. They should be able to define a new record schema, declare state, render a list and form, add/edit/delete rows, save/load a JSON document through file/document APIs, and add a bounded custom transform. The app must be installable without rebuilding the host (import inert bundle), and run after its author worker is terminated. Add a second independent app such as a photo contact sheet or reading-list manager. Neither requires a new UI message type or widget.

**Checkpoint.** The complete workstation fixture suite is not considered done until Files, Markdown, Paint, Browser, Terminal and Synth run through public contracts, and a developer who did not implement the UI can add the independent app. Log actual method IDs and program installations to demonstrate that this is not a set of prewired demos.

# 13. Implementing the fluent builders and custom compiler pipeline

## 13.1 Separate authoring ergonomics from the wire language

The fluent API should feel like an ordinary JS library: import functions, compose reusable components, define helpers, use closures at construction time, and export a bundle. That does not mean the runtime executes the closures. A `Value` is an opaque typed reference to a node in a builder arena. A builder callback runs immediately when constructing a graph. For control flow it creates an explicit subgraph and scopes the expressions that may be used in it. On `.build()` the builder finalizes the graph, verifies references, serializes exact typed data and returns an immutable asset.

A small shared implementation library can provide types, SSA construction, pure expression operations, exact decoding, bounded collection semantics, provenance and builder helpers. Each dialect separately chooses which fragments and effects it supports. This is not a universal `SafeIR` with feature flags. A change adding `request` to Action cannot make it legal in Brush. A change adding a text type to Text must not change Pulse's accepted numeric wire grammar.

```
packages/sdk/            app(), contracts, shared builder vocabulary
packages/types/          schemas, typed values, serialization
packages/ir-common/      SSA adapters, range domains, cost, provenance
packages/ir-view/        own decoder, AST, evaluator, builder
packages/ir-action/      own decoder, verifier, transaction interpreter
packages/ir-query/       own predicate/plan verifier and executor
packages/ir-text/        own bounded edit/annotation semantics
packages/ir-brush/       own kernel, bounds, lower-mid
packages/ir-frame/       own geometry verifier/interpreter
packages/ir-score/       own note-plan verifier/interpreter
packages/ir-pulse/       existing workbench Pulse, author adapter
packages/ir-reduce/      own event/state/snapshot interpreter
packages/ir-pipe/        own typed resumable plan executor
```

All of these packages may use shared infrastructure. No dialect imports another dialect's decoder merely to accept its extra opcodes. A cross-dialect program value is opaque data with a declared dialect, validated by its destination service.

## 13.2 Typed expressions and a builder skeleton

Use TypeScript generics for developer ergonomics and executable schemas for runtime safety. TypeScript types are not trusted evidence on the wire. A JS author can always construct malicious or mistaken serialized data. The receiver independently validates it.

```ts
// Pseudocode for the shared builder layer.
class Expr<T> {
  constructor(readonly arena: Arena, readonly id: ValueId,
              readonly schema: Schema<T>) {}
  add(other: Expr<T> | T): Expr<T> {
    return this.arena.emitBinary('add', this, other, this.schema);
  }
  field<K extends keyof T>(name: K): Expr<T[K]> {
    return this.arena.project(this, String(name));
  }
  eq(other: Expr<T> | T): Expr<boolean> {
    return this.arena.emitBinary('eq', this, other, t.bool);
  }
}
class ActionBuilder {
  get<K extends string>(key: K) { return this.readState(key); }
  set(key: string, value: unknown) {
    const x = this.lift(value, this.stateSchema.field(key));
    this.emitEffect('state.set', {key, value:x.id});
  }
  request(target, method, args, options) {
    const sig = this.contracts.resolve(target.schema, method);
    const arg = this.lift(args, sig.args);
    const capture = this.liftCapture(options.capture ?? {});
    this.emitEffect('ipc.request', {
      target:target.id, method:sig.id, args:arg.id,
      ok:options.ok, error:options.error, capture:capture.id,
      latest:options.latest ?? null
    });
  }
}
```

This skeleton omits private arena operations and typed overloads. `arena.emitBinary` must resolve the actual dialect's operator table, enforce operand schemas and determine the result, not let the caller select arbitrary result metadata. `lift` recursively constructs typed records/list literals and SSA references; it rejects foreign arena expressions, out-of-scope values, unsupported objects and non-finite control numbers. `readState` emits an effectful read ordered with writes, not a pure cached expression that could be hoisted across `state.set`. Symbolic values should not expose mutable graph nodes. Build-time errors include source positions and the expected/actual type. The decoder treats all builder-produced metadata as untrusted until independently checked.

For `.if` and bounded loops, build structured regions with explicit captures or scoped block parameters, and do not allow arbitrary JS references to branch-local expressions to escape. A convenient implementation uses immutable value environments and an SSA verifier after normalization. A pure expression DAG is sufficient for View and Query; there is no need to create CFGs for simple layout trees. Use typed IDs for reference resolution and reject duplicate IDs, forward uses without a valid dominance relation, malformed edges, incorrect return types, unreachable code if the dialect prohibits it, and recursive call graphs.

## 13.3 Complete operation and backend registry

| Dialect | Authoring entry | Wire shape | Main validation | Execution |
|---|---|---|---|---|
| `view/1` | `ui.model().view(v=>...)` | Typed node tree + expression DAG | Node schema, keys, state/event references, bounded expansion | Evaluate retained tree, generic renderer |
| `action/1` | `act.event/reply/failure/signal(...).run(...)` | Typed structured blocks, effects | SSA, types, state, grant/method/continuation checks, cost | Transaction interpreter |
| `query/1` | `query.program().param().filter().orderBy()` | Pure expression/plan graph | Typed metadata scope, bounded predicate, parameter constraints | Resumable cursor, filter/sort/index plan |
| `text/1` | `text.program().limits().run()` | Bounded traversal and edit/decoration effects | Slice/offset and work limits, result validation | Worker interpreter + atomic commit |
| `brush/1` | `brush.program().footprint().pixel()` | Pure numeric SSA kernel | Types, footprint, finite params, bounded work | Reference interpreter; CTK/Mid/Wasm tile kernel |
| `frame/1` | `frame.program().input().draw()` | Bounded geometry commands and structured blocks | Coordinate/command/text bounds, pure inputs | Canvas command renderer |
| `score/1` | `score.program().param().generate()` | Typed bounded program, note emission | Array bounds, note count/time/values | Interpreter + phrase compiler |
| `pulse/1` | `pulse.build(p=>p.program()...)` | Existing strict Pulse JSON | Existing Pulse verifier, control slots, cost | CTK to mid to Wasm, AudioWorklet |
| `reduce/1` | `reduce.program().state().onEvent().snapshot()` | Event handler and private state | Typed event scope, bounded state/work, pure snapshot | Stream reducer interpreter |
| `pipe/1` | `pipe.program().import().from().filter().map().take()` | Typed stage graph | Stage schemas, import rights, work/request/byte limits | Resumable workflow executor |

`app` is a package/linker builder, not another executable dialect. `contract` is a schema DSL, not an authority grant. All ten executable dialects have a JS author surface; not all ten need a textual parser or Wasm backend. That is the deliberate simplification. Each dialect should provide `decode`, `verify`, `build`, `format`, `interpret` or an execution adapter, and `inspect`. Numeric dialects additionally provide a `lower` implementation where performance warrants it.

## 13.4 Reuse the compiler-toolkit where it is strongest

CTK's `tk.ir`, `tk.fragment`, `tk.pass`, `tk.analysis`, `tk.std.verifySSA`, CFG analyses, dataflow, `tk.lower`, instrumentation and provenance are existing infrastructure. Inspect the pinned repository and refactor as needed; backward compatibility is not a requirement for this experiment. The trusted compiler may use `mid` after validation, but wire programs must never be decoded directly into arbitrary `mid` ops or accept optimizer assertions such as `nuw`, `nsw`, `nontrap` or arbitrary parameter facts from clients.

A useful extraction is reusable abstract domains (unsigned intervals, known bits, finite lengths, shape bounds), independent of any opcode spelling. Each dialect supplies transfer functions and effects. Pulse can reuse wrapping arithmetic and range reasoning; Brush may use interval bounds on coordinates; Text can use length bounds; Action can use finite array indices; Query uses bounded string/predicate costs. Shared SSA validation should check actual block-argument arity, edge types, dominance and unique definitions, not merely trust a frontend. Extend CTK's generic structural verification if gaps appear. Retain small trusted decoders for each dialect even when they construct CTK graph objects afterward.

```ts
const Brush = tk.ir('brush').use(tk.frag.edges)
  .op('fadd',{args:2,eval:([a,b])=>f32Add(a,b)})
  .op('fmul',{args:2,eval:([a,b])=>f32Mul(a,b)});
// Additional brush ops, typed region/context rules and validator omitted.

const lower = tk.lower(Brush, Mid, 'brush-to-mid');
lower.op('fadd',(_v,b,[a,c])=>b['f32.add'](a,c));
lower.op('fmul',(_v,b,[a,c])=>b['f32.mul'](a,c));
```

This CTK API sketch illustrates the boundary, not a complete numeric semantics implementation. Use exact float bit representation and evaluation conventions from the pinned `mid` where applicable, rather than introduce a second accidental IEEE semantics. Lowering creates all trusted memory layouts, imports, branches and loop structure. Run generic SSA and `verifyMid` on the generated module, then selected tested optimizer passes and the actual Wasm backend (`emitModule` and `encode` from the existing backend). Revalidate generated invariants or retain explicit runtime checks where the proof depends on them. A source verifier does not establish correctness of a buggy lowering or JIT; test differential execution and keep backend complexity reviewable.

For a pure or control dialect, do not force lowering to mid merely to make an inspection diagram impressive. A reference interpreter can be the final executable semantics. It can use an operation table of trusted evaluator functions, each with its own type and cost rules. The guest provides only data. This is particularly suitable for View, Action and Reduce. For large data operations, the service can lower a validated plan to a cursor, a trusted loop or an index scan without emitting Wasm.

## 13.5 Verification reports as a first-class development API

Every successful verifier returns an opaque internal verified-program object and an inert report for display. Do not deserialize a report to recover verification authority. A verified object should be private to the compiler/service, immutable, and bound to the exact decoded program and policy revision. Revalidate on installation into a different environment. A report can include:

```ts
type VerificationReport = {
  dialect: string; revision: string; accepted: boolean;
  diagnostics: Diagnostic[];
  resources: {work: string; stateBytes: number; effects: number};
  facts: {nodeId:string; kind:string; summary:string}[];
  stages: StageSummary[];
};
```

Resource units differ by dialect. For bounded repeat with bound N, work is at most `setup + N*(body+loop)`; for View repeated trees use maximum expansion; for Brush multiply per-pixel work by bounded tile/stamp area; for Query report per-row cost and candidate quota; for Pipe report max requests, rows and bytes. Never present these values as measured CPU cycles. Use checked big integers in static cost computations to avoid overflow. Bound decoder bytes, nesting, graph size and analysis steps before expensive operations. Runtime guards remain necessary for dynamic quantities. Keep inspection graph sizes and trace snapshots bounded so the debugger cannot become an unbounded allocation path.

**Checkpoint.** Implement a generator of valid and invalid small programs for at least Action, Query and Brush. Compare reference interpretation to compiled results wherever a backend exists. Exercise wrong types, unsafe indices, malformed wire, forged reports, excessive loops, bad signatures, unsupported ops and unknown capabilities. Test the author library independently of service installation.

# 14. The workstation runtime: data flow, lifecycle and failure

## 14.1 The complete vertical slice

Consider importing a PNG and inserting it into a Markdown document. The user chooses a file from Files; the trusted shell obtains a browser `File`, bounds its size, and returns a blob grant. Files asks the scoped directory to import the blob. The filesystem commits bytes and metadata, emits an invalidation, and returns a file grant. The registry launches Paint or the image viewer with that grant. Paint opens a surface, installs a Brush and receives ordered pointer batches. After editing, it exports an actual PNG and replaces the file using its content revision. Documents sees the file change, and a Markdown preview resolves the image through the document's base capability. The renderer receives an updated image presentation handle. Telemetry sees the real operations along the way.

```
User -> UI action -> Dialog -> browser File
     <- typed blob grant <-
UI -> Directory.importBlob -> IDB commit -> directory watch
UI -> Registry.open -> Paint launch(file grant)
Paint -> Graphics.openImage -> surface
UI stroke events -> Brush program -> surface pixels / undo
Paint -> Surface.export -> File.replace -> IDB commit
File watch -> Hypertext / Documents -> rich-text preview -> UI
```

There is no direct `paintSaved()` call into Markdown. The filesystem is the durable rendezvous point. The same pattern supports editing a Pulse program in Code Editor and reloading it in Synth or IR Studio. Cross-application composition happens through typed resources, file associations, shared service contracts and explicitly subscribed changes.

## 14.2 State and resource ownership table

| Object | Owner | Persistence / disposal |
|---|---|---|
| Bundle revision, program source | Registry/package store | Durable immutable asset; referenced by hash |
| App instance and live grants | Broker | Session only; revoke at shutdown |
| Window layout and app settings | Desktop/registry | Persist logical IDs and data-only values; validate on restore |
| View model, pending continuations | UI instance | In memory; persist only explicitly declared data fields |
| File bytes and revisions | Filesystem | IndexedDB or archive; atomic commit |
| Document working copy, undo | Documents | Memory + optional recovery draft journal; bounded history |
| Pixel layer, stroke, undo | Graphics | Session surface; save/export explicitly; optional draft recovery |
| Score, Pulse executable, voice | Synth/Audio | Immutable source durable; Wasm instances/graph session-only |
| Telemetry ring and job state | Telemetry/Workflow | Bounded session data; optional user export |

A service must know how many grants or leases refer to each transient object. Releasing an application's final reference frees it unless another authorized owner or persistence policy holds it. Model state, pending captures and subscriptions hold references; replacing a state field releases the old reference when no other references remain. Do not rely solely on JavaScript GC for explicit browser resources such as audio nodes, object URLs, Workers, cursors and open transactions. Provide `dispose` implementations and test them. Make `close` idempotent. Registry teardown closes all outstanding resources in reverse dependency order and waits only for a bounded grace period.

## 14.3 Failure semantics the user can understand

| Failure | Required product behavior |
|---|---|
| Invalid program or author draft | Keep active revision; show verifier diagnostic linked to source |
| Denied/revoked grant | Disable unavailable operation; cancel pending access; offer a new explicit grant if appropriate |
| File revision conflict | Show current and draft versions; Save As/reload/resolve; never overwrite blindly |
| Quota exceeded | Leave last committed bytes intact; show actual storage mode, offer export/cleanup |
| Worker crash | Mark affected service unavailable; reject in-flight calls; rehydrate from committed state when safe |
| Audio trap/non-finite data | Silence affected voice or output; count/report fault; do not hang whole graph |
| Graphics job overload | Bound queue, coalesce optional frame updates, preserve stroke commit/cancel semantics |
| Network/CORS/frame block | Show unavailable/externally openable resource; never render a fake page |
| App close while saving | Explicit pending/dirty policy; recovery copy or user confirmation |

Treat browser platform exceptions (`QuotaExceededError`, `AbortError`, `SecurityError`, unavailable storage/worklet, decoder failure) as typed service errors. Do not let the UI hang waiting for an impossible acknowledgement. A timeout does not justify reporting success or resubmitting a non-idempotent mutation blindly. Every operation that can outlive its app needs a cancellation/disposal policy.

## 14.4 Backpressure, rate limits and real performance

Use a separate lane for high-throughput rendering/telemetry and normal control IPC. The baseline may use structured-cloned snapshots and `ArrayBuffer` transfers. Reserve SharedArrayBuffer for a hosted edition with verified cross-origin isolation; it is not required for single-file mode. A transfer of a buffer relinquishes sender ownership unless explicitly copied. Never share a writable audio buffer with arbitrary app code. Audio callbacks and per-pixel loops run in the owning service, not across the broker.

Coalesce slider changes, pointer moves, waveform frames and progress snapshots by explicit policy; do not coalesce save commits, stroke boundaries, permission decisions or file mutations. Limit actual message sizes and queue occupancy. A single logical account can use many service programs, so enforce per-account totals as well as per-program limits. A UI event storm should not prevent the user from closing an application. Reserve control-plane capacity for cancel, stop, revoke and shutdown. The privileged shell must always have a kill path.

Suggested performance test targets on a declared reference desktop/browser (engineering targets, not measured guarantees): input-to-visible-update p95 below 50 ms during typical editing; initial render of a 100-row file page within 200 ms for a warm workspace of 1,000 entries; brush preview responsive at 60 Hz for a 1,024×768 canvas and moderate radius; no sustained unbounded audio queue or audible glitches in a 60-second reference preset; offline startup below 3 seconds after parsing on reference hardware. Report machine, browser version, test sizes, median/p95, and measured limits; adjust budgets based on evidence. Browser timer and scheduling behavior precludes a general hard real-time guarantee.

**Checkpoint.** Run the Markdown–Paint–Files story with actual persistent bytes, with the system inspector open. Force a quota error and a worker restart mid-operation. Demonstrate that cancellation and shutdown still function under a full normal queue.

# 15. Repository, browser packaging and development workflow

## 15.1 A monorepo that encourages reuse

```
patchos/
  compiler-toolkit/              # pinned submodule or local CTK fork
  packages/
    types/ contracts/ ir-common/ sdk/
    ir-view/ ir-action/ ir-query/ ir-text/
    ir-brush/ ir-frame/ ir-score/ ir-pulse/ ir-reduce/ ir-pipe/
    broker/ registry/ desktop/ ui-renderer/ ui-adapters/
    services/
      fs/ documents/ graphics/ synth/ audio/
      telemetry/ workflow/ hypertext/ clipboard/ dialogs/
    shell/                      # trusted browser UI, capability prompts
    inspector/                  # generic compiler report projections
  apps/
    files/ markdown/ paint/ browser/ terminal/ synth/
    editor/ image-viewer/ music/ settings/ inspector/ ir-studio/
    examples/                   # counter, inventory, contact sheet
  fixtures/                     # JS builders, expected wire, binary data
  workers/                      # entrypoints and RPC adapters
  tests/                        # unit, property, integration, browser
  build.mjs  check.mjs  package.json  pnpm-lock.yaml
  dist/patchos.html
```

`apps/` may depend on SDK/contracts, never on private FS stores, UI DOM implementation or service globals. Service packages may depend on their own IR and shared infrastructure, not application packages. The composition root wires trusted services and built-in bundles together. Use a lint/import graph test to enforce this. The renderer is a closed widget registry with a public extension review process, not an ever-growing switch over app IDs. Give each service its own standalone tests, including a memory-backed fake transport where appropriate.

## 15.2 Concrete build strategy

Use the reference workbench's Node 24/pnpm 10/esbuild tooling and pinned CTK source conditions. Keep existing Pulse `.mjs` modules or convert gradually if useful; compatibility with an old CTK API is not a requirement. Use `@go-go-golems/ctk-workbench/build`'s `singleHtml` and `packBlob` where practical. The reference build bundles compiler, author and worklet sources, embeds them and applies a Wasm provenance patch in a scratch copy. Preserve that pattern or advance a reviewed CTK fork and remove the temporary patch. Bundle React/CodeMirror/CSS/assets locally, tree-shake unused code, and ensure there are no runtime CDN imports.

```js
// build.mjs sketch; use the reference toolkit resolver/plugin.
const bundle = entry => esbuild.build({entryPoints:[entry],
  bundle:true, write:false, platform:'browser',
  conditions:['ctk-source'], minify:true, jsx:'automatic'});
const page = singleHtml({title:'PatchOS', connect:"'none'",
  body:'<div id="root"></div>', css:localCSS,
  scripts:[shellBundle], blobs:{
    fs:packBlob(fsWorkerBundle), compiler:packBlob(compilerBundle),
    gfx:packBlob(graphicsBundle), processor:packBlob(workletBundle),
    author:packBlob(authorSDKBundle)
  }});
```

This is a packaging sketch, not a copy-paste complete build script. The existing workbench's direct-file route uses a data URL for a bundled worklet on Chrome. Feature-detect and test the chosen direct-file path; use blob/module URLs for workers as supported. Revoke them after the last consumer is finished, not before loading. CSP must allow only the actual trusted script/hash/blob/data/worklet paths and Wasm compilation needed; keep `connect-src 'none'` for offline mode. Do not add arbitrary `unsafe-inline` or `unsafe-eval` to the shell simply to run authored JS. The network edition is a distinct policy/build, ideally with response headers for CSP and other security settings. Do not assume a meta CSP can enforce every header-only directive.

A portable single file should contain help, default bundles and all assets. Built-in app packages can be generated ahead of time by the SDK and embedded as inert JSON, exactly like imported packages. Build a standalone browser self-test page or a self-test command accessible in the app that runs a deterministic set of fixtures without audio output. Prefer a reproducible locked dependency installation and explicit `pnpm check`, `pnpm test`, `pnpm build`, `pnpm test:browser` scripts.

## 15.3 Authoring complete applications inside the browser

The listings in Chapter 12 are normal ES modules; a developer can bundle a project with esbuild and run it in a disposable author worker. The self-contained HTML cannot resolve arbitrary bare imports from a user's disk. Provide a second, deliberately simple **single-script authoring mode**: expose a bundled SDK namespace and a `publish(bundle)` function in a disposable worker. The author writes the same fluent JavaScript without ESM imports or `export default`. For example:

```js
// In-browser editor script, same SDK and wire format as Chapter 4.
const { app, ui, act, t } = PatchSDK;
publish(app('local.hello').title('Hello').version('1.0.0')
  .window('main',{title:'Hello',width:320,height:180})
  .ui('main',ui.model('hello').state({name:t.string(80)},{name:'World'})
    .on('change',act.event(t.record({value:t.string(80)}))
      .run(b=>b.set('name',b.event.field('value'))))
    .view(v=>v.column('root',{},[
      v.input('name',v.get('name'),{label:'Name',max:80}).on('change','change'),
      v.text('hello',v.lit(t.string(80),'Hello, ').concat(v.get('name')))
    ]))).build());
```

`v.lit(schema,value)` constructs a typed literal; concatenation uses a derived checked output bound. A local trusted author can paste multi-IR definitions into the same script and call `publish` once at the end. The host starts a classic Blob Worker containing a trusted IIFE SDK bundle, a small `publish` transport adapter and the local script. There is no need for shell-side `new Function`. Any returned message remains untrusted data and goes through the package loader. Set a wall-clock timeout and output-byte limit; terminate the worker after a result. This is intentionally trusted local code, not isolation from malicious same-origin JS. Imported third-party packages are JSON only by default. In a hosted version, isolate arbitrary author JS on a separate origin with restrictive policies, or use a genuinely sandboxed language interpreter if running untrusted source becomes a requirement.

For multi-file browser author projects later, bundle with a browser-compatible compiler and a controlled virtual filesystem resolver (only explicitly supplied source files and bundled SDK modules). Do not implement naive string substitution for arbitrary ES imports or grant a worker network access by default. Keep the single-script mode useful now. Offer Save Source, Build, Inspect Wire, Verify, Install, Export Bundle; a failed draft never changes the installed revision. Retain source positions, adjusting for the bundled prefix if needed. An author can use reusable functions and components for all IRs without sharing runtime JS functions between services.

## 15.4 What additional applications cost once the SDK exists

| Application | Reuse and extra work |
|---|---|
| Code editor | Same Documents adapter, file associations, Text transforms; add language mode and project navigation |
| Image viewer | File.read, graphics.openImage, present-only surface; zoom/pan, resize/crop via graphics operations |
| Music player | File grants, bounded WAV/audio decode, audio voice/transport; playlist UI and existing Pulse effects |
| Notes/wiki | Markdown plus Query, document links, simple full-text index later |
| Settings | Generic forms, typed preference service, storage status, permission management (trusted shell for authority changes) |
| Spreadsheet | Generic table plus a new formula/dependency IR; explicitly defer unless core apps are complete |
| Notebook | Documents/RichText, explicit run cells, program refs and surface results; add a bounded cell scheduler |
| Contact sheet | Query image files, thumbnails with Graphics, generic grid and registry.open |

Implement at least Code Editor, Image Viewer and Music Player as secondary apps after the core six. These are valuable proof of leverage: they should be mostly application-builder code plus ordinary service calls. Do not expand the trusted UI adapter catalogue for each one. The spreadsheet/notebook are follow-on projects, not prerequisites for a daily-use workstation.

**Checkpoint.** Produce `dist/patchos.html` and an equivalent stable-origin build. Test with network disabled and a clean profile. Install a new bundle produced from the in-browser single-script editor without rebuilding the shell. Open the exact same bundle in the hosted build.

# 16. Verification, tests and implementation milestones

## 16.1 Test pyramid

| Layer | Minimum tests |
|---|---|
| Schema/wire | Exact fields, duplicate IDs, malformed arrays, oversized strings, dangerous keys, invalid variants, no host objects |
| Builder | Valid staged expressions, branch scopes, symbolic vs JS control flow, parameter bounds, complete bundles, source locations |
| Dialect verification | Invalid SSA/types, unsafe indices, excessive loops/expansion, unknown regions, capabilities and methods, illegal effects |
| Backend | Reference vs Wasm numeric output, exact memory regions, signed/unsigned overflow, compiler provenance, invalid output guards |
| Broker | Wrong principal, stale grant, rights attenuation, late replies, cancellation, idempotency, mailbox/causal quotas |
| Services | IDB commit/abort/reopen, edit conflicts, stroke undo/cancel, score bounds, audio generation stop, pipeline cancellation |
| Adapter | Native controls, accessibility, focus, IME, pointer capture, stale events, no unsafe HTML/URLs |
| Browser | Full user stories, single-file mode, stable origin, CSP, offline, persistence, export/import, resource cleanup |

Test every dialect in isolation with a receiver-side decoder and reference interpreter. The builder's successful `.build()` is not the service verifier. Generate malformed inputs directly rather than only through the builder, since hostile clients can bypass it. Fuzz bounded decoders and verify rejection without executing arbitrary op handlers. The Pulse check from the pinned workbench compares reference and compiled output across presets, and verifies Wasm origins/profile counts; preserve and rerun that test, adding the new cross-service fixtures. For numerical outputs use an explicit exact or tolerance policy appropriate to each dialect, including NaN/rounding handling. Performance regressions require measured baselines, not estimates presented as facts.

For real browser tests use Playwright or equivalent with a declared supported Chromium version. Test both `file:` and stable-origin modes; platform feature availability differs. Use a temporary profile/workspace and local static server where needed; do not depend on remote endpoints. Test user activation by actual clicks, not calling `AudioContext.resume()` in an unrelated test hook. Automated audio tests can validate offline buffer output, ready acknowledgements and trap handling, while audible quality and glitch observations are separate manual checks.

## 16.2 Critical end-to-end acceptance checklist

| ID | Acceptance condition |
|---|---|
| UI-01 | Counter and independently authored inventory app work after author worker is gone. No service references their IDs. |
| UI-02 | A generic dynamic list/table, form, menu, split and editor preserve focus/selection across model updates. |
| UI-03 | Synth's grid is ordinary button nodes; toggle step changes a typed pattern; no `sequencer` widget or synth-specific UI messages. |
| FS-01 | Create, save, rename, move, trash/restore, import/export actual bytes; reload and compare hashes. |
| FS-02 | Deny path escape, stale CAS, unauthorized read/write, move cycle, archive traversal and quota overflow. |
| DOC-01 | Type, paste, undo/redo, preview, save/reload real text; external edit conflict preserves draft. |
| GFX-01 | Paint with two different builder-authored brushes, undo, redo, save PNG, reopen and compare pixel fixture. |
| GFX-02 | Pointer cancel restores uncommitted tiles; frame floods do not block stop/close. |
| WEB-01 | Follow local Markdown links and images, Back/Forward, bookmark restore; offline remote link gives external action. |
| TERM-01 | Text and fluent Pipe commands produce equivalent results; cancel a long scan; destructive operation requires scope/confirmation. |
| AUDIO-01 | Actual UI Action -> Score -> Synth -> Pulse verify/CTK/Wasm -> audio ready/processing, with actual trace and scope. |
| AUDIO-02 | Rapid Play/Stop/rebuild does not resurrect old voices; failed draft leaves old playback; live control preserves state. |
| INSPECT-01 | Show actual source/wire/facts/IR/backend/revision for Pulse and at least two other dialects. |
| PKG-01 | Build a new multi-IR application in the browser, import/export inert bundle and install without host changes. |
| SEC-01 | No downloaded JS executed by default; renderer escapes rich content; file/network grants and revocation enforced. |
| LIFE-01 | Close or kill each app; no live voice, subscription, cursor, surface, object URL or pending continuation remains unless explicitly background-owned. |
| PORT-01 | Offline single HTML opens on the supported browser; stable origin reload restores files; archive round-trips to clean workspace. |

This is a release checklist, not a list of already passing tests. Attach trace screenshots or machine-readable test artifacts to each acceptance story. If a browser feature is unavailable, test the documented degraded mode and display that status. If a service exists only as an in-memory stub, mark the persistence gate incomplete.

## 16.3 Recommended build order

| Milestone | Deliverable and hard gate |
|---|---|
| M0: baseline | Reproduce pinned Pulse build/check, single HTML playback and actual inspector lineage. Record exact CTK pin and browser. |
| M1: public SDK + broker | Runtime schemas, grant table, request/reply, bounded mailbox, app package format, builder staging and counter. Pass UI-01 with minimal widgets and security tests. |
| M2: generic UI + desktop | Full required primitive catalogue, window manager, state/Action transactions, typed continuations, dialogs, editor/surface adapter fixtures. Pass UI-02 and independent inventory challenge. |
| M3: real filesystem | IDB nodes/blobs/transactions, grants, watch, Query builder, Files app and import/export. Pass FS-01/02. |
| M4: documents | Revisioned text service, CodeMirror adapter, Text builder, Markdown + Code Editor, recovery/conflict flow. Pass DOC-01. |
| M5: graphics | Surface/layer/undo APIs, Brush + Frame builders, Paint + Image Viewer, actual PNGs. Pass GFX-01/02 and Markdown image update story. |
| M6: audio | Reuse Pulse, Score builder, synth service, revisioned transport, generic Synth Studio and Music Player. Pass AUDIO-01/02 and UI-03. |
| M7: useful shell | Pipe builder and terminal parser, Hypertext Browser, Telemetry reducer, Settings, registry actions and clipboard. Pass WEB-01, TERM-01. |
| M8: packaging and extensibility | IR Studio, reports, in-browser authoring, third-party inert app install, workspace archives, resource cleanup and browser tests. Pass all release gates. |

Do not wait until M8 to package the browser artifact; produce a runnable single HTML at every milestone. Do not build ten fully optimized compiler backends before M2. Start with interpreters and strict decoders, then introduce CTK lowering for Brush and keep the existing Pulse path. M2's UI API must be usable by a second developer before investing in more application-specific polish. This sequencing is deliberately different from a demo-first plan: it makes the SDK the critical product and prevents hardcoded UI from becoming architecture.

## 16.4 Implementation review questions

Before merging an application, ask whether it could be shipped as an inert builder-generated bundle. Does it import only public SDK/contracts? Is every new UI widget a genuinely reusable primitive? Can a second app reuse it without a new branch? Are capability requirements explicit, scoped and revocable? Can a failed request or rejected program leave user data intact? Does the app distinguish draft/verified/active revisions and pending/confirmed effects? Can the user inspect the actual execution, not a simulated trace? Does the new service IR have a small independently checkable semantics, and does its author API expose its generic computational structures rather than named demos?

If the answer to one of these is no, fix the interface or document a narrow trusted first-party exception. Do not silently turn that exception into a general feature of the runtime.

**Checkpoint.** Hand the SDK documentation and acceptance fixtures to another developer without access to the UI renderer source. Ask them to create a new app, then review the resulting package, verification reports and actual service calls. This is the final test of the architecture's extensibility.

# 17. Appendix: compact public API reference and reading map

## 17.1 Author library reference

The following namespace map is the proposed stable surface for application development. Method names should be implemented consistently across the handbook fixtures. The runtime schemas are normative; TypeScript declaration files and IntelliSense are generated from them. Provide versioned API reference pages inside PatchOS Help, with small editable examples.

| Namespace | Core constructors |
|---|---|
| `t` | `u32`, `bool`, `f32`, `f64`, `unit`, `name`, `mime`, `cursor`, `string(n)`, `record(fields)`, `enum(values)`, `list(T,max)`, `array(T,N)`, `option(T)`, `cap(iface)`, `program(dialect)`, `page(T,max)` |
| `contract` | `contract(id).method(name,{args,result,right,effect}).finish()` |
| `app` | `app(id).title().version().require().input().program().window().ui().opens().action().background().asset().build()` |
| `ui` | `ui.model(id).state(schema,defaults).persist(keys).on(name,handler).view(builder)` |
| `act` | `event(schema)`, `reply(iface,method,capture)`, `failure(capture)`, `signal(schema)`, each `.run(builder)` |
| `query` | `program(name).param().filter().orderBy().build()` |
| `text` | `program(name).param().output().limits().run().build()` |
| `brush` | `program(name).param().footprint().pixel().build()` |
| `frame` | `program(name).input().param().limits().draw().build()` |
| `score` | `program(name).param().ticksPerBeat().limits().generate().build()` |
| `pulse` | `build(p=>p.program(...).param(...).state(...).process(...))` or existing `.block`, `.component`, `.fragment` |
| `reduce` | `program(name).event().state().onEvent().snapshot().limits().build()` |
| `pipe` | `program(name).import().from().filter().map().call().take().collect().limits().build()` |

A `ProgramAsset<D>` has `dialect`, immutable `wire`, declared parameters/signature, optional display metadata and source map. The last two are non-authoritative. `app.program` can accept an already-built asset or a matching builder that is finalized by the package builder; specify one canonical implementation. `ui.model` similarly finalizes its state, View and Action programs. No builder-produced object is considered verified by a remote service without independent decoding.

The contract package should expose the exact argument/result schemas by service/interface name, plus `ErrorRecord`, `Entry`, `Page<Entry>`, `FileStat`, `DirChange`, `OpenDocument`, `DocChange`, `RichTree`, `PointerBatch`, `Point`, `Color`, `Page`, `InstrumentStatus`, `AudioSnapshot`, `SystemEvent`, `PipelineEvent` and `TableData`. Use a distinct name `HyperPage` for the hypertext schema in implementation if TypeScript name collisions arise with generic paginated `Page<T>`; the Browser fixture imports its hypertext `Page` from contracts. A stream capability is parameterized by its element schema; its `subscribe` is mediated by the broker and may coalesce/reset according to the documented stream policy.

## 17.2 Clipboard and file-oriented actions

Clipboard is a small service with ordinary typed methods, not a required executable IR. `clipboard.set({items})` accepts bounded MIME-tagged blob/text values from an authorized app; `clipboard.read({mime})` returns a scoped result. Support text, PNG and internal file references. The OS's internal clipboard is not the same as the browser/host clipboard; host read/write requires trusted user interaction and browser permission handling. Never persist a live file capability as clipboard bytes. Copy/paste may retain a revocable session grant with clear ownership, or copy content into a new blob. Menus dispatch generic Cut/Copy/Paste commands; focus and editor adapter decide the target. An application can register actions such as `image.resize` or `document.exportMarkdown` through `app.action` and `registry.perform`, with typed arguments and explicit consent where effects warrant it. Do not create global callable JS function registries.

## 17.3 A minimum reusable widget acceptance fixture

A useful test app can be a reading-list manager. Define records `{id,title,url,done}`; render a form, keyed list, toggles, a filter and a detail panel. Use a generic `input` change event, `button` click capture, `checkbox` change, `ui.model` state, Action `if`, `each`, list constructors, and Documents or Files persistence. Import the bundle from a generated JSON file. It must have no dependency on the synthesis or graphics service. A second fixture uses the same components to build a grid of arbitrary records (e.g. an inventory or calendar). That tests that the renderer serves a developer, rather than a predetermined demo.

## 17.4 Reference implementation reading order

1. [Pinned Pulse workbench](https://github.com/wesen/2026-12-13--pulse-ir/tree/5db3037b452d1b8031bdf4545efe456ba85b228a): inspect `workbench/README.md`, `build.mjs`, `toolkit.mjs`, `package.json`, `builder.ts`, `examples.ts`, `audio.ts`, `inspection.ts`, `pulse/compiler-ctk.worker.mjs`, `pulse/processor.worklet.mjs` and `check.ts`.
2. [PULSE-002 design notes](https://github.com/wesen/2026-12-13--pulse-ir/tree/5db3037b452d1b8031bdf4545efe456ba85b228a/ttmp/2026/12/12/PULSE-002--programmable-pulse-workbench-and-interactive-compiler-graphs): author worker vs compiler worker, revision-aware source selection, origin tracking and profiling. The pinned ticket notes include remaining end-to-end UI work; inspect current tests rather than assume completion.
3. [Pinned compiler-toolkit](https://github.com/go-go-golems/compiler-toolkit/tree/3d992083636851c43c436425178d47c0ee950d98): `packages/toolkit/src/frag.ts`, `std/passes.ts`, `std/dataflow.ts`, `lower.ts`; `packages/mid/src/ir.ts`, `verify.ts`, `numeric.ts`, `opt/ranges.ts`; `packages/backend/src/wasm/`. The exact APIs in this repository are distinct from the proposed SDK.
4. Prior **Pulse: Verified Mobile Computation** textbook and **PatchOS 0.1 Design and Implementation Handoff**. Use the former for Pulse semantics and proofs; use the latter for the original multi-service prototype. This edition supersedes its deliberately small UI and project-storage assumptions.

## 17.5 Browser implementation references

The following primary documentation is useful when implementing the actual adapters and capability boundaries. Browser behavior must be tested against the chosen target, especially local-file mode.

- [MDN: IndexedDB transaction durability](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/durability) — commit durability hints; do not promise disk guarantees the browser does not give.
- [MDN: StorageManager and persistence](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager), [persist()](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist) — storage estimates, origin-private directory, user-agent persistence policy; persistence request is a main-window operation.
- [MDN: File API](https://developer.mozilla.org/en-US/docs/Web/API/File_API) — user-provided files, blobs and worker-accessible file data.
- [CodeMirror 6 reference](https://codemirror.net/docs/ref/) — EditorState, EditorView, ChangeSet, transaction and update-listener APIs for the generic document adapter.
- [MDN: AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet) and [process()](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorkletProcessor/process) — secure-context caveats, actual rendering thread and block-size contract.
- [MDN: iframe](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe), [CSP frame-ancestors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors), [X-Frame-Options](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Frame-Options) — limitations of embedded browsing and sandbox policy.
- [MDN: CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP) — design policies for trusted shell, bundled workers, Wasm and optional network edition; test actual policies, do not rely on a diagram.

## 17.6 Decisions and limitations to keep visible

This is a concrete implementation proposal, not an implemented operating system. The public interfaces, budgets, source listings and IR wire shapes are design contracts. The repository reference was inspected in the preceding design work; it was not built or tested for this edition, and the newer Synth Studio implementation was not inspected. The JavaScript sketches were syntax-checked independently, but not executed against an SDK that does not yet exist. They require the described schemas, adapters, omitted secondary handlers and integration tests. The performance targets are engineering goals, not measured results. The first browser release deliberately uses DOM windowing, trusted host adapters, IndexedDB, an asynchronous broker, reference interpreters for most control IRs, and existing CTK/Wasm lowering for Pulse plus a numerical Brush backend. It does not promise hardware isolation, general external website embedding, hard real-time scheduling, arbitrary third-party JS sandboxing, POSIX compatibility or universal source-language compilation.

The choice that matters most is the public development surface. A useful workstation must expose enough generic operations, state, widget composition, async effects, file and resource APIs that a new app is simply another bundle of JavaScript-authored service programs. The OS should not need to be modified to know what the application is.
