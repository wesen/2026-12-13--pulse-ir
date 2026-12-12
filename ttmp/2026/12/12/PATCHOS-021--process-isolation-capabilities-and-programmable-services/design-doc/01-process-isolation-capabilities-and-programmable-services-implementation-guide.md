---
Title: Process isolation capabilities and programmable services implementation guide
Ticket: PATCHOS-021
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-014--patchos-workstation-v3/sources/patchos-workstation.md
      Note: Original design and acceptance
    - Path: repo://workbench/os/kernel.ts
      Note: Request lifecycle
    - Path: repo://workbench/workstation/main.tsx
      Note: Desktop and live queries
    - Path: repo://workbench/workstation/runtime.ts
      Note: SDK runtime
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T16:37:26.52670899-05:00
WhatFor: ""
WhenToUse: ""
---

# Process isolation, capabilities and programmable services

## 1. The unit of isolation

The first service milestone makes a launch observable. This milestone changes what can continue running independently and who can operate a resource. It targets the browser OS described in the PATCHOS-014 handbook. The input domain is accepted JavaScript-authored package data, the workstation’s existing ten IR dialects, trusted native adapters, workspace files, local links and audio supported by desktop Chromium. The desktop must still start from a single offline document.

A worker has its own JavaScript realm and message queue. It does not by itself confer permission to read a directory, operate a window or create sound. A capability is the authority to perform a specified operation on a resource. The host keeps the authority in a table. The worker only receives names and resource references meaningful under its own account. If a package invents another resource number the receiver must still check ownership. This is also why the workspace export never serializes running worker objects or grants.

Read the existing worker support in `workbench/os/host.ts` and `os/service.ts`. The former creates a worker from packed source and performs a request over MessageChannel. The latter wraps a synchronous service handler. Use these for new computation. An application that also emits asynchronous effects needs a return channel for those effects. Reuse the same transport primitives. Do not run author JavaScript in the persistent process. The authoring worker remains short lived.

```text
        trusted page                                application worker
 registry / desktop ── mount(package, model) ──────→ checked program
 React controls ────── event(key, payload) ───────→ Action turn
 React presenter ←──── resolved revision ────────── View evaluation
 broker          ←──── declared effect ──────────── request
     │                       │
 service endpoint ───── reply under the same owner → continuation
     │
 resource table → browser adapter or computational worker
```

A single global evaluator worker is the simplest physical design. It would make one slow package block all unrelated package applications. Prefer a worker lifetime bound to the application or mounted model. Infrastructure such as the compiler can remain transient. A service that owns an AudioContext or browser dialog must stay with the page. Put computation, state and policy behind the contract while the host supplies the actual user gesture and browser object.

## 2. Program checking and execution

The public SDK builds JSON expressions. `get` looks up a state field, `field` reads a record, and `set` replaces a state value. These are semantic operations and should be checked as such. Read `workstation/sdk.ts`, `runtime.ts` and `workbench/pulse/src/ctk.mjs` in that order. Pulse uses the compiler toolkit to build a typed graph and verify its use of values. Reuse the toolkit for the part of the UI language with defined data dependencies. Do not encode an entire mutable browser session in a pure numerical function.

The useful first compiler result is a verifiable program report. Identify a field read, literal, arithmetic operation and write in the Counter handler. Resolve the type of each value under the model schema. A write to an unknown field is rejected where the model is checked. A numeric operation on text should produce a diagnostic associated with that handler. Keep the runtime checks for dynamic events, collection sizes, file revisions and incoming replies. They depend on values unavailable during installation.

```text
Counter.on("up")
    read count : u32 ─┐
    constant 1 : u32 ─┴→ add : u32 → write count
```

For programs containing lists, replies, options and conditional effects, preserve the structured statement IR and evaluate it under the existing budget. Record which stage ran. A toolkit analysis of expression dependencies is different from emitting executable Wasm. Pulse and Brush already supply clear examples of the latter. Expose the model report next to View and Action rather than requiring a developer to inspect a worker console.

