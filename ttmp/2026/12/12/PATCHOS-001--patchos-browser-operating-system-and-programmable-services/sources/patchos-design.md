# PatchOS

**Design and implementation handoff**  
A live, programmable service operating environment in a single browser document

**Version:** 0.1 — proposed MVP architecture  
**Reference baseline:** `wesen/2026-12-13--pulse-ir` at `5db3037b452d1b8031bdf4545efe456ba85b228a`  
**Audience:** implementer familiar with TypeScript, compiler-toolkit, browser workers and compiler IRs  
**Deliverable:** a self-contained `dist/patchos.html`, with reproducible source and tests

> **Decision in one sentence.** Build a small desktop whose applications are bundles of verified programs installed into several cooperating services. Make the live execution, authority, IPC and compiler transformations inspectable; do not build a conventional OS emulator or a general-purpose VM first.

This is an implementation-oriented design, not a report of code already built. Proposed API names, dialect syntax, limits, tests and packaging below are specifications for the implementer to adapt. The existing Pulse workbench is the starting point, not a requirement to preserve its internal API or every prototype decision. Compatibility with upstream CTK is not a goal for this experiment; keep any required compiler changes small, reviewable and covered by tests.

## Contents

1. [Product and acceptance demo](#1-product-and-acceptance-demo)
2. [Reference implementation and reuse](#2-reference-implementation-and-reuse)
3. [System architecture and runtime](#3-system-architecture-and-runtime)
4. [Kernel, authority and IPC](#4-kernel-authority-and-ipc)
5. [IR design and compiler infrastructure](#5-ir-design-and-compiler-infrastructure)
6. [UI service: trees and event programs](#6-ui-service-trees-and-event-programs)
7. [Synth service: a programmable score compiler](#7-synth-service-a-programmable-score-compiler)
8. [Audio service: Pulse and the live graph](#8-audio-service-pulse-and-the-live-graph)
9. [Graphics service: programmable frame kernels](#9-graphics-service-programmable-frame-kernels)
10. [Telemetry service: programmable observation](#10-telemetry-service-programmable-observation)
11. [End-to-end application bundle](#11-end-to-end-application-bundle)
12. [Desktop UX and inspection](#12-desktop-ux-and-inspection)
13. [Storage, revisions and failure recovery](#13-storage-revisions-and-failure-recovery)
14. [Code organization and single-file build](#14-code-organization-and-single-file-build)
15. [Testing and implementation sequence](#15-testing-and-implementation-sequence)
16. [Security boundaries, trade-offs and future work](#16-security-boundaries-trade-offs-and-future-work)
17. [Reference index and handoff checklist](#17-reference-index-and-handoff-checklist)

# 1. Product and acceptance demo

## 1.1 What PatchOS is

PatchOS is a miniature capability-oriented operating environment hosted by the browser. It has application lifetimes, isolated logical service contexts, an IPC broker, resource accounts, a desktop, a persistent project format and a programmable interface to each interesting service. The browser substitutes for device drivers, rendering and process infrastructure. There is no guest kernel image, no CPU emulator, no POSIX layer, no WebAssembly system interface and no server.

The defining property is **computation moves to the service that owns the relevant resources**. A button does not invoke a callback in an application worker. It invokes a verified event program in the UI service. That program can send a score program to the synth service, which produces a phrase plan and a Pulse program. Audio executes the latter in a worklet. A graphics service renders a user-defined visualization from authorized analysis snapshots. Telemetry runs its own client-defined aggregates over the messages and lifecycle events that the kernel publishes.

This is more than a WebAudio playground with a desktop skin. There must be an actual broker, typed endpoint authority, service-local program installation, separate verification rules and an observable chain of computation. Conversely, it is not necessary to invent a complete operating system abstraction for every browser feature. The services are the experiment.

## 1.2 The flagship demonstration

On opening the HTML, the user sees a desktop with three dockable applications and a small status bar. No network is required. The page starts silently; the user clicks **Enable audio** once to unlock the browser audio context. Patch Studio already contains a loaded but stopped instrument and an editable sixteen-step bass sequence.

| Step | User action | Actual system action |
|---|---|---|
| 1 | Open Patch Studio | Install View and Event programs into the UI service; allocate scoped channels and a project account. |
| 2 | Click Play | An installed UI handler sends a typed `Play` request carrying a `ProgramRef<score/1>` to Synth. |
| 3 | Listen | Synth validates the score, computes its note events, generates Pulse, and asks Audio to install it. Audio stages a voice, acknowledges its active revision, then runs the worklet. |
| 4 | Drag Tone | UI sends a bounded numeric control update; Synth forwards it to the correct Audio voice and revision. Existing filter state survives. |
| 5 | Edit score or filter | IR Studio verifies and compiles a new immutable draft. Failed drafts leave playback unchanged. Applying a new score generates a replacement phrase and processor. |
| 6 | Watch the scope | Audio publishes bounded waveform/energy snapshots; a custom Frame program turns them into geometry for a canvas. |
| 7 | Inspect the path | System Inspector highlights the actual IPC events, capabilities, program revisions, proof facts, resource counters and lowering lineage. |
| 8 | Revoke the synth grant | A stale UI handler cannot initiate new playback. Revocation and application shutdown have defined effects on already-owned resources. |
| 9 | Export and reopen | Save a portable project containing source/wire programs and logical connections, not live capability tokens. Reopening reconstructs fresh grants. |

**Acceptance demo:** after provisioning, the app's authoring worker may be terminated. Play, Stop, Tone, the scope and the system monitor still function through installed service programs. No application-specific JavaScript callback runs on a button click. A trusted renderer's generic event adapter is fine; it must route an event into the UI interpreter rather than implement the synthesizer behavior itself.

## 1.3 Scope and deliberately deferred features

| Build in v0.1 | Defer |
|---|---|
| Browser desktop with three first-party apps | Arbitrary applications or an app store |
| Five programmable services: UI, Synth, Audio, Graphics, Telemetry | Programmable filesystem, database, network and workflow services |
| Small trusted kernel/broker and project storage | Hardware emulation, syscall compatibility, preemptive guest scheduling |
| JSON service-specific wire formats and small builders | A universal source language or universal service bytecode |
| Asynchronous request/reply and bounded notifications | Synchronous cross-service calls, general distributed transactions |
| Fixed-size typed arrays, records and bounded strings | Garbage-collected heap, unrestricted recursion, arbitrary pointers |
| Interpreter for control services; CTK Wasm for DSP | Native code, JIT for every dialect, GPU compute, shared-memory fast path |
| One mono instrument, looped score, optional WAV input | Polyphony, live MIDI, microphone, sample-accurate interactive note-on/off |
| Import/export project JSON; optional local persistence | Multi-user collaboration and remote installation |
| Measured performance and abstract resource bounds | Formal proof of the compiler or hard real-time guarantees |

**Product rule:** prioritize one complete cross-service path over six impressive but disconnected demos. A pretty waveform is less important than a waveform that can be traced to an authorized installed Frame program.

## 1.4 Default technology choices

Use TypeScript (and the existing Pulse `.mjs` modules), React and the CTK workbench dock/panel components if practical, CodeMirror for an editor, esbuild for browser bundling, and Node 24 / pnpm 10 for reproducibility with the existing project. Package service workers and the worklet into the HTML. A clean browser profile must be able to run the artifact from a local file in the supported Chromium baseline. Also provide a development HTTP mode.

The implementer can use an alternative UI toolkit if it reduces work. The important requirement is to preserve the workbench's revision-aware selection and real compiler reports, not to clone its CSS. No remote fonts, scripts, assets or APIs may be required for the packaged demo.

# 2. Reference implementation and reuse

## 2.1 Inspected baseline

The reference repository is [wesen/2026-12-13--pulse-ir](https://github.com/wesen/2026-12-13--pulse-ir), branch `main`, inspected at commit [`5db3037b`](https://github.com/wesen/2026-12-13--pulse-ir/tree/5db3037b452d1b8031bdf4545efe456ba85b228a). It pins the `compiler-toolkit` git submodule to [`3d992083`](https://github.com/go-go-golems/compiler-toolkit/tree/3d992083636851c43c436425178d47c0ee950d98). The observations below come from the repository tree and source files, not from running that checkout. In particular, the workbench's tests and documented direct-file playback route are useful integration targets, not independently reproduced results here. The PULSE-002 task list still has an open end-to-end UI verification item.

| Existing file under `workbench/` | What it provides | PatchOS reuse decision |
|---|---|---|
| `build.mjs`, `toolkit.mjs` | esbuild bundles; CTK `singleHtml` / `packBlob`; build-time patch for Wasm origin tracking | Reuse single-file build pattern; keep patch or advance a tested CTK pin. |
| `pulse/src/model.mjs`, `verify.mjs`, `analysis.mjs`, `u32.mjs` | Pulse/1 decoder, scalar semantics, verification, bounded analysis | Vendor or share as an independently testable package, without broadening the wire grammar. |
| `pulse/src/ctk.mjs` | `Pulse`, `buildPulse`, `lowerToMid`, `compileCTK`, `installCTK` | Use the real CTK path for Audio, not a second production Wasm compiler. |
| `pulse/src/runtime.mjs` | Reference interpreter / Wasm runtime | Differential tests and deterministic offline stepping. |
| `pulse/compiler-ctk.worker.mjs` | `install`, `installed`, `rejected`, offline `measure` protocol | Adapt behind the broker. Maintain artifacts by bounded revision cache rather than one global current program. |
| `pulse/processor.worklet.mjs` | Fixed memory ABI, parameter slots, finite/clipped output, trap handling | Reuse checked initialization and processing; add explicit voice/generation ownership. |
| `audio.ts` | `phrase`, `Player`, looping buffer source, dry/wet and master gain, analyser | Reuse as trusted Audio host. Split phrase-plan preparation from rendering. |
| `inspection.ts` | Pulse/Mid/Wasm rows, input/user edges, origin tracking, access proofs, measurement | Normalize into a common inspection contract; preserve actual IDs and source sites. |
| `builder.ts`, `examples.ts`, `author.worker.ts` | Fluent author API, components, state, controls, documentation, score/voice authoring utilities | Reuse ideas and examples. Run only trusted local JS in disposable author workers; output wire data. |
| `app.tsx`, `pulse.css` | React/Redux workbench UI, dock, editor and scope/playback concepts | Use as a visual starting point. Replace direct application-to-compiler logic with broker-mediated provisioning. |
| `check.ts`, `check.mjs` | Preset comparison, source-origin checks, offline profile checks, author-builder smoke tests | Keep these and expand the suite across service boundaries. |

The existing Pulse code defines a small `u32` / `f32` / `bool` IR, explicit `repeat`, fixed typed memory regions, `verify`, and a CTK lowering that introduces loops only after validation. Do not replace this with client-supplied `mid` or client-supplied Wasm. All future services should follow the same principle: their own accepted computation model is the security interface.

The workbench's source generator currently builds a phrase into an audio buffer on the trusted host side, so a file and a generated phrase share the same looping transport. That is an excellent shortcut for v0.1. Do not promise a full live synthesizer in the first version. Make a score service that controls this existing transport and produces a verified DSP program; sample-accurate voice scheduling can follow.

## 2.2 Preserve useful implementation patterns

- **Separate authoring, compiling and executing.** A JS builder is a convenience for the local author, not a runtime privilege. A compiler worker receives serialized data, validates it, and owns its executable artifacts. The worklet receives only broker-authorized compiled modules from trusted code.
- **Immutable accepted revisions.** Editing the draft does not change playback. An accepted compiled revision can be inspected without being active. Each command that mutates a live instance includes the generation or revision expected by the caller.
- **Source-to-runtime lineage.** The existing `inspection.ts` projects rows from actual CTK values and actual Wasm instructions. It follows `origin()` to map emitted code to earlier stages. Retain stable row keys scoped to a revision and stage. If a source location is missing, link to the wire instruction, not a fabricated position.
- **One build artifact.** The current `singleHtml` build embeds worker sources as packed blobs, uses a data URL for the file-mode worklet, and allows Wasm compilation through CSP. Keep that approach for the first release and explicitly test the supported browser.
- **Separate live controls from structural edits.** A slider adjusts a checked parameter slot. A history-length change alters the memory layout and needs a new verification/compilation/install transaction. Do not recompile audio on every slider movement.

## 2.3 What to change rather than preserve

The existing workbench is a single-purpose application. It can trust its own UI code and knows its current player. PatchOS needs service identities, per-owner accounts, per-install revisions, typed endpoints, revocation and an installation protocol. Port the old functionality into these new boundaries rather than simply adding service tabs around one global `Player`.

The source authoring model in PULSE-002 explicitly treats JavaScript as trusted local code. Maintain that distinction. Arbitrary JS in a dedicated worker is not a secure sandbox; a worker can still have browser-origin authority and perform computation or communication. Imported projects contain inert IR and metadata by default. Do not execute included JS automatically, and never give an author worker the kernel control port or a compiler worker's private state.

# 3. System architecture and runtime

## 3.1 Logical service topology

```text
                 Trusted desktop shell / host adapters
           DOM, Canvas, audio gesture, import/export, dock
                                  |
                           Kernel / broker
               identities, authority, IPC, accounts, trace
               /        /         |        \          \
             UI      Synth       Audio    Graphics   Telemetry
             |         |          |           |          |
       View/Event    Score     Pulse IR    Frame IR    Agg IR
             |         |          |           |          |
          DOM patch  phrase    AudioWorklet Canvas    snapshots
                    plan+IR        |
                                   +-- analysis snapshots --+
```

All communication between programmable services travels through typed kernel endpoints. Renderer commands and the audio worklet's PCM buffers are trusted host-adapter channels, not general guest IPC. The kernel never receives per-sample audio and never executes guest arithmetic on the real-time path.

**Logical services versus browser execution contexts.** A service is a logical authority owner. It need not have exactly one thread. Audio, for example, comprises a control-plane compiler worker, trusted main-thread WebAudio graph adapter and a worklet. Graphics has a worker-side Frame interpreter and a main-thread canvas renderer. Several logical services could share a trusted worker in a test harness; that is not the desired production-demo topology.

## 3.2 Placement and ownership

| Component | Browser execution context | Owns / performs |
|---|---|---|
| Kernel | Main-thread trusted TypeScript | Endpoint registry, handles, fair queues, app lifetime, accounting, trace routing |
| Desktop shell | Main thread | DOM, CSS, window manager, user gesture, trusted native host adapters |
| UI | Dedicated worker | Installed views/handlers, widget state, event interpreter, tree patches |
| Synth | Dedicated worker | Score verifier/interpreter, plan generation, synth session state, authorized Audio requests |
| Audio control | Dedicated compiler worker + main-thread audio adapter | CTK artifact cache, validated controls, audio graph, plan activation |
| Audio execution | AudioWorklet | One private Wasm instance per voice/processor, current control values, sample processing |
| Graphics | Dedicated worker | Validated Frame program, bounded geometry, latest permitted analysis snapshot |
| Telemetry | Dedicated worker | Restricted event stream, installed aggregators, timed snapshots |
| IR Studio authoring | Disposable worker | Optional trusted local source-to-wire builder, no guest service port |
| Project store | Trusted shell adapter | JSON import/export and optional browser-local storage |

Use one `MessageChannel` per trusted service connection to the kernel, or a dedicated `Worker` message port with equivalent routing. The kernel knows the sender from the port registration; an incoming `senderId` string is never authoritative. The UI/Graphics workers cannot directly obtain the DOM or arbitrary audio ports. Only validated commands reach host adapters. Worker boot code is trusted and bundled.

## 3.3 Two execution planes

**Control plane:** application installation, capability binding, score evaluation, compiler passes, asynchronous service requests, errors and inspection. It can allocate bounded objects and be paused. It can use JS interpreters; compiler work is isolated from the main rendering thread.

**Data plane:** AudioWorklet processes sample blocks. Browser WebAudio nodes carry PCM. Graphics executes at a bounded display rate on compact data snapshots. Telemetry receives sampled/batched events. No per-sample requests, no arbitrary service calls from the worklet, no compiler work on that thread, no blocking on a guest callback.

Use `postMessage` and transferable buffers where appropriate. Structured-clone a trusted `WebAssembly.Module` to the worklet. Do not require `SharedArrayBuffer` in v0.1; cross-origin isolation and direct-file delivery would complicate deployment. A future hosted mode can add shared buffers with an explicit ownership protocol and measure whether they help. The asynchronous control plane must remain correct without shared memory.

## 3.4 Scheduling model

Services execute short event turns. The kernel maintains a queue per owner and drains them round-robin, with a capped number of dispatches per browser task. Each service has a bounded ingress queue and at most one state-mutating handler turn per installed instance. UI and Synth turns cannot await a reply while holding a lock or keeping a worker event loop blocked. A reply is a subsequent event correlated by a request ID. Compilers run as separate jobs with a wall-clock watchdog and input/analysis limits.

There are two clocks: a logical event sequence number assigned by the broker, and audio time from the `AudioContext` (sample rate and frame counters). Wall-clock performance data is observational, not ordering authority. Graphics can render the newest available snapshot; a skipped frame is preferable to a queue of old frames. Deterministic tests use injected logical time, fake service adapters and fixed input buffers.

This is cooperative scheduling inside the simulated environment. Neither Workers nor the browser scheduler guarantee bounded physical CPU time or a hard audio deadline. The worklet's verification budget is an abstract computation bound; resource policy and actual measurement are separate.

# 4. Kernel, authority and IPC

## 4.1 Objects and handles

The kernel is small, trusted and not itself programmable in v0.1. It owns the authority table. A capability is a kernel-managed reference to an object with a set of rights; it is not a string naming a service, and it is not an integer that a guest may invent. Suggested types:

```ts
type OwnerId = string;        // allocated by the kernel
type ObjectId = string;       // never an authorization token
type Right = 'invoke' | 'observe' | 'install' |
             'control' | 'delegate' | 'destroy';

type Grant = {
  id: string;                 // kernel-internal grant id
  holder: OwnerId;            // specific service-instance principal
  object: ObjectId;
  iface: string;              // e.g. synth.control/1
  methods: readonly string[]; // allowlist, not wildcard
  rights: readonly Right[];
  parent?: string;            // provenance / revocation tree
  generation: number;
  live: boolean;
};
```

Do not serialize these grant records into programs. Each installed program has an import table: symbolic names such as `@synth` resolve to trusted grants at installation. The verifier checks that an `ipc.send` operation names an import with the correct request schema and method. At execution, the interpreter asks its trusted service runtime to send on behalf of the current installed program. The broker checks that the grant belongs to that service instance, is live, matches the current generation, and permits the operation and target object.

For ease of implementation, make guest `Cap<I>` and `ProgramRef<D>` opaque typed slots rather than general numeric SSA values. A slot cannot be created by casting, arithmetic, JSON deserialization, or a user-provided object id. A program can choose among allowed slots via a typed branch. The trusted host can bind a new slot only through the installation/provisioning path. A guest cannot put a grant into arbitrary structured data; a schema explicitly describing a capability-transfer operation is required.

A `ProgramRef<D>` refers to an immutable blob in a bounded program store. It carries dialect/version and optionally an interface signature, but possession of a reference is **not** permission to install it. Installation requires an appropriate service endpoint and resource budget. The destination validates the actual blob and binds its own import table. Do not trust the author compiler, metadata or a claimed `verified` flag. A local hash/cache hit is an optimization, never an authorization decision. The broker resolves references itself; blobs and their import requirements are never implicitly accompanied by live grants. The trusted Synth runtime may register a generated Pulse blob in the same project’s program store under that project’s byte quota. The kernel returns a fresh typed reference with parent score revision metadata; this does not grant install rights. Guest Score instructions cannot create references or change bindings directly.

## 4.2 Authority provisioning and lifecycle

Each application has a root owner account, logical app ID and a registry of child objects. A trusted shell loads a first-party bundle, validates its manifest, allocates endpoints and grants requested capabilities using explicit policy. For imported projects, show the requested grants and require confirmation before any effectful install or playback. In v0.1, no arbitrary network or filesystem authority is available to guest IR.

Example authority graph for Patch Studio:

```text
Patch Studio account
  UI instance
    @synth : SynthControl/1 { Play, Stop, SetTone }
    @status : observe SynthStatus/1
    @score : ProgramRef<score/1>
  Synth session
    @voice : AudioVoice/1 { Prepare, Activate, Cancel, Stop, Set }
    @notify : publish SynthStatus/1 (session topic only)
  Frame instance
    @samples : observe AudioAnalysis/1 (this voice only)
    @surface : draw CanvasSurface/1 (this window only)
  Telemetry instance
    @events : observe TraceStream/1 (project scope)
    @metrics : publish Metrics/1 (project topic only)
```

A separate trusted System Inspector may receive a read-only global diagnostics capability. Installing a custom aggregator does not automatically convey that capability. Use synthetic or redacted metadata for global traces; payload contents, file contents and other owners' samples are not global observability by default.

Delegation, when needed, is a kernel operation that derives a new grant with a subset of rights and method names. v0.1 can keep dynamic delegation restricted to trusted provisioning; the only guest communication is invoking bound endpoints and sending permitted program references. Preserve the parent relation for the Capability Explorer. Revocation invalidates the grant and its descendants for future use, including revalidation when queued messages dispatch. Explicit object destruction separately cancels work and tears down resources. Revocation is not rollback of already completed effects. Provide **Revoke and stop** for revoking the app's grant tree and closing its active voice, subscriptions and installed programs. A plain control grant revocation does not automatically undo an already started voice.

## 4.3 Endpoint interfaces and request/reply

Define service endpoints as versioned discriminated unions. Validate message shape, number ranges, strings, lists and ownership of referenced objects on arrival. Use a fixed registry, not property lookups on arbitrary input. No generic `call(serviceName, methodName, args)` callable from guest code.

```ts
// Illustrative API; the broker resolves imports and inserts identity.
type Request = {
  version: 1;
  requestId: string;
  targetSlot: string;
  method: string;
  body: unknown;
  expectedGeneration?: number;
};
type Reply =
  | { requestId: string; ok: true; result: unknown }
  | { requestId: string; ok: false; code: string; detail: string };
type Notification = {
  topic: string;
  sequence: number;
  value: unknown;
};
```

`Request` is the service-runtime-to-broker shape, not the literal guest IR. It carries the current instance in trusted port/context metadata. The broker allocates canonical request IDs and records requester, target, method, account, causal trace ID, epoch, deadline, and pending reply route. Replies are accepted only from the selected target service and routed only to the corresponding request; unknown, duplicate or stale replies are dropped. Notifications are delivered only to authorized subscribers. All error messages are bounded plain text. Never route `Error.stack` or arbitrary internal objects across a guest boundary.

```ts
interface SynthControlV1 {
  Play: { score: ProgramRef<'score/1'>; bpm: number; tone: number };
  Stop: Record<string, never>; // cancel desired and active session
  SetTone: { expectedGeneration: number; value: number };
}
interface AudioVoiceV1 {
  Prepare: { scorePlan: ScorePlan; pulse: ProgramRef<'pulse/1'> };
  Activate: { candidate: string; expectedGeneration: number };
  Cancel: { candidate: string };
  Stop: { expectedGeneration: number };
  Set: { expectedGeneration: number; name: 'tone'; value: number };
}
```

`candidate` is a short-lived Audio-owned prepared-object reference, scoped to the Synth session, account, request and expiry. A successful Prepare reply includes this reference, the current Audio generation expected by Activate, the accepted Pulse revision and its bounded report summary. A successful Activate reply includes the newly active generation. Keep the prepare/activate/cancel sequence explicit: it is not a synchronous nested call. It is not a bearer string that arbitrary services can use. Replies and notifications are also versioned. In UI, `Play` acknowledges a request and later emits status (`preparing`, `playing`, `failed`, `stopped`). The user sees confirmed state, not an optimistic boolean toggle masquerading as active audio. One possible status wire is `{ session, statusSeq, requestId?, phase, desiredGeneration, activeGeneration?, diagnostic? }`, where `statusSeq` is strictly increasing per session and `activeGeneration` is absent if no voice is active. The UI ignores older status records and derives `playing` from the presence of an active voice, including during a failed replacement. Kernel-generated terminal errors clear a matching pending request even if Synth never receives it.

## 4.4 Program installation protocol

Every service implements a small lifecycle interface in trusted host code: validate, prepare, activate, inspect, remove. A service may interpret its IR rather than compile it. The kernel does not need to understand the instruction set.

```ts
interface ServiceHost<D, Plan, Artifact> {
  readonly dialect: D;
  decode(wire: Uint8Array): unknown;
  verify(decoded: unknown, bindings: Bindings,
         policy: ServicePolicy): Verified<Plan>;
  prepare(verified: Verified<Plan>): Promise<Artifact>;
  activate(artifact: Artifact, expectedGeneration: number): Instance;
  inspect(instanceOrCandidate: InstanceRef): InspectionReport;
  dispose(ref: InstanceRef): void;
}
```

`Verified<T>` is an internal sealed or branded object created only by that verifier. A TypeScript brand is useful for programmer errors, not a runtime security primitive; the boundary must check object identity (e.g. `WeakSet`), immutable data and ownership. Keep handles to live artifacts in trusted service state. Guest-visible inspection data is a detached projection and cannot mutate the compiler or interpreter.

Transaction: (1) authorize and reserve candidate budget; (2) copy and decode inert blob; (3) verify against service-owned ABI/bindings; (4) prepare artifact off the render thread; (5) return a report and candidate handle; (6) on an explicit authorized activation, compare generation, install the new instance, then release the previous resources. Candidate failure, cancellation, timeout or stale revision releases its reservation. A late reply never activates a stopped or replaced session. The install process may span asynchronous requests but no arbitrary code or raw executable bytes are accepted from guest senders.

## 4.5 Local and global resource policy

These are **initial tuning defaults**, not measured capacities. Keep all limits in one trusted policy module with stricter per-service defaults. Never take resource limits from an untrusted wire file. The existing Pulse profile is the exception: preserve its actual limits and allow the kernel to impose smaller aggregate budgets.

| Resource | Suggested v0.1 cap |
|---|---|
| Applications / installed instances | 8 apps; 32 installed program instances total |
| Wire object | 128 KiB per program; bounded nesting, operations, strings and collections |
| App inbox / pending calls | 64 queued messages; 16 outstanding requests |
| Control-plane sends | 4 per event turn; 128 accepted per second per app (token bucket) |
| Causal message chain | 12 service hops, 64 generated messages per root event |
| Compile work | 1 active job per owner; 2 cached candidates per service/instance; timeout and cancel |
| UI | 256 nodes per window, 64 writes and 4 sends per turn |
| Synth | 64 note steps, 20,000 abstract work, phrase duration <= 16 s |
| Audio | 1 active mono voice initially; Pulse profile <= 20,000 work / 4 KiB state |
| Graphics | 128 primitives/frame, 30 fps, <= 256 KiB surface commands/snapshot data |
| Telemetry | 32 counters/slots per aggregator; 10 Hz snapshots; 2,048 trace records |
| Program store | 2 MiB wire text per project; bounded reports and artifacts |

A per-app token bucket is shared by all descendant service programs, so splitting work across services does not evade accounting. Count generated messages and charge a causal root budget carried by kernel metadata. Replies are terminal protocol traffic, but still subject to bounded queues and accounting. Periodic clocks and genuine user gestures create new roots only through trusted sources; quotas prevent a guest from manufacturing them. Coalesce latest-value control updates, analysis snapshots and UI render invalidations. Do not silently drop ordered state-changing commands; reject them with `E_BACKPRESSURE` or cancel their pending operation. Reserve a small bounded control lane for stop/revoke/cleanup so a flooded queue cannot indefinitely prevent disposal.

The key distinction: each local IR invocation can be bounded, yet two services may repeatedly send each other messages. A broker-level causal budget and rate limits constrain event amplification, while app-lifetime policy limits recurring subscriptions. Static cost alone is not a distributed termination proof.

# 5. IR design and compiler infrastructure

## 5.1 Do not build a universal IR

Each service owns its closed instruction vocabulary, resource model, entry signatures, verification rules and version. Reuse the compiler machinery as a library. Do not serialize arbitrary CTK objects, send `mid` directly to services, define a service as an opcode whitelist over all of `mid`, or smuggle general JavaScript into a helper.

| Dialect | Computational model | Accepted effects | Backend in v0.1 |
|---|---|---|---|
| `view/1` | Retained, finite component tree | Read typed state; construct widget description | Interpreter + generic DOM renderer |
| `event/1` | Small typed SSA turn with bounded iteration | Read/write UI-owned state; typed asynchronous send | Interpreter |
| `score/1` | Bounded step program producing a phrase | Read score parameters, emit notes/rests | Interpreter + trusted Pulse/plan builder |
| `pulse/1` | Existing bounded imperative SSA | Read input, write output, private state | CTK -> mid -> Wasm -> AudioWorklet |
| `frame/1` | Bounded numerical geometry generation | Read sample snapshot, emit authorized primitives | Interpreter + Canvas renderer |
| `agg/1` | Bounded event reducer | Read permitted event, update private state | Interpreter |

It is fine for View to be declarative and Event to be more generic. Use operations that express ordinary arithmetic, conditions, array indexing and state; reserve service-specific instructions for effects or resource semantics. A Frame program may compute its own curve; do not make it only a `waveform` widget opcode. An aggregator may implement a custom histogram; do not make it only an enumerated list of built-in statistics. A Score program may compute a note sequence from an index rather than only serialize an array of notes.

## 5.2 Small reusable validation parts

Extract from Pulse and CTK as the second implementation needs them. Start with functions, not a framework whose type system anticipates every future service.

| Part | Suggested reusable API / behavior |
|---|---|
| Strict wire reader | Closed objects, exact required fields, byte/nesting/node limits, safe identifiers, finite numbers and bounded strings. Never merge untrusted objects into prototypes. |
| Typed SSA | Value definitions, block-local dominance or CTK `verifySSA`, edge arity/type checks, explicit terminators. |
| CFG structure | Reachability, SCC detection, acyclic control flow; reject recursion and indirect call targets. |
| Scalar semantics | Share Pulse `u32` wrap and f32 rounding rules; comparisons yield bool; no host coercion. |
| Interval domain | Conservative u32 ranges, known masks, overflow handling, branch refinement. |
| Typed regions | Static identity, element type, length, permissions, lifetime; prove indices or lower an explicit checked operation. |
| Bounded iteration | `repeat n` with index and accumulator; literal count bounded by policy; explicit call graph. |
| Effects | Operation-specific required authority, e.g. read field, state write, emit command, send method. |
| Work summaries | Longest acyclic path, bounded iteration multiplication, separate counts for messages/geometry/state. |
| Inspector projection | Stable source/operation IDs, proof diagnostics, call edges, provenance, cost and immutable revision. |

The Pulse profile uses `u32`, `f32`, `bool`, static named regions, at most 24 functions / 96 blocks / 2,048 ops, repeat bound 1,024 and an abstract analysis cap of 100,000. The first new dialect may reuse the same block-local SSA wire conventions. Do not automatically permit every Pulse operation or limit in another dialect. The new verifier's semantics are authoritative. If a common helper changes, regression-test all consumers including Pulse.

For an independent CTK IR definition, use `tk.ir(...)`, `tk.frag.edges` and service-specific operation metadata/eval functions. Reconstruct it only after strict decoding; use `tk.std.verifySSA` and generic graph utilities for structural checks. Some service IRs may be small enough to interpret their decoded AST directly. A full CTK projection is desirable for Event, Score, Frame and Agg for inspection, but not a launch blocker if the initial verifier and executable semantics are clear. The accepted wire grammar remains independent of both representations.

## 5.3 Validation judgments and interpreter semantics

A service verifier should answer the following, with useful diagnostics: (a) is the module structurally well-formed? (b) are all operation types correct? (c) are all effects permitted by bound resources and capabilities? (d) can the program exceed memory, event or work limits? (e) are runtime dynamic checks specified for unproven values? A typical report describes a sound upper bound on work, not a guarantee that a program's algorithm is mathematically correct.

For acyclic CFGs, cost at a block is its instruction cost plus the maximum successor cost. For a bounded `repeat n` using a verified body, add setup plus `n` times the body and loop overhead. Apply the same structural analysis separately to sends, emitted records or primitive count. Treat accumulator values conservatively on repeated iterations, unless an invariant is proved. Use integer-safe arithmetic or saturating cost arithmetic against a cap, not a floating-point sum that can overflow a policy budget silently. Limit verification effort itself. If analysis cannot establish an invariant, reject, or define an explicit dynamic check such as `read_or_zero` with semantics included in the cost.

Every interpreter should run with an independently enforced turn fuel counter and use ordinary safe array operations. State updates and effects should follow the dialect's specified failure policy; for Event and Frame, stage effects and commit only after a successful turn where practical. State and outbound effects can be committed locally into an outbox atomically; remote delivery can still fail, and must have a defined status. Do not assume that a bounded number of ops guarantees correct results, prevents NaNs, or determines CPU time.

## 5.4 Compilation and inspection contract

```ts
type InspectionReport = {
  dialect: string; revision: string; instance?: string;
  accepted: boolean; diagnostic?: Diagnostic;
  manifest: { stateBytes: number; abstractWork: number;
              maxSends?: number; maxEmits?: number };
  stages: readonly StageSnapshot[];
  proofs: readonly ProofFact[];
  compileMs?: number; wasmBytes?: number;
};
type StageSnapshot = {
  stage: string; rows: readonly Row[]; edges: readonly Edge[];
};
type Row = {
  id: string; text: string; op: string; fn?: string; block?: string;
  sourceSite?: { line: number; column: number; end?: number };
  origins: readonly { stage: string; id: string }[];
};
```

These are new API proposals inspired by `workbench/inspection.ts`. A proof fact should distinguish `proved`, `runtime-checked`, and `unknown/rejected`. Do not mark all source values green simply because the module was accepted. Record bounds and access permissions at the relevant instruction. CTK provenance should come from `origin()` and emitter contributor maps; an interpreter can emit true wire IDs and counters. Different dialects have different stages: View tree, Event SSA, Score events/plan, Frame geometry, Agg state, Pulse/Mid/Wasm. Show those differences, not fake Wasm for interpreted code.

For Audio, use `installCTK(wire)` from the existing implementation: verify Pulse, reconstruct a custom CTK IR, lower into trusted `mid`, run CTK structural/type checks and emit real Wasm. Preserve the fixed Wasm ABI. Optimize only with a tested semantics-preserving pipeline. The trusted lowering/backend is in the security-critical path even if the source verifier is sound. Differential execution against the existing interpreter is a practical regression strategy, not a formal proof.

All IR sketches below are proposed human-readable notation unless explicitly labeled Pulse builder source or existing API. For readability, some expressions are nested and some dominating SSA values are referenced across blocks; a block-local wire format must introduce temporaries and pass those values explicitly as edge arguments. They are not files that can already be pasted into the old workbench. The implementer should define corresponding versioned JSON schemas, decoding rules and tests before adding editor sugar.

# 6. UI service: trees and event programs

## 6.1 Scope and authority

The UI service owns application widget state and the relationship between widgets and event handlers. The desktop shell owns windows, focus, pointer capture, dimensions and DOM access. Use native buttons, inputs, labels, flexbox/grid and a small canvas slot. The trusted shell renders a safe tree sent by the UI worker. Do not let guest programs supply HTML, CSS, JavaScript, arbitrary URLs or DOM selectors. This is a retained UI, not a browser inside the browser.

Initially support `row`, `column`, `label`, `button`, `slider`, `choice`, `status`, `list`, and `surface` nodes. A node has a stable ID, approved properties, ordered children, and event handler references. Restrict node IDs to the containing UI instance; use stable keys for update and focus retention. A surface binds to an explicitly allocated Graphics target; it does not expose a canvas context to the guest. Render plain text with escaping and allow only predefined style tokens. Accessibility follows the native widgets: explicit names, focusable controls, keyboard events and focus preservation on updates.

## 6.2 View IR

View IR is allowed to be simple and declarative. Its semantics are a finite tree evaluation over typed state. It has no IPC effects, allocations are limited by the static tree size, and all bindings refer to declared fields. A useful initial wire language allows typed value expressions (`state`, `literal`, `if`, bounded formatting) and a limited map over a bounded collection. The map is optional; unroll the 16 score cells for the first demo.

Example view notation:

```text
view/1 @patch_panel {
  state playing : bool = false
  state pending : bool = false
  state tone    : f32  = 0.18
  state status  : text<120> = "Stopped"
  state gen     : u32 = 0

  column #panel {
    label #title text="Patch Studio"
    row #transport {
      button #play
        text=(if pending then "Cancel"
              else if playing then "Stop" else "Play")
        on.click=@toggle
      slider #tone min=0.01 max=1.0 step=0.01
        value=tone on.change=@set_tone
    }
    label #status text=status
    surface #scope import=@scope_surface
  }
}
```

View evaluation computes a tree; the renderer applies a bounded patch. For the first version it can reconcile the entire small tree by ID. Do not invent a diff language more complex than the tree. The UI service should retain the last committed tree and update changed bindings once per event batch. The renderer owns transient pointer interactions, focus and slider dragging. It sends only structured event values for authorized widget IDs and current generations to the UI worker.

## 6.3 Event IR

Event IR is a computational language, not a list of hard-coded button actions. It accepts scalar arithmetic, typed records and variants, bounded text formatting, conditionals, acyclic block SSA, small explicit loops, state reads/writes and a typed asynchronous `send` effect. A handler receives a trusted input event or notification. It cannot call arbitrary JavaScript or access another widget's state by name. The binding from widget/event to entry function is checked at installation.

```text
event/1 @controls {
  import @synth : cap<synth.control/1>
      methods=[Play, Stop, SetTone]
  import @score : program<score/1>
  import @status : subscribe<synth.status/1>

  on @toggle(%e: Click) {
    %busy = state.get pending
    br %busy, stop(), choose()
  choose:
    %playing = state.get playing
    br %playing, stop(), start()
  start:
    %tone = state.get tone
    ipc.send @synth.Play { score: @score, bpm: 110, tone: %tone }
    state.set pending, true
    state.set status, "Preparing..."
    ret
  stop:
    ipc.send @synth.Stop {}
    state.set pending, true
    ret
  }

  on @set_tone(%e: SliderChange) {
    %tone = clamp.f32 %e.value, 0.01, 1.0
    state.set tone, %tone
    %active = state.get playing
    br %active, send(%tone), done()
  send(%value:f32):
    %gen = state.get gen
    ipc.send @synth.SetTone {
      expectedGeneration: %gen, value: %value }
    ret
  done: ret
  }
}
```

The `@status` subscription dispatches a separate verified handler with a `SynthStatus` variant. It updates `playing`, `pending`, `gen` and `status` only for the relevant session/revision. It handles errors by clearing `pending` and displaying the diagnostic. The `Play` request carries the latest Tone value. `Stop` is an idempotent session-scoped cancellation of pending and active playback; the broker checks the UI instance and grant generations. The trusted global Stop control provides an independent cleanup path. A request that never enters the queue or is rejected must trigger an error reply/event, so the UI never stays stuck at Preparing.

Do not model distributed asynchronous calls as synchronous SSA function calls. `ipc.send` appends to a staged outbox (and, if needed, yields a local request ID). The current handler terminates. The kernel later delivers an authorized reply or status notification as an independent turn. For v0.1, avoid general continuations: a finite set of event handlers plus explicit pending state suffices. If a response must correspond to a request, bind the correlation field through trusted runtime routing, not a guessed ID in guest code.

## 6.4 Validation and backend

- Validate the view's maximum depth, node count, unique IDs, prop types, approved widgets, allowed event kinds and cross-references. Validate generated tree patches again in the renderer's narrow command adapter.
- Validate all event signatures and state field types, arithmetic and CFG invariants. Ensure all branches terminate and loops have static counts. Bound string growth and all state/emit operations. Reject unbound imports and IPC methods with a type mismatch.
- Check that a handler's maximum sends do not exceed the owner policy. An event cannot grant itself another service's capability. The broker independently checks invocation authority at delivery time.
- Interpret Event IR using trusted evaluation functions. Produce state patches and a bounded effect outbox; on interpreter error, discard the uncommitted turn and report failure. Never call a guest-provided JS callback.

The host renderer listens to generic events using a small event delegation layer. A button click must be visible as a trace event linked to the installed Event IR instruction and later to the Synth request. This makes the UI genuinely programmable instead of disguising hard-coded application actions in a JSX handler.

## 6.5 Minimum UI deliverable

A Play/Stop toggle, Tone slider, textual status, step grid, and canvas slot are sufficient. Provide a counter-only example that needs no audio, so the UI interpreter and capability tests can run deterministically. For the step grid, use 16 indexed controls with a bounded edit action; changing a note updates draft score data in the project editor. Installing the revised score is a separate explicit operation. Avoid redesigning React or implementing arbitrary nested reactive graphs before the end-to-end demo works.

# 7. Synth service: a programmable score compiler

## 7.1 Why a distinct service?

The Synth service is a control-plane compiler and session owner. It accepts a score program, executes generic bounded musical computation and produces two artifacts: a note/phrase plan, and a Pulse program (or a reference to an existing approved Pulse program). It then invokes Audio through a capability. This is the simplest compelling example of a service compiling for another service without sharing that service's privileges.

The first implementation is not a full DAW. It pre-renders a short looping mono phrase, just as the reference workbench's `phrase` function does. Audio owns the rendering host and worklet. Synth never receives the audio device handle or sends WebAssembly directly to the worklet. It may send typed plan data and Pulse wire, which Audio independently validates.

## 7.2 Score IR and plan contract

Score IR should support `u32`, `f32`, `bool`, bounded `note` records, a fixed-size step table (optional), parameters (`bpm`, `transpose`, pattern choice), arithmetic, bitwise operations, conditional branches and `repeat`. It has a single `build` entry that emits at most 64 `Note` or `Rest` records in order. For v0.1 it uses an equally spaced grid. No unbounded time loop, no direct audio calls from inside the guest Score program. The trusted Synth runtime handles the plan and IPC after successful evaluation.

```ts
type NoteEvent =
  | { tag: 'note'; midi: number; wave: 'sine' | 'triangle' |
      'saw' | 'square'; level: number; decay: number }
  | { tag: 'rest' };
type ScorePlan = {
  version: 1; bpm: number; division: 4 | 8 | 16;
  events: readonly NoteEvent[];
  loop: true;
  effect: { kind: 'onePole'; tone: number };
};
```

Policy: BPM 40–240, MIDI 24–96, level 0–1, decay 0.25–8, at most 64 steps, one note per step, total duration <= 16 seconds at the negotiated tempo, tone 0.01–1.0. These are proposed defaults and can be tuned. The length of a quarter note is `60/bpm` seconds; a step of division `d` lasts `240/(bpm*d)` seconds. The Audio adapter derives integer sample offsets from a cumulative timeline and the actual sample rate; rounding each step independently can accumulate drift. The plan has no arbitrary function values or arbitrary resources.

For the simplest version, keep one waveform and the one-pole effect choice at plan scope and allow each note to choose MIDI/level/rest. Keep the record shape explicit. Derived note frequencies are computed in trusted code as `440 * 2 ** ((midi - 69) / 12)`, not by adding a transcendental instruction to Pulse.

## 7.3 Example: a genuinely programmable rhythm

The score language need not have an `arpeggiator` or `euclidean` operation. An ordinary bounded loop and integer operations suffice.

Author-facing pseudocode:

```js
score.program('Bass / syncopated')
  .steps(16).division(8).bpm(110)
  .step(({ i, emit, rest, math }) => {
    // Symbolic operations in a trusted builder, not JS at run time.
    const hit = i.mul(5).and(15).lt(5);
    const pitch = i.and(3).mul(3).add(36);
    math.if(hit, () => emit.note(pitch, 0.7, 'saw'), rest);
  })
  .effect('onePole', { tone: 0.18 });
```

One possible Score IR (invented notation):

```text
score/1 @bass {
  division=8; steps=16; effect=onePole(tone=0.18)

  fn @step(%i:u32, %unit:bool) -> bool {
    %m = umul %i, 5
    %r = and %m, 15
    %hit = ult %r, 5
    br %hit, note(), rest()
  note:
    %pc = and %i, 3
    %p = uadd (umul %pc, 3), 36
    emit.note midi=%p wave=saw level=0.7 decay=2.0
    ret %unit
  rest:
    emit.rest
    ret %unit
  }
  fn @build() {
    repeat 16, true using @step()
    ret
  }
}
```

The modular arithmetic produces a five-hit pattern over sixteen steps: `5*i mod 16 < 5` because 5 is coprime to 16. The pitch expression always lies in `[36,45]`. The `repeat` bound yields at most 16 emissions. Require exactly one event per step using a checked output slot or an explicit return of a `NoteOrRest` value instead of an arbitrary number of emits; the latter is preferable if implementing from scratch. This illustrates how a domain-specific invariant can be much easier to validate with the right representation. If using `emit.note` / `emit.rest`, the verifier or runtime must reject missing or duplicate emissions for a step.

## 7.4 Generating Pulse rather than sending opaque executable code

The simplest synth compiler emits a one-pole effect with a runtime `tone` state slot. For the core example Audio derives the sole runtime control binding from a named `tone` region in verified Pulse, requiring one writable f32 element and the trusted policy range 0.01–1.0; the plan contains the initial value. No raw byte offset is accepted on the wire. For custom forwarded Pulse, require the same validated control ABI or disable the tone control. In the reference builder's style:

```js
// Illustrative use of the existing author API.
pulse.program('Bass filter')
  .param('tone', p => p.slider(0.01, 1)
    .default(0.18).runtime())
  .state('last', s => s.f32())
  .process(({input, output, params, state}) => {
    const x = input.read();
    const y = state.last.read().mix(x, params.tone);
    state.last.write(y);
    output.write(y);
  });
```

The trusted Synth code can construct the equivalent Pulse wire with a small pure builder rather than run a dynamic JavaScript script. It uses the formula `y = last + tone*(x-last)`. Store `tone` and `last` in separate scalar f32 regions. The audio parameter bridge binds only the declared scalar slot and validates its range. A structural change to the algorithm creates new Pulse wire and requires a new compile. A runtime tone change does not reset `last` or reinstall code.

For clarity, v0.1 can generate a small fixed effect family (gain and one-pole are enough), plus allow an opaque `ProgramRef<pulse/1>` from an explicit permitted program slot. Audio validates both generated and forwarded Pulse exactly the same way. The Score language is still general enough to implement arbitrary bounded rhythm/pitch rules. For a later milestone, add an independently verified oscillator template language whose lowering generates a Pulse sample loop with phase state; do not hide an unbounded synth interpreter on the worklet thread.

## 7.5 Synth session state machine

The Synth runtime handles `Play`, `Stop`, `SetTone`, and Audio replies using a small trusted state machine. It owns the current score generation and Audio candidate/voice references. States: `Idle`, `Preparing`, `Playing`, `Stopping`, `Failed`. Every Play supersedes the previous desired generation. A new request first validates BPM, resolves its `ProgramRef`, verifies/executes Score, creates the plan and generates a Pulse blob. It then asks the scoped Audio endpoint to prepare the pair. On success, if still desired and authorized, activate the candidate using the expected Audio object generation returned by Prepare. The Synth desired-generation token is distinct from the Audio object generation; compare both in their respective owners. Publish confirmed status only when the audio host reports readiness and starts the source.

If Stop arrives during compilation, increment the desired generation, cancel pending requests and explicitly cancel/dispose any later candidate. Also stop the currently active Audio generation, if any; ordered control messages and the host generation check prevent an in-flight activation from resurrecting it. If Play fails while a prior voice is active, report the failure and retain that voice with its actual generation; do not mark it stopped accidentally. For live controls, use the active generation and allow latest-value coalescing. While a new voice is pending, either retain the active control value in its own state and apply it to the new candidate on activation, or visibly disable the control until ready. Specify the chosen behavior in tests.

This runtime is ordinary trusted TypeScript, not a second orchestration IR. It has an explicit state transition table and is deterministic under a fake Audio adapter. A future workflow dialect can express more of it, but not at the expense of delivering v0.1.

# 8. Audio service: Pulse and the live graph

## 8.1 Reuse the actual compiler

Audio accepts `pulse/1` wire and a bounded `ScorePlan` or selected local sample buffer. It verifies its own wire independently. Use the pinned workbench's `installCTK` path, keep the source IR separate, and reuse `inspection.ts` for real compiler reports. Do not allow `mid`, generated Wasm binaries, raw memory pointers, arbitrary JavaScript functions, or host imports in the public protocol.

The existing ABI (keep unchanged for v0.1):

| Region | Address and size | Semantics |
|---|---|---|
| Input | bytes 0–511 (128 f32) | Copied from the WebAudio mono block; read-only to Pulse |
| Output | bytes 512–1,023 (128 f32) | Cleared before execution; write-only to Pulse |
| Private state | byte 1,024 onward; <= 4,096 bytes | Per-instance declared typed state, zero initialized unless trusted initialization approved |
| Wasm memory | one 64 KiB page | Fixed, private; no growth and no imports |
| Entry point | `process() -> unit` | Invoked once for each supported 128-frame block |

The verifier establishes named-region bounds, type safety, effects, and bounded work. The worklet receives an authorized compiled `WebAssembly.Module` and instantiates it with no imports. Its export checks are a defense-in-depth ABI check, not a replacement for source verification. The source verifier and trusted backend must preserve region separation; Wasm's own bounds checking only isolates the full linear memory. Review the current state-control metadata validation in `inspection.ts` and the worklet before reusing it. Only allow finite, range-checked scalar controls at known regions; never let user-supplied metadata authorize arbitrary offsets. A non-control state slot must not be overwritten by a knob. Do not expose any memory view to guest programs in other services.

## 8.2 Control plane and activation

```text
Synth.Prepare(plan, pulseRef)
  -> broker validates session grant and quota
  -> Audio control resolves wire and validates plan
  -> compiler worker: verify -> CTK -> mid -> Wasm -> report
  <- candidate id, revision, manifest, validated controls

Synth.Activate(candidate, expectedGeneration)
  -> Audio host: check gesture and generation
  -> build or decode bounded mono AudioBuffer
  -> prepare worklet instance and graph (muted)
  <- worklet ready or error
  -> start new source, ramp in; ramp out old source
  <- Audio status: Playing(new generation)
```

Prepare and activation must be cancellable. Compilation happens off the rendering thread. Allocate views and instantiate the worklet before connecting it to a playing source; worklet setup can still cause glitches, so avoid replacing active processors unnecessarily. In v0.1 a hard stop-and-restart on Apply is acceptable if the UI labels the reset. If crossfading, briefly budget both voices and close old resources deterministically. If the replacement cannot be prepared, leave the previous voice and its inspection report intact. One audio context can be retained by the host after user gesture and closed on system reset. Browsers may suspend the context; show explicit status and a user-action resume control rather than assuming a worker can unlock it.

For the mono graph, adapt the reference `Player`:

```text
AudioBufferSource(loop)
        |
    input analyser --------> dry gain ----+
        |                                  |
    Pulse AudioWorklet                     |
        |                                  |
    output analyser -------> wet gain -----+--> master gain --> speakers
```

Use a conservative master gain by default. Mute on stop, context error, trap or invalid ABI. Clamp finite output to `[-1,1]` (and count clips), replace NaN/Infinity with zero, and disable a trapping processor. Sanitize input from trusted source; the Pulse floating-point model may yield nonfinite output even for valid programs. Do not allocate a new typed array or send a new object per sample/block from the worklet. Reuse views and preallocated state. Existing worklet behavior checks for the 128-frame ABI; preserve fail-closed silence and a bounded diagnostic if a different rendering quantum is encountered. Use the real sample rate for plan rendering; do not assume 48 kHz.

## 8.3 Analysis stream and bounded control messages

For the first version, use the existing host-side `AnalyserNode` for waveform samples and coarse analysis. The audio host samples it at at most 30 Hz, downsamples to 64 or 128 f32 values and publishes a typed `AudioAnalysis` snapshot through the broker. Compute RMS/peak in the host from the full sampled analyser buffer (state clearly that it is a sampled metric rather than an exact stream-wide average). The Graphics and Telemetry subscribers get only the scoped snapshot or summary fields they are authorized to observe. Do not push a 128-sample block through the kernel at 375 Hz. Do not put raw audio into the global trace.

```ts
type AudioAnalysis = {
  voice: string; generation: number; sequence: number;
  sampleRate: number; waveform: Float32Array; // fixed 64
  rms: number; peak: number; clipped: number; traps: number;
};
```

Use a newest-value queue for snapshots, and keep control traffic separate from ordered Play/Stop. Poll worklet stats at a low rate, as the existing code does. Coalesce slider changes by `(voice, generation, control)`; ignore stale updates. Define `Set` success as acceptance of a valid value by the control-plane host, not sample-accurate application unless an explicit applied acknowledgement is implemented. The user hears changes by the next practical worklet quantum, not a hard guaranteed deadline.

The existing Pulse moving-average and batch-average examples should remain selectable in IR Studio. In v0.1, their output can be inspected through the worklet or offline measurement. A future Pulse mailbox effect would make client-defined RMS publication possible; do not pretend the current Pulse grammar has a general `emit` helper. Add a new version/dialect only when that extension has a complete verification and lowering story.

## 8.4 Performance and debugging

The reference `inspection.ts` can run a fresh Wasm instance on a bounded sample buffer, record throughput, clipping, nonfinite values, RMS and optional `profileMid` counts. Reuse this offline path. Keep the profiled module separate from the live production module because instrumentation changes code and possibly memory layout. Record revision, sample rate, input length, runtime control values, backend and measurement duration. Distinguish verified abstract work, offline measured throughput, and actual browser rendering observations. Do not label offline timing as a proof of real-time safety.

At 48 kHz a 128-frame quantum represents 2.667 ms; at 44.1 kHz it is about 2.90 ms. The budget also includes WebAudio, other worklets, scheduling and browser overhead. Tune work caps with the demo, leave headroom, and report actual glitches or processor errors honestly. A malicious or buggy compiled loop could wedge the worklet despite ordinary Wasm memory isolation; source termination and backend correctness remain necessary.

# 9. Graphics service: programmable frame kernels

## 9.1 A visual capability boundary

Graphics is not a wrapper that accepts arbitrary Canvas calls. It owns a set of bounded canvas surfaces allocated by the desktop shell. Each program has a capability-bound surface and read-only inputs such as the latest authorized waveform or scalar control snapshot. It returns a finite display list, which the trusted host draws. The user cannot refer to another surface by DOM ID, read unrelated pixels, issue image/network fetches or access a canvas rendering context.

Choose an interpreter-based geometry language rather than a GPU shader compiler for v0.1. It is visually expressive and cheap to implement: positions, colors, widths, and bounded primitive arrays, with generic computation over samples. It also differs from Pulse because its effect is constructing an ephemeral frame rather than updating a sample buffer. Use Canvas2D on the main thread, Worker for guest execution, and `requestAnimationFrame` or a throttled logical render tick. Do not require OffscreenCanvas or WebGPU in the single-file baseline.

## 9.2 Frame IR

Features: `u32`, `f32`, `bool`, optional `vec2`/`rgba` records, read-only `samples[64]`, viewport dimensions, time/frame index, private state (up to a few scalar values or fixed arrays), acyclic branches and bounded repeat. `draw.line`, `draw.rect`, `draw.circle` are output effects, not arbitrary host API calls. The frame has a trusted background token and a maximum primitive count. Finite coordinates and colors are checked on emission; clamp geometry to a declared range or reject the frame. Geometry is clipped to the surface by the trusted renderer regardless of guest coordinates. The output stage is atomic: validate the display list before drawing it.

Example: draw a centered bar display from signed waveform samples (this is a waveform visualization, not an FFT). No built-in waveform widget is required.

```text
frame/1 @wave_bars {
  input @wave : f32[64] read
  uniform width:f32, height:f32
  surface @out : canvas

  fn @bar(%i:u32, %a:bool) -> bool {
    %s = read @wave, %i
    %m = abs.f32 %s
    %h = fmul (clamp %m, 0.0, 1.0), height
    %x = fmul (u32_to_f32 %i), (fdiv width, 64.0)
    %y = fmul (fsub height, %h), 0.5
    %w = fmul (fdiv width, 64.0), 0.8
    draw.rect @out, %x, %y, %w, %h, color=cyan
    ret %a
  }
  fn @frame() {
    repeat 64, true using @bar()
    ret
  }
}
```

The `%i` index is known to be `[0,63]`; each call emits at most one rectangle; the program emits at most 64 rectangles, below a 128-primitive limit. `u32_to_f32`, `abs`, clamp and coordinate semantics are Frame-specific or extracted scalar helpers, not additions to the Pulse wire grammar. Use actual finite IEEE f32 arithmetic and a well-defined conversion; if invalid numeric inputs are possible, the trusted adapter checks/sanitizes them. Validate viewport dimensions from the host and bound pixel allocation independently from IR cost.

Add a second demo that is visibly different from bars: a scope line path or a small orbiting particle field whose size is driven by RMS. For a particle example, allow 32 persistent position/velocity records and a bounded integration loop. An optional `sin/cos` helper is acceptable if its input and cost contracts are clear; no need to JIT it for this release. A Frame program may be interpreter-only; the compiler inspector should show its actual CFG, proofs, operation counts and generated geometry, not fictitious Mid/Wasm stages.

## 9.3 Rendering and scheduling

Maintain a single latest sample snapshot and at most one queued render request per surface. The host asks Graphics for a frame with the surface generation and dimensions. Graphics returns commands containing matching generation/frame ID. The host drops results for resized/destroyed surfaces and draws only validated, current commands. A resize creates new trusted uniform values and a new surface generation, not arbitrary guest memory access. Clear or retain the last good frame on a verifier/runtime error, with a visible error badge. Cap frame dimensions (e.g. 1,024 × 768 CSS pixels and a bounded DPR), command lengths and total canvas resources. A slow program reduces frame rate, not audio throughput.

# 10. Telemetry service: programmable observation

## 10.1 Trace model

The broker assigns a monotonically increasing event sequence and causal trace ID to relevant control-plane activity. Emit compact metadata records for application creation, install request/accepted/rejected, activation, IPC enqueue/dispatch/reply/reject, capability grant/revoke, resource reservation/release, and service fault. Keep optional timing fields separate from logical ordering. Avoid storing arbitrary message payloads, opaque capability tokens, full source code or audio data in the global trace. A trusted inspector may request redacted details for the selected event subject to authority and limits.

```ts
type TraceEvent = {
  seq: number; root: string; parent?: number;
  kind: TraceKind; owner: string;
  service: ServiceId; method?: MethodId;
  revision?: string; bytes?: number;
  status?: StatusCode; durationUs?: number;
};
```

A fixed enum encoding for `kind`, `service`, `method` and `status` keeps Agg IR small. At most one bounded ring of 2,048 events is kept by the trusted diagnostics service. On overflow, increment a loss counter and expose sequence gaps. A log is not an audit-proof durable record; it is a bounded live diagnostic stream. Scope event observations by owner or explicit authorized diagnostic grant. Include an observer-local loss counter, since filtered global sequence numbers alone cannot distinguish legitimate filtering from dropped events.

## 10.2 Aggregate IR

Agg IR is an event reducer with typed scalar fields, integer arithmetic, bitwise operations, comparisons, branches, static private arrays and optional `repeat`. State persists across events. It can read only the permitted trace event and update its own state. It cannot emit arbitrary IPC, read other owners' state, or access the broker's raw queues. Snapshot publication is a trusted periodic runtime action, not a guest send on every event. Bound the number of reducers per subscription, the input queue and work per event; coalesce or mark event loss when overloaded.

A custom per-service installation histogram illustrates the benefit of client-provided computation:

```text
agg/1 @installs {
  state @accepted : u32[8] = zero
  state @rejected : u32[8] = zero
  state @calls    : u32[8] = zero

  fn @event(%e:TraceEvent) {
    %k = and %e.service_id, 7
    %is_ok = eq %e.kind, INSTALL_ACCEPTED
    br %is_ok, accepted(), other()
  accepted:
    %old = read @accepted, %k
    write @accepted, %k, sat_add %old, 1
    ret
  other:
    %is_bad = eq %e.kind, INSTALL_REJECTED
    br %is_bad, rejected(), maybe_call()
  rejected:
    %old = read @rejected, %k
    write @rejected, %k, sat_add %old, 1
    ret
  maybe_call:
    %is_call = eq %e.kind, IPC_DISPATCH
    br %is_call, call(), done()
  call:
    %old = read @calls, %k
    write @calls, %k, sat_add %old, 1
    ret
  done: ret
  }
}
```

`service_id` is a trusted small enum assigned to the fixed service set. `and 7` makes the region bound obvious; a future ninth service needs a new mapping instead of silently conflating categories. `sat_add` has explicit unsigned saturation semantics, distinct from Pulse's wrapping add. The reducer allocates 24 u32 counters (96 bytes), within a 32-slot default. Each event updates at most one counter. The user can replace the reducer with latency buckets or message-byte statistics. Export only selected fields or a typed snapshot of private reducer state, with an independent length/rate cap.

Avoid the self-observation loop: trace records produced by delivery of telemetry snapshots, internal aggregator steps and inspector polling must be excluded from the programmable trace feed by policy (or counted in a separate non-recursive internal counter). Otherwise an observer can generate more events by observing its own observation. The broker can still record aggregate diagnostics without forwarding them to Agg handlers. Mark sampled or incomplete metrics with loss counts; avoid presenting them as exact totals when events were dropped.

## 10.3 System Inspector as an actual client

Use a first-party View/Event program to display aggregate counters and simple filters, plus a trusted diagnostic panel for the raw event log and capability graph. The shell inspector can have an explicit privileged diagnostic grant; ordinary applications do not inherit it. The user should be able to edit the Agg program, validate it and see new statistics after activating it. The telemetry service can continue observing when the author worker exits. This is another convincing demonstration that applications are bundles of installed computations rather than central callback loops.

# 11. End-to-end application bundle

## 11.1 Project and installation manifest

The first-party demo can be built entirely from ordinary source files and inert data. Define a portable manifest that describes a collection of programs and their desired connections. It contains logical object names, not the kernel's live handles. Explicit provisioning creates concrete resources and binds imports. A user can inspect and edit this manifest in Patch Studio's advanced panel.

```json
{
  "format": "patchos-project/1",
  "name": "Bass + scope",
  "programs": {
    "panel": { "dialect": "view/1", "file": "panel.json" },
    "controls": { "dialect": "event/1", "file": "controls.json" },
    "bass": { "dialect": "score/1", "file": "bass.json" },
    "scope": { "dialect": "frame/1", "file": "scope.json" },
    "counts": { "dialect": "agg/1", "file": "counts.json" }
  },
  "resources": ["panelWindow", "synthSession", "audioVoice", "canvas"],
  "bindings": {
    "controls.synth": "synthSession.control",
    "controls.score": "program:bass",
    "controls.status": "synthSession.status",
    "synthSession.voice": "audioVoice.control",
    "scope.samples": "audioVoice.analysis",
    "scope.out": "canvas.draw",
    "counts.events": "project.trace"
  }
}
```

In the actual single-file export, inline the program text in a bounded `programs` map or package it as a known content blob; do not interpret manifest file names as arbitrary file-system paths or remote URLs. The schema must include exact imported interface versions and rights or infer them from a trusted registry and show them to the user. `resources` and `bindings` are requests, not actual authorization. The provisioning layer checks each requested edge and the root account's policy before issuing a grant. The first-party installer can have a known static policy; imported bundles get no authority merely by matching the first-party app name.

Install the passive programs before activation: (1) allocate account and project objects; (2) store immutable program blobs; (3) allocate UI window, synth session, audio voice and canvas; (4) bind scoped endpoints; (5) validate/install View and Event as a pair, Frame, and Agg; (6) subscribe to bounded feeds; (7) render the initial UI. The score is inert until a Play request reaches Synth. Failure rolls back resources allocated for an uncommitted application installation. A project can be installed multiple times with distinct owners and fresh generations; v0.1 may allow only one active audio voice at a time.

## 11.2 Concrete trace of Play

The sequence below is the reference integration test. The top-level UI and host bridge are deliberately generic; there must not be a direct `onClick -> Player.start()` shortcut.

```text
Desktop  UI       Kernel       Synth       Audio       Worklet
   |      |          |            |           |            |
 click--->|          |            |           |            |
   |   Event IR      |            |           |            |
   |      |--Play--->|----------->|           |            |
   |      |          |      verify score      |            |
   |      |          |      emit plan+Pulse   |            |
   |      |          |<--Prepare--|           |            |
   |      |          |----------------------->|            |
   |      |          |            |       verify/compile   |
   |      |          |<----candidate----------|            |
   |      |          |----------->|           |            |
   |      |          |<--Activate-|           |            |
   |      |          |----------------------->|            |
   |      |          |            |           |--module--->|
   |      |          |            |           |<--ready----|
   |      |          |            |         start source   |
   |      |          |<----Playing------------|            |
   |      |          |----------->|           |     process|
   |      |          |<--status---|           |   PCM loop |
   |      |<---------|            |           |            |
   |<--tree patch----|            |           |            |
```

Subsequently, Audio publishes a bounded `AudioAnalysis` snapshot; Graphics receives it and emits a validated display list; the shell draws it. Telemetry receives scoped trace records from the kernel and updates the installed reducer. The System Inspector displays a causal chain linked to the same request IDs and revisions, rather than reconstructing an imaginary sequence from a UI state variable.

Illustrative trace (IDs are examples):

| Seq | Root | Service | Event | Link |
|---|---|---|---|---|
| 41 | e17 | UI | widget click | panel/controls revision 3, handler `toggle` |
| 42 | e17 | Kernel | invoke authorized | grant for Synth Play |
| 43 | e17 | Synth | score accepted | bass revision 2, 16 emitted steps |
| 44 | e17 | Synth | generated Pulse | derived filter blob, origin score rev 2 |
| 45 | e17 | Audio | prepare dispatched | voice v1, candidate c7 |
| 46 | e17 | Audio | Pulse verified | abstract work, state bytes, proofs |
| 47 | e17 | Audio | Wasm emitted | report revision 9 |
| 48 | e17 | Audio | worklet ready | active voice generation 4 |
| 49 | e17 | Synth | status published | Playing, generation 4 |
| 50 | e17 | UI | tree committed | Play button now reads Stop |

The trace does not expose the literal authorization token or unrestricted memory. In a real implementation, compilation and activation can create more trace records and may be interleaved with other app work. Use `parent`/`root` relationships instead of assuming consecutive sequence numbers. Audio frame snapshots are separate trusted periodic roots correlated to voice generation rather than unlimited descendants of the original click.

## 11.3 Implementation sketch of a service turn

The following is conceptual TypeScript to specify where checks occur, not a complete implementation. A service's runtime owns the interpreter, state and import table. The kernel owns routing and resource grants.

```ts
function dispatchUiEvent(instance, event, ctx) {
  // Trusted input adapter checks source and widget generation first.
  const handler = instance.handlers.get(event.handlerId);
  if (!handler) return failure('E_NO_HANDLER');

  const turn = executeEvent(handler, {
    input: event.payload,
    state: instance.state,
    imports: instance.imports,
    fuel: instance.policy.turnWork,
    maxSends: instance.policy.maxSends,
  });
  if (!turn.ok) return turn;

  // A single local commit; later remote failures are separate events.
  instance.state = turn.nextState;
  for (const effect of turn.outbox) {
    ctx.sendBound(effect.importSlot, effect.method, effect.body);
  }
  ctx.invalidateView(instance.id);
  return success();
}
```

`executeEvent` only produces typed effects; it does not call the broker or mutate real service state while evaluating a branch. The broker rechecks the grant and budget for each send. `sendBound` reports an error event even if the send cannot be queued; do not let the caller infer success from local state changes. For multiple effects in one turn, there is no implicit distributed atomicity. If required later, design an explicit transaction operation; in v0.1 one transport action per Play/Stop turn is sufficient.

A minimal broker dispatch path:

```ts
function enqueueFromPort(port, raw) {
  const principal = registeredPrincipal(port);
  const msg = decodeEnvelope(raw);
  const instance = findLiveInstance(principal, msg.instance);
  const grant = resolveBoundGrant(instance, msg.targetSlot);
  checkLiveGrant(grant, instance, msg.method);
  const body = validateMethodPayload(grant.iface, msg.method, msg.body);
  const root = deriveCausalContext(instance, msg);
  reserveQueueAndQuota(instance.owner, root, body);
  const request = registerReplyRoute(instance, grant, body, root);
  queueFor(grant.object, request);
}
```

The implementation must handle every failure with deterministic quota rollback and a bounded diagnostic. A real incoming port may carry multiple logical instances; trusted service code must supply verified current-instance context. Guest IR cannot choose the instance on whose behalf it executes. Validate grant generation again just before actual delivery. Keep counters for rejected/expired/dropped messages and record causal metadata without giving clients control over it.

# 12. Desktop UX and inspection

## 12.1 Visual concept

A compact research workstation, not a glossy operating-system imitation. Reuse the CTK workbench's dense docked panels, source editor and graph selection. Give the system a clear identity: a small status bar with runtime state, project/account selector, three app launchers and audio enable/stop controls. Use a restrained dark or light theme and one accent color per service. Surface the service graph prominently. Do not create a separate decorative browser desktop that obscures the actual experiment.

```text
+--------------------------------------------------------------+
| PatchOS  [Patch] [IR Studio] [System]     Audio: ready  STOP  |
+------------------------+-------------------------------------+
| PATCH STUDIO           | IR STUDIO                           |
| Play  Tone  Tempo      | Draft / Accepted / Active rev       |
| [16-step grid]         | Source | Wire | Proof | CTK | Wasm   |
|                        |                                     |
| Sequencer -> Synth     | Selected operation, range, origins  |
|      -> Audio -> Scope |                                     |
| [custom canvas]        |                                     |
+------------------------+-------------------------------------+
| SYSTEM INSPECTOR                                             |
| Live IPC trace | capability graph | installed programs       |
| owner, service, generation, work, state bytes, queue/loss     |
+--------------------------------------------------------------+
```

Initially use an adjustable split layout rather than a full freeform window manager. Dock panels can be toggled, resized and switched; the UI service renders inside these shell-owned surfaces. The shell's dock, file dialog, source editor and inspection navigation are trusted tools. Patch Studio's actual instrument control widgets must be rendered from View IR and routed to Event IR. This distinction is important and saves substantial work: not every developer tool needs to be implemented as a guest application to prove the architecture.

## 12.2 Patch Studio

The primary patch graph is a view of actual installed programs and actual authorized connections. Nodes: UI controls, score, Synth, Pulse, analysis, Frame, Agg. Edges distinguish capability grants, asynchronous requests, stream subscriptions and the direct WebAudio PCM link. A click on a node opens its live inspection record. A click on an edge reveals its endpoint type, rights, last message and related trace IDs (redacted as necessary).

For v0.1, the graph is fixed topology with replaceable programs and editable parameters. A general drag-and-drop visual programming environment is a stretch feature; support one explicit connection action (e.g. choose bars or particle Frame program) by provisioning through the kernel. Do not allow drawing a line between arbitrary objects to automatically grant authority. A graph link is a request for a compatible connection; the broker policy decides whether to bind it.

The audio panel shows tempo, tone, current step, bypass and master volume, plus a small waveform view. Tempo changes require rebuilding the phrase; tone changes are live. Show a pending generation during replacement and the active generation separately. Provide a local WAV import as an optional trusted host control; the user-selected file is read only by the Audio adapter, never by a score program. Cap size/duration and provide a helpful failure message.

## 12.3 IR Studio

Follow the reference workbench closely. The editor has a dialect selector, example selector, explicit Compile/Verify and Apply actions. Draft edits never change active state. Show the raw canonical JSON wire and optionally the familiar fluent JavaScript builder for trusted local authoring. Prefer one text editor with tabs and syntax highlighting to multiple synchronized editors in the first milestone.

Display actual stages relevant to the selected dialect:

| Dialect | Primary inspection stages |
|---|---|
| View | Source, tree, binding and event references |
| Event | SSA CFG, field types, effects/outbox and actual state transition |
| Score | Source, SSA, proof, emitted note list, generated Pulse reference |
| Pulse | Source/wire, Pulse, Mid, Wasm, memory proof, offline benchmark |
| Frame | SSA, input bounds, cost, display-list primitives, rendered frame |
| Agg | SSA, event field access, state layout and snapshot diff |

An operation selection is scoped by `{dialect, revision, stage, rowId}`. Highlight corresponding operations through source locations and CTK origin links. Show missing mappings explicitly. Keep reports immutable after acceptance. Selection from a trace event should open the report for that exact revision, if retained; if evicted, show a compact recorded summary rather than misleadingly selecting the latest draft. Bound the retained number and byte size of reports per project.

A simple interpreter stepper is valuable for Score, Event and Agg: execute a synthetic input event with a copied state, display operation values, state diff and outbox without committing effects. For Pulse, reuse the offline interpreter and compare with Wasm. Do not let debugging/profiling instrument the live audio module by default. No fake graphical proof, fake instruction trace or unmeasured latency chart.

## 12.4 System Inspector

Use three views: a chronological ring buffer of real events, an authority graph, and a resource table of active objects/programs. Display owner, service, instance, current generation, dialect, abstract work, declared memory, pending messages, token-bucket counters, dropped observations, last fault and last measured execution if available. Include a search/filter by root trace ID and a **follow click** action that highlights a causal path.

Expose **Revoke grant**, **Destroy app**, **Cancel compile**, and **Reset** as explicit trusted administrative actions. The default app cannot perform arbitrary administrative operations through its Event IR. Show confirmation for destructive actions when appropriate. The installed custom Agg program supplies the counters panel; users can edit it and see a different aggregate. Global resource counters remain kernel-derived, not determined by guest code that may lie.

## 12.5 Polish and reliability

Provide meaningful empty/loading/rejected/error states. A compile failure should highlight a source/wire location and leave the previous active code running. A detached or crashed worker should show `Faulted`, not leave a spinner indefinitely. Audio should never start before a user gesture. Stop must be prominent and always usable, even during compilation. Keyboard navigation should work for primary controls; do not require hover to read proof details. Add an offline, deterministic demo mode for screen recordings and tests when the environment has no audio output. Label it clearly; simulated events are not real live rendering measurements.

# 13. Storage, revisions and failure recovery

## 13.1 Project storage

The storage service is trusted RPC, not a seventh IR. Persist only user-facing project data: format version, program wire/source, chosen runtime values, logical graph bindings, view layout and optional sample metadata. Do not store browser handles, live grant tokens, worker instances, `WebAssembly.Module`, verifier proof certificates or raw executable bytes as authority. On import, validate schema/size before allocating resources, create fresh IDs, resolve logical connections through provisioning, and reverify every program at its destination. Source scripts are inert text until an explicit trusted-local author action.

Because direct-file persistence differs across browser configurations, the portable default is **Export project** (JSON download) and **Open project** (file picker). It must work without IndexedDB. Optional local autosave can use a probed IndexedDB store and gracefully fall back to in-memory state. The single HTML is an app artifact; user-edited state need not rewrite the HTML. Define a versioned migration path only for the current format; reject unknown formats with an explanation. If an optional sample is included, bound its encoded and decoded sizes and require explicit user selection. Do not automatically fetch paths from imported metadata.

## 13.2 Revision model

Treat the following as distinct values:

| Term | Meaning |
|---|---|
| Draft revision | Editor snapshot being modified; may be invalid |
| Blob revision | Immutable canonical wire plus dialect/version |
| Accepted revision | Verified artifact/report for specific service ABI and bound policy |
| Candidate | Prepared but not active; scoped reservation with expiry |
| Active generation | Live service object instance with state and a generation number |

For a newly accepted Score, atomically replace the `controls.score` import via trusted provisioning, or reinstall the UI/Event instance with that binding; the immutable old program reference must still refer to its original wire. An already playing voice is not silently affected. Keep a trace link from the newly generated Pulse revision to its exact Score revision. A cache key can include dialect version, wire hash, ABI, policy version, compiler version and relevant compile-time parameters. A cache hit must still reauthorize the caller, allocate its own private state and check the current policy. Do not reuse a live instance or capability set from another owner. Runtime knob values are not part of the code identity but should be recorded with measurements. Source positions and inspection records are revision-scoped, including generated programs linked back to their source score revision.

A successful compile does not activate anything. **Apply** is a distinct action, or an explicit internal step of the authorized Synth Play transaction. Stop invalidates pending desired generations. Replacing a running processor initializes fresh state unless a future explicit migration function has been validated. No memory layout heuristic should silently copy old state into a new program.

## 13.3 Fault handling table

| Fault | Required behavior |
|---|---|
| Malformed wire / unsafe IR | Reject with stage and source reference; no artifact activation. |
| Verifier or compiler timeout | Terminate/restart the compile worker; cancel job; release reservation; retain active voice. |
| Interpreter fuel or dynamic check failure | Abort turn/frame, discard staged local effects, surface diagnostic; disable instance after repeated faults. |
| Unknown/stale grant | Reject and record a bounded audit event; no send to target. |
| Full queue / exceeded quota | Reject ordered request; coalesce designated latest-value feed; expose drops. |
| Late candidate/reply after Stop | Drop or dispose safely; no resurrection of voice. |
| Worklet trap / processor error | Silence or ramp out, close failed graph, publish fault; never keep retrying per block. |
| Unsupported audio block size | Silence and expose ABI mismatch once; don't index invalid buffers. |
| Graphics late result | Drop mismatched frame/generation; keep last valid frame or clear. |
| Worker crash | Broker marks service offline, invalidates affected instance routes, disposes resources, allows explicit retry. |
| Project close / Reset | Invalidate generations, revoke app grants, cancel jobs, drop subscriptions, stop voices, release surfaces and caches. |

Set explicit wall-clock deadlines for candidate preparation (e.g. 5 seconds in development, tune from measurements) and pending requests. A timeout does not guarantee that a browser thread is stopped; compiler workers can be terminated, but worklet recovery depends on disconnecting/closing the audio graph. A local handler that never returns is a trusted-runtime bug or a broken verifier. The architecture should fail closed rather than claim browser scheduling alone can interrupt it.

# 14. Code organization and single-file build

## 14.1 Suggested repository layout

Start in a new standalone project adjacent to or based on the reference repository; do not require merging it into CTK first. The structure below is intentionally small. The implementer may move reusable fragments into CTK whenever they become clearly reusable, and can refactor internal APIs without backwards compatibility.

```text
patchos/
  compiler-toolkit/            # pinned submodule
  package.json                 # Node 24, pnpm 10
  pnpm-lock.yaml
  build.mjs                    # esbuild + singleHtml/packBlob
  README.md
  src/
    kernel/
      broker.ts                 # routes, reply table, trace IDs
      capabilities.ts           # grants, bindings, generations
      accounts.ts               # reservations, queues, quotas
      protocol.ts               # closed message schema registry
      projects.ts               # provision / destroy app
      trace.ts                  # bounded metadata log
    ir/
      decode.ts                 # reusable strict readers
      types.ts                  # scalar/record/variant helpers
      ssa.ts, graph.ts          # CTK structural adapters
      domains.ts, cost.ts       # abstract interpretation/work
      inspection.ts            # common report projection
      view/, event/             # schemas/verifiers/interpreters
      score/, frame/, agg/
    pulse/                      # reuse reference workbench package
      src/                      # model, verify, runtime, CTK adapter
    services/
      ui.worker.ts              # view/event runtime
      synth.worker.ts           # score interpreter + state machine
      audio.compiler.worker.ts  # Pulse artifact lifecycle
      audio.host.ts             # trusted graph, phrase, analyzers
      audio.worklet.mjs         # trusted worklet adapter
      graphics.worker.ts        # Frame interpreter
      graphics.host.ts          # checked Canvas renderer
      telemetry.worker.ts       # Agg runtime
    desktop/
      app.tsx, dock.tsx
      PatchStudio.tsx, IRStudio.tsx, SystemInspector.tsx
      widgets.tsx               # generic View tree renderer
      project-io.ts, styles.css
    author/
      builder.ts                # optional trusted source builders
      author.worker.ts
    examples/
      bass-project.ts, counter.ts, bad-programs.ts
  test/
    kernel/, ir/, pulse/, integration/, browser/
  dist/
    patchos.html
```

Prefer small trusted adapter interfaces over elaborate dependency injection. All dialect implementations should be importable in Node tests without browser globals. Put `AudioContext`, DOM and Canvas calls only in browser host modules. Separate pure score-plan rendering from graph activation so it can be tested on arrays offline. The broker should be testable with fake ports and deterministic clocks. Separate the browser entry from package exports so code can be run in a single process for tests without treating that as proof of worker isolation.

## 14.2 Build strategy based on the reference

The existing `workbench/build.mjs` uses esbuild with `platform: 'browser'`, `conditions: ['ctk-source']`, and CTK's `singleHtml` / `packBlob` helpers. It embeds the author, compiler and processor code as packed blobs. It modifies the generated CSP to allow `data:` for the worklet module in the file URL mode. `toolkit.mjs` applies a small Wasm origin patch in a scratch copy during the build. These details are directly relevant; the implementer should start by reproducing `pnpm build` and `pnpm check` in the reference checkout, not guessing how to bundle CTK's private workspace packages.

PatchOS adds worker bundles for UI, Synth, Graphics and Telemetry, plus the existing Pulse compiler and audio processor. Build each as a self-contained script or supported module bundle without dynamic external imports. Embed all assets, including example projects and CSS. At boot unpack trusted scripts, create Blob URLs for dedicated workers, and use the validated worklet URL strategy from the reference for the supported file mode. Keep URLs alive as long as workers/worklets require them and revoke them when safe. Use the reference CSP as a starting point; explicitly audit directives for scripts, worker creation, Wasm, data URLs and `connect-src 'none'`. Test the generated CSP rather than simply weakening it until the app starts. Never append guest-supplied wire or source to the trusted worklet script.

```js
// Build sketch; exact CTK helper API comes from reference build.mjs.
const entries = {
  ui: 'src/services/ui.worker.ts',
  synth: 'src/services/synth.worker.ts',
  compiler: 'src/services/audio.compiler.worker.ts',
  graphics: 'src/services/graphics.worker.ts',
  telemetry: 'src/services/telemetry.worker.ts',
  processor: 'src/services/audio.worklet.mjs',
};
const blobs = {};
for (const [name, entry] of Object.entries(entries)) {
  blobs[name] = packBlob(await bundle(entry));
}
const html = singleHtml({
  title: 'PatchOS', connect: "'none'",
  body: '<div id="app"></div>', css: await styles(),
  scripts: [await bundle('src/desktop/app.tsx')], blobs,
});
await writeFile('dist/patchos.html', fileModeWorkletCsp(html));
```

The authoring worker is optional and distinct. For trusted local JS builders, the reference guide uses a disposable worker with bundled builder code and user source at build time. Show a warning/explicit Run action, set a watchdog, cap result size, and terminate on completion. CSP and Worker separation improve operational safety but are not a robust sandbox against hostile JS. Imported projects run only inert wire by default; do not add a global `unsafe-eval` to support the editor. A stricter v0.1 may omit JS execution and provide builders for first-party examples only. The service and compiler workers must never evaluate arbitrary source.

## 14.3 Build commands and compatibility target

Proposed implementer workflow:

```sh
# Reference check before modifying anything.
git clone https://github.com/wesen/2026-12-13--pulse-ir
cd 2026-12-13--pulse-ir
git checkout 5db3037b452d1b8031bdf4545efe456ba85b228a
git submodule update --init compiler-toolkit
cd workbench
pnpm install --frozen-lockfile
pnpm check
pnpm build
# Open dist/pulse.html directly in the supported Chromium browser.

# New PatchOS repo: proposed scripts.
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm test:browser
# Open dist/patchos.html directly, no local server required.
```

The final HTML must work without network connectivity and without Node or a web server at runtime. Pin exact tool versions and document the tested Chromium version. `file://` behavior and AudioWorklet availability can vary; use the existing workbench as an empirical baseline and make the supported configuration explicit. Development mode may use localhost for faster iteration and debugging, but passing localhost-only tests does not satisfy the packaged artifact requirement. If direct-file audio cannot be made to work in the supported environment, report the blocker clearly and provide a localhost fallback rather than silently calling a server-dependent build self-contained.

# 15. Testing and implementation sequence

## 15.1 Verification and compiler tests

Use small, deterministic Node tests for every dialect. Test strict decoder rejection before constructing CTK IR. All source snippets should have actual wire fixtures and golden outputs. Avoid testing only success paths. A service may have its own interpreter and verifier but must share the same scalar semantics used by its tests.

| Area | Minimum acceptance tests |
|---|---|
| Common IR | Duplicate definitions, wrong type/edge arity, non-dominating use, unreachable/cyclic CFG, recursive call, invalid op/attr, oversized wire, budget overflow. |
| Regions | Unknown region, forbidden read/write, exact upper boundary, wraparound, index unknown, verified mask, checked fallback, wrong element type. |
| View/Event | Duplicate widget IDs, unsafe prop, unbound event, invalid state type, excess tree/send count, forged method/cap slot, successful state/outbox, rejected send clears pending. |
| Score | 16-step deterministic pattern, exact event count, out-of-range pitch, invalid BPM/level, too-long phrase, oversized repeat, generated Pulse independently accepted/rejected. |
| Pulse | Run reference `pnpm check` equivalents; compare interpreter and CTK Wasm across multiple blocks, ring wrap, live control change; prove no unauthorized region access or external imports. |
| Frame | Known sample input -> exact display list, bounded emission count, invalid coordinates, stale surface generation, unauthorized surface, resize and slow-worker coalescing. |
| Agg | Fixture trace -> exact counters, saturation, scope filtering, bounded state, overflow/loss accounting, no recursive observation of telemetry delivery. |
| Compiler reports | Real source -> Pulse -> Mid -> Wasm links; missing sites shown honestly; stale report never attached to new draft. |

Differential tests compare the same wire program, initialization, inputs and runtime parameters through the reference interpreter and CTK Wasm. Use exact bit comparison when semantics permit; explicitly handle NaNs, signed zero and f32 rounding. Compare persistent state across calls as well as output. Keep optional optimizations and profiling separate in tests; prove that turning them on does not change observable behavior for the fixture bank. Fuzz bounded valid and malformed wire programs; a bounded decoder should reject invalid data without crashing or allocating unexpectedly. Run CTK's affected tests if refactoring shared graph/range utilities or changing lowering/provenance.

## 15.2 Kernel and lifecycle tests

The broker is the most important new trusted component. Test with fake ports and injected clock. Create a malicious or buggy guest effect record for each of the following: wrong sender, forged object/handle, wrong method, incompatible version, revoked ancestor, stale instance generation, oversized payload, ungranted program install, reference from another project, reply from wrong service, duplicate reply, queue flood, causal fan-out loop. Every attempt should fail without delivery or unbounded state growth. Inspect reservations before and after failure. Verify that a Stop or Reset works while the normal queue is full.

Add cancellation and race tests using deferred promises: Play then Stop before compilation, Play A then Play B with A finishing last, replacement compile failure while A plays, stale Tone after B activation, project destruction during worklet readiness, duplicate activation, renderer frame after surface destruction. Assert exact service state and cleanup: pending entries, active voice, subscriptions, candidate reservations and worker artifact cache. The old active revision is preserved when a candidate fails. Check that no disposed instance is resurrected by late events.

## 15.3 End-to-end browser checks

Run real supported Chromium tests against both localhost and the emitted file artifact. Playwright can drive user gestures, inject known deterministic input, inspect trusted diagnostic state, and listen for worker/page errors. Use offline audio rendering or a trusted fake Audio adapter for numerical assertions; also perform a real AudioWorklet smoke test on the packaged file and manual listening test. Headless audio availability may vary; label skipped real playback rather than asserting it passed.

Required scenario:

1. Build from clean dependencies; open `dist/patchos.html` with network disabled. Verify no external requests or missing assets. Initial page is silent.
2. Enable audio, click Play, observe UI Event handler -> Synth score -> Audio preparation -> worklet ready -> confirmed Playing. Check that the author worker is gone and the chain still works.
3. Drag Tone. Verify the active generation is unchanged, the accepted value reaches the worklet, and the filter state is not reset. Stop and check the graph is torn down or muted according to policy.
4. Select a Frame program, activate it and observe a bounded custom display list derived from the correct Audio snapshot. Replace it with an invalid region access; old frame program remains active and the rejection is visible.
5. Edit Score and compile/apply; observe new emitted notes, generated Pulse lineage and a new active generation. Submit an unsafe Pulse program; no new artifact is activated.
6. Inspect capability graph, revoke the UI control grant and attempt Play. Expect a visible denial. Restore by explicit reprovisioning; reset closes all resources.
7. Export a project, reload, import and verify fresh grants, accepted program revisions and logical connections. Ensure no audio starts automatically and no author source is executed during import.

Capture a short trace and screenshots of the successful demo. Record the browser/OS, versions, build hash, artifact bytes, test results and known limitations. Do not treat screenshot-based UI checks as proof of security. Run repeated replacement/stop cycles and check for leaked workers, audio nodes, URL objects, pending requests and retained artifacts. Confirm UI responsiveness while compiling and while the telemetry feed is saturated.

## 15.4 Milestones and definition of done

Sequence by vertical slices, not by completing all abstractions before the first demo.

| Milestone | Implementation | Demonstrable exit criterion |
|---|---|---|
| M0 — Reproduce baseline | Pin repo/submodule; build/check reference; understand inspection and file-mode audio | Existing `pulse.html` opens and CTK preset checks pass, or documented blockers are fixed. |
| M1 — Kernel + counter | Broker, accounts, scoped grants, fake ports, View/Event and renderer | A counter button runs installed Event IR; sends to a fake service; forged/revoked grant rejected; trace shows it. |
| M2 — Audio adapter | Port Pulse compiler and worklet; separate candidate/active revisions | Existing Gain and moving average compile and run in PatchOS; reject unsafe program; Stop during prepare works. |
| M3 — Score + synth | Bounded Score dialect, note plan, generated Pulse, Synth state machine | Play button sends score ref, Synth generates plan/Pulse, Audio plays; Tone updates same generation; trace is real. |
| M4 — Frame + Agg | Bounded interpreters, scoped subscriptions, canvas adapter, trace reducer | Audio drives custom geometry; changing Agg changes displayed counters; scope and feedback-loop tests pass. |
| M5 — Workbench | Dock, IR Studio, graph/proofs/lineage, System Inspector | Inspect exact click path and revision, edit/verify/apply or reject examples, revoke grant. |
| M6 — Package and harden | Import/export, cleanup, CSP/file build, tests, documentation | Single offline HTML passes acceptance scenario on recorded Chromium version; no known critical lifecycle/security bug in supported model. |

M3 is the smallest impressive demonstration. If the project runs short on time, ship M3 plus a basic raw trace and one Frame visualizer before building sophisticated editors. Do not substitute a mocked IPC trace or a JavaScript button callback for M3. M4/M5 complete the richer research workstation. Optional authoring JS, animation presets, local autosave, WAV import and custom graph editing are secondary to the core demo.

For each milestone, land tests with the code, preserve the actual verified wire fixtures, and record decisions in a short architecture note. The implementer can refactor CTK internals freely if it reduces duplicated logic, but should keep the service contracts and test evidence coherent. Avoid spending the first week on a universal IR framework; two or three concrete independent verifiers will reveal the right extraction points.

# 16. Security boundaries, trade-offs and future work

## 16.1 Threat model for the experiment

**In scope:** untrusted serialized service programs and project files, malformed inputs, forbidden memory or effects, incorrect resource declarations, accidental loops, event amplification, forged logical references, stale asynchronous results, crashes and resource leaks. The prototype should reject or contain these within its stated model. Guest IR can be submitted by an adversarial client; the verifier cannot assume that the author builder was used.

**Trusted:** browser and its JavaScript/Wasm engines, shell, kernel and authority registry, service workers' bundled runtime code, wire decoders, verifiers, interpreter implementations, Pulse lowering and backend, host adapters, the project provisioning policy and any approved compiler patch. A malicious trusted worker can circumvent logical capabilities. Do not expose a general-purpose worker API to guest code and call it seL4-like isolation. The system is a capability model implemented in trusted userspace, not a proof of hardware isolation.

**Out of scope:** hostile arbitrary JavaScript run in an author worker, malicious browser extensions, compromised engine or compiler, covert/timing channels, strong noninterference, browser denial-of-service guarantees and hard real-time safety. Direct-file packaging and a restrictive CSP reduce external dependencies and accidental network access, not the authority of every possible trusted script. A user with devtools can of course alter their own local system. Be explicit about these boundaries in the README and UI.

The layered safety argument for Audio is: strict wire decode -> independently checked Pulse semantics -> trusted lowering -> browser Wasm structural validation and linear-memory sandbox -> trusted host clipping/stop. A bug in a verifier or compiler can still invalidate the intended region and termination guarantees. The capability broker enforces only its own logical objects; it does not inherit seL4's formal verification. For control services, use independent verifier and interpreter checks, bounded data and event fuel. For all services, rate limits, cancellation and cleanup are needed in addition to per-program verification.

## 16.2 Important decisions and alternatives

| Decision | Rationale | What could change later |
|---|---|---|
| Independent service dialects | Simplifies local invariants and avoids accidental widening of authority | Extract common fragments once concrete use cases establish them |
| Control-service interpreters | Easy to inspect, debug and bound; sufficient for small workloads | Lower hot pure kernels to Mid/Wasm after measurement |
| CTK Wasm for Pulse | Real compiler reuse, existing provenance and differential checks | Optional optimized or native backends, separately validated |
| No general synchronous IPC in IR | Eliminates nested blocking calls and most service deadlock patterns | Explicit resumable workflow IR with continuation and resource accounting |
| Pre-rendered phrase + live Pulse | Reuses existing audio transport and keeps timing complexity manageable | Live voice scheduling, polyphony, MIDI and custom oscillator lowering |
| Geometry display list, not GPU shader IR | Custom visuals with small validation and portable file-mode rendering | Typed pixel kernels, WebGPU and separate GPU authority model |
| Scoped snapshot feeds, no shared memory | Simple packaging and message semantics | Shared buffers for high-throughput services with explicit lifetime/ownership |
| Fixed topology, replaceable programs | Delivers a coherent demo without a general graph language | Visual routing with typed ports, admission control and capability provisioning |
| Trusted JS authoring optional | Builder convenience without pretending JS is sandboxed | Parse restricted source or run hostile frontend code in stronger isolation |
| Single HTML | Portable, replayable artifact matching reference workbench | Hosted multi-user mode with explicit threat model and persistent services |

## 16.3 Where the architecture becomes more interesting next

After v0.1, introduce a filesystem/query service that deliberately does not have the same termination model as Pulse. A safe query over an arbitrarily large directory should yield batches with a continuation, not pretend the total input length is statically bounded. Introduce cancellation and a per-step budget. This is a natural second generation of service semantics. A workflow service can combine durable event handlers, timers and typed continuations. A physics/graphics pipeline could exchange typed shared buffers and use a dedicated numeric IR. A real-time voice synthesizer could lower oscillators and envelopes to Pulse and schedule control events on an audio clock.

The next major research direction is **compositional effects and resource semantics across service boundaries**. A local verified function can send an asynchronous request. The receiver may install new code, allocate resources and generate future events. Local work bounds do not compose into global liveness or security automatically. PatchOS should expose that tension through concrete diagnostics and controllable experiments, not hide it beneath a universal runtime.

# 17. Reference index and handoff checklist

## 17.1 Reading order for the implementer

Start with the current reference checkout and follow the actual data path; the design documents capture ideas that may not all be wired into the live app yet. All links below refer to the inspected revision.

| Reference | Read for |
|---|---|
| [workbench/README.md](https://github.com/wesen/2026-12-13--pulse-ir/blob/5db3037b452d1b8031bdf4545efe456ba85b228a/workbench/README.md) | Build/check instructions, direct-file playback, revision behavior. |
| [workbench/build.mjs](https://github.com/wesen/2026-12-13--pulse-ir/blob/5db3037b452d1b8031bdf4545efe456ba85b228a/workbench/build.mjs) and [toolkit.mjs](https://github.com/wesen/2026-12-13--pulse-ir/blob/5db3037b452d1b8031bdf4545efe456ba85b228a/workbench/toolkit.mjs) | Self-contained packaging, esbuild, origin patch. |
| [workbench/pulse/src](https://github.com/wesen/2026-12-13--pulse-ir/tree/5db3037b452d1b8031bdf4545efe456ba85b228a/workbench/pulse/src) | Actual Pulse wire grammar, verifier, CTK IR and lowering. |
| [workbench/audio.ts](https://github.com/wesen/2026-12-13--pulse-ir/blob/5db3037b452d1b8031bdf4545efe456ba85b228a/workbench/audio.ts) and [processor.worklet.mjs](https://github.com/wesen/2026-12-13--pulse-ir/blob/5db3037b452d1b8031bdf4545efe456ba85b228a/workbench/pulse/processor.worklet.mjs) | Phrase and file transport, WebAudio graph, controls, stats, clipping and fault handling. |
| [compiler-ctk.worker.mjs](https://github.com/wesen/2026-12-13--pulse-ir/blob/5db3037b452d1b8031bdf4545efe456ba85b228a/workbench/pulse/compiler-ctk.worker.mjs) and [inspection.ts](https://github.com/wesen/2026-12-13--pulse-ir/blob/5db3037b452d1b8031bdf4545efe456ba85b228a/workbench/inspection.ts) | Compiler protocol, reports, provenance, measurement and profiling. |
| [builder.ts](https://github.com/wesen/2026-12-13--pulse-ir/blob/5db3037b452d1b8031bdf4545efe456ba85b228a/workbench/builder.ts), [examples.ts](https://github.com/wesen/2026-12-13--pulse-ir/blob/5db3037b452d1b8031bdf4545efe456ba85b228a/workbench/examples.ts) and [check.ts](https://github.com/wesen/2026-12-13--pulse-ir/blob/5db3037b452d1b8031bdf4545efe456ba85b228a/workbench/check.ts) | Builder conventions, components, parameter controls, test fixtures. |
| [PULSE-001 guide](https://github.com/wesen/2026-12-13--pulse-ir/tree/5db3037b452d1b8031bdf4545efe456ba85b228a/ttmp/2026/12/12/PULSE-001--pulse-browser-workbench) | Original workbench architecture and source snapshot. |
| [PULSE-002 guide and diary](https://github.com/wesen/2026-12-13--pulse-ir/tree/5db3037b452d1b8031bdf4545efe456ba85b228a/ttmp/2026/12/12/PULSE-002--programmable-pulse-workbench-and-interactive-compiler-graphs) | Author/compiler worker separation, graphs, controls, experiments, outstanding UI verification. |
| [compiler-toolkit submodule](https://github.com/go-go-golems/compiler-toolkit/tree/3d992083636851c43c436425178d47c0ee950d98) | IR fragments, generic SSA and dataflow, Mid lowering, Wasm backend, workbench packaging. |

The repository has a `ttmp` ticket structure and implementation diaries. Use a similar approach for recording milestone decisions and reproducible experiments if that fits the new repository. The design handoff can serve as the top-level design document, with subsequent task-specific notes explaining changes to the chosen API.

## 17.2 Final implementer checklist

A release is ready when the following are true:

- [ ] `dist/patchos.html` opens on the documented Chromium baseline with network disabled, no runtime package installation or server.
- [ ] Every service has a documented versioned wire grammar, explicit entry contract, effect/authority model and bounded verification/runtime policy.
- [ ] The real `Play` handler is installed Event IR; it sends an inert Score program reference through a scoped capability. Synth generates Pulse and Audio verifies it independently before executing compiled Wasm.
- [ ] The same live application can stop, update tone, replace a score, render custom Frame geometry, and run a custom Agg reducer after its author worker exits.
- [ ] The inspector shows real program identities, proof facts, causal IPC, grants, revision-aware lineage and measured versus abstract resources.
- [ ] Invalid programs, missing authority, over-budget requests and stale messages are rejected with no unauthorized effect. Stop/Reset clean up reliably under races.
- [ ] Reference Pulse differential tests, service verifier tests, kernel adversarial tests and the end-to-end browser scenario pass on the recorded build. Any skipped tests or file-mode blockers are explicitly documented.
- [ ] Export/import reconstructs a project without restoring live authority or executing embedded author scripts.
- [ ] Source, build instructions, supported browser, test evidence and remaining limits are included. The code is small enough that another implementer can add a new independently programmable service.

**Final target:** a real, inspectable system in which code, data and authority can move independently. The first success is not the number of dialects or the sophistication of the desktop. It is a single click whose causal path crosses several genuinely different validated computational environments, produces sound and visuals, and can be traced from the original UI operation to generated Pulse and actual Wasm.