## 3. Resource operations and events

The existing application kernel already owns grants, credits, message history and cancellation. Add ordinary endpoints at this layer. The following table is the implementation map for closing the remaining direct host paths.

| Resource | Current files | Operation and lifetime |
|---|---|---|
| UI session | `main.tsx`, `View.tsx`, `runtime.ts` | Mount worker, admit event, publish revision, terminate on close |
| File and document | `files.ts`, `apps/Files.tsx` | Check directory ancestry and content revision, preserve recovery data, publish file changes |
| Surface | `graphics.ts`, `apps/Paint.tsx` | Create under owner, apply strokes, undo, redo, encode and release |
| Musical instrument | `instrument.ts`, `Scope.tsx`, `audio.ts` | Prepare a generation, create voice, receive bounded snapshots, stop and release |
| Pipeline | `workflow.ts`, `apps/Tools.tsx` | Start a limited plan, page through directory calls, cancel and release |
| Telemetry | `capture.ts`, `apps/Inspect.tsx` | Read authorized snapshots and process state, stop recording and clear payloads |
| Local page | `apps/Browser.tsx`, `files.ts` | Resolve relative names inside the supplied root and delegate file access |

Use a resource’s existing identity when it is already unique per owner. A new universal object database would duplicate the window, file and voice tables. Store a separate handle only when more than one resource of the same kind can exist per owner. Provide a close function at the point of acquisition. The last window or an explicit process termination must run those functions even if the application never requests cleanup.

A subscription is a revocable relation between a producer, an owner and an event handler. Represent the binding as a key on the model. Reusing the key replaces its previous subscription. Bound the number of subscriptions with the existing outstanding-work policy. A producer of high-rate signals should retain the latest sample for presentation. Audio processing continues independently of display. Preserve final state and cancellation messages even when intermediate redraws are coalesced.

```text
on close(owner):
    prevent new requests
    abort pending calls and detach subscriptions
    terminate the application executor
    release owned voice, surface and workflow resources
    remove windows and display updated process inventory
```

## 4. Trust boundaries

Every effect leaving a worker must be checked against the imports of that launch. Never trust a worker-supplied owner ID. Use the owner captured by the host when attaching its message handler. Do not transfer JavaScript functions in messages. Values such as DOM nodes, AudioContexts and live grant objects stay inside host adapters. The renderer should receive only bounded presentation data and routing information. Restore from a workspace by verifying the package anew and asking for fresh rights.

Use the existing cancellation signal to stop in-flight work. In a request chain, a parent waiting for a worker reply must not block a child call scheduled on the same owner. `Kernel.schedule` dispatches asynchronously, which permits the child to run. Include the parent context when forwarding effects and verify the trace with System Inspector. Cap request work even when the worker is isolated. The shared kernel budget exists to control the host work a client can cause.

## 5. Running the acceptance exercise

Start at `workstation/build.mjs` and check that every worker is packed. Then execute one coherent workload.

1. Launch two applications and inspect distinct process identities. Change a field repeatedly and confirm that the display settles on the latest committed revision.
2. Exercise Inventory with a selected directory and Synth Studio with a running voice. Revoke a grant or terminate one process. Its resources must disappear while the other continues.
3. Draw, cancel a stroke, save PNG and resolve it from a Markdown page. Confirm that ownership checks survive the trip through the browser adapters.
4. Run a Terminal pipeline and inspect the request chain. Verify that process inspection does not continuously generate its own request history.
5. Export the workspace, restore it offline, and verify files and inert packages. A live worker or old authority must never be required for import.

The primary reference is the imported handbook §§2.2–2.3, 4, 9–11, 13–17. Browser evidence belongs in this ticket. Report any interface still using a direct host call and the reason. Prefer measured facts about owner counts, worker lifetime and actual bytes to a statement of general OS conformance.

## Later

- Native drivers and hardware boot are outside the specified browser platform.
- External network reading remains optional because the portable build is offline.
- Further instruction selection and loop optimization depend on profiling after the execution boundary is stable.
