---
Title: Tracing requests and supervising applications from CTK JS
Ticket: PATCHOS-027
Status: active
Topics:
    - patchos
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://compiler-toolkit/apps/js/src/runtime.ts
      Note: Async frames and closures
    - Path: repo://compiler-toolkit/packages/toolkit/src/ir.ts
      Note: Interpreter frame and work loop
    - Path: repo://workbench/os/kernel.ts
      Note: Request identities and owner lifetimes
    - Path: repo://workbench/workstation/ReactSession.tsx
      Note: Async activation observer
    - Path: repo://workbench/workstation/apps/IR.tsx
      Note: Pulse compilation views
    - Path: repo://workbench/workstation/apps/Inspect.tsx
      Note: Inspector UI
    - Path: repo://workbench/workstation/capture.ts
      Note: Exchange history
ExternalSources: []
Summary: Move System Inspector and IR Studio into trusted CTK-JS applications and add service messaging, background owners, traceable debugging and process supervision.
LastUpdated: 2026-12-12T21:44:21.900315758-05:00
WhatFor: ""
WhenToUse: ""
---

# Tracing requests and supervising applications from CTK JS

## Start with a request you can observe

Open a fresh desktop. Start System Inspector, enable Capture bodies, filter Requests by `ui.mount` and launch Browser. In the selected row the sender is desktop. The path below it names a Browser window, a process ID and `@main/react`. Expand Executable. The bytecode belongs to Browser even though the shell sent the request. Understanding those distinct identities is the first prerequisite for supervising a running application.

The goal of this ticket is to follow a request into an application service, examine its execution and recover from a failed service without confusing old work with a replacement process. The final two native tools, System Inspector and IR Studio, must use the same compiled application path as the tools they inspect. Their privileges are explicit service grants. The kernel still owns the evidence and decides which operations a caller can perform.

The source survey below uses revision `38928d1`. Workstation paths are relative to `workbench/workstation/`. CTK paths start at the repository root. PATCHOS-025 supplies restricted service imports. PATCHOS-026 supplies editable named modules and the process for rebuilding a shipped tool. Interfaces labeled proposed are work for this ticket.

### Domain and assumptions

- Applications and background services are trusted local packages on one desktop. A background service has an owner and a compiled entry module, and can continue after the window that requested it closes. Its lifetime ends at stop, replacement or desktop shutdown.
- Requests use declared methods and structured-cloneable arguments subject to the existing broker limits. Replies can be asynchronous. Subscription handles remain scoped to their owner and actual grant.
- Source debugging covers interpreted CTK-JS handlers and module functions. Native React internals, the JavaScript engine's own stack and AudioWorklet instructions remain outside the source debugger. Pulse IR and generated Wasm are inspected through the existing compiler reporting path.
- Capture is explicit. It may reveal document contents, function arguments or local values. Keep it in memory and let the user stop and clear it. A public share link must not confer administrative capabilities on an application.

## The execution model to learn first

The compiler toolkit (CTK) translates JavaScript modules into bytecode. At mount the host translates that bytecode to ign, an intermediate representation (IR) whose operations the interpreter evaluates. A manifest names an application. Installation creates a registry generation. Launch creates a new owner with method grants and zero or more associated windows. A window is identified by a desktop ID. A compiled module can create many function activations inside that window. These identifiers have different lifetimes. Two Counter windows can execute the same source with independent state and counts.

A grant carries a source label, destination endpoint, owner and method list. `../os/kernel.ts::Kernel.send` constructs a request with a request ID, root, parent, handler, depth, abort signal and the charged owner. It validates the grant and clones the input. The scheduler invokes the registered operation. A pending request can be cancelled when the grant is revoked or the owner destroyed.

```text
owner Desktop
    launcher -> registry.launch                root A
                    -> desktop.openWindow      root A
                          -> ui.mount          root A
                               |
                        new Browser owner
                               |
                  Browser -> hypertext.open    root B
                                -> files.resolve and files.readText
                                               root B
```

The diagram shows following a workspace text link once Browser is open. The second root begins after the component starts its own work. Within a delegated operation, the immediate sender changes but the request still consumes the same owner's authority and root budget. `runtime.ts::delegate` looks up the sender for that owner. A child request inherits the parent signal. The existing kernel rejects an ordinary parent with a different owner. Preserve that check. A service using its own file grant is an explicit change of authority and needs a separate connection between two traces.

### What the inspector already receives

- `capture.ts` subscribes to broker phases. Its exchange record carries request, owner, root, endpoints, timing and optionally input and reply. It can retain a separate snapshot of the program resolved at mount. Large bodies have a bounded preview.
- `main.tsx` supplies a telemetry snapshot of windows, events, grants, packages and audio voices. `desktop.ts::ui.inspect` combines window metadata with the bound source and the relevant session's view. Current enumeration starts with windows. A headless process would disappear from this view.
- `ReactSession.tsx` registers `HostRuntime.onAsync` and tracks turns across enter, suspension, resumption and leave. It records the service alias and method when an application calls `os.call`. Its call entry is produced before the broker creates the request ID.
- `apps/Live.tsx` maps source, bytecode and ign operations. `apps/Inspect.tsx` presents requests, grants and processes. `apps/IR.tsx` edits Pulse YAML and submits a compilation with optional profiling.

### Evidence and the missing instrumentation

Run `scripts/01-probe.cjs` from this ticket by passing the file to Node on standard input from `workbench/`. It compiles a module with a single asynchronous request and runs it using CTK's actual `ModuleSession`.

```js
export async function run(request) {
  const value = await request()
  return value + 1
}
```

With a request resolving to 41 the function returned 42. The probe observed enter, suspend, resume and leave for activation 2. The suspend and resume events both reported bytecode offset 8. There was no field carrying the value of the local variable. The numbers describe this compiler revision and fixture only. This rules out a UI-only implementation of local inspection. Displaying a guessed variable value from the source line would be misleading.

## Deliver one supervised service first

Use a small service that summarizes image metadata for a window. Its sole method accepts a list of names and file sizes and returns a count and total. The window obtains the list through its own directory grant. This first example needs no filesystem grant on the service, which makes accidental authority transfer visible. A second example can explicitly give the service its own scoped directory and inspect the difference in the trace.

```js
// Proposed named service module
export async function summarize({rows}) {
  return {
    count: rows.length,
    bytes: rows.reduce((n, row) => n + row.size, 0)
  }
}

// Client code, after the host grants the alias
const result = await os.call("pictures", "summarize", {rows})
```

### Registration, binding and execution

Extend `sdk.ts` with a named service declaration describing the exported interface, entry, files and allowed method names. Give the worker compiler the same module source shape used by React entries. A service entry exports functions and does not need a default React component. Extend `runtime.ts::verify` to check a declared service against its own executable and allow a package with a service and no window. The current check requires models corresponding to windows. Imported executable comparison must cover service entries as well.

Extract the module instantiation and call tracking code from `ReactSession.tsx` once both the React path and the service path need it. One consumer publishes a component. The other looks up the exported functions and registers only the declared names. Pass a service API bound to its own grants for outgoing operations. Never pass a raw broker context or the caller's grant objects to a service module.

A direct function call between package objects would skip method checks, owner cancellation and trace recording. Register the running service with the existing broker. Resolve its declared import to an endpoint bound to the current process generation. Give the caller an ordinary grant on that endpoint. Add endpoint removal to the kernel if necessary. Removing a registration must also invalidate the inbound grants and disconnect subscriptions bound to that instance.

```text
client owner C
  call pictures.summarize        request R, root A
          |
       broker validates grant C -> service instance S
          |
  S runs compiled export        activation F, caused by R
          |
  optional S -> files.list      request Q, root B
          |
  return result through R
```

Keep `R` in host-owned causality metadata when creating the service activation. Ordinary nested calls on owner S use its own turn. Link the first turn back to R in the inspector. Do not let a package claim any arbitrary parent ID. Propagate cancellation from the inbound request into the activation, and charge cross-owner hops against the existing causal work budget so two services cannot evade it by calling each other. The receiving owner still pays for its own work.

### Lifetime and restart

Track processes independently of the window map. A process record needs owner, application identity, installed generation, window IDs, provided endpoints, active operations and cleanup functions. The existing `connect` creates a cleanup set. Put registered endpoints, observers, timers and module sessions in that set. Window close drops a window. Stop tears down the owner. An ordinary window application still ends when its last window closes.

```text
start -> running -> stopping -> stopped
            |
            +-> faulted -> cleanup -> stopped

restart(stopped process):
    resolve the selected installed generation
    request the permissions required for a new launch
    create a fresh owner and new endpoints
    mount windows or start service modules
    associate the new owner with this restart action
```

A late reply from the former instance must not update the new instance. Key every pending activation and endpoint by its live owner, check that identity before publishing and abort outstanding requests at teardown. Revocation is narrower than termination. It invalidates the selected grant. Surface the denied request and the affected application while leaving unrelated grants usable. Explicit restart is easier to reason about than an automatic restart loop that could reissue a write.

## Connect a source line to a request

A root groups related calls but cannot uniquely identify one. Two reads of the same file within one async handler illustrate the problem. Store the broker-assigned request number on the session's service-call row. Add a host-only dispatch observer at the point `Kernel.send` allocates its ID. Use a callback carried by the host call context, outside the cloned input. Record the ID, activation and bytecode origin together. Preserve the existing promise return value for application callers.

Proposed trace record fields are shown below. Time values use the same monotonic clock on the page.

```text
CallSite
  owner, window or service, generation
  function address, activation, file and offset
  request, root, causedByRequest
  enteredAt, suspendedAt, resumedAt, leftAt
```

A click on the Activity call row selects Requests by request ID. If a stored body has expired, show the retained metadata while it exists. A click on the request's origin returns to the appropriate function and source line. Keep separate labels for a live executable queried from `ui.inspect` and a program captured at mount. Inspecting a previous installation by looking up today's package can display the wrong code.

### Execution counts, timing and locals

Invocation counts come from `runtime.calls`. They say how often a function ran. Record active execution intervals separately from suspension intervals. For an async activation, close the active interval at suspension, open a waiting interval, and reverse the operation at resume. End the final interval on leave. Nested calls make these inclusive elapsed times. Label them as such. Service duration comes from the broker, and can overlap other requests. Summing those durations does not yield CPU usage.

The interpreter is in `compiler-toolkit/packages/toolkit/src/ir.ts`. Its `run` method owns a map from SSA values to runtime values and follows basic blocks using terminators. SSA means each computed value has one definition. A source variable can correspond to multiple values over its lifetime. The JavaScript translator in `compiler-toolkit/apps/js/src/translate.ts` attaches source origins. The host runtime in `compiler-toolkit/apps/js/src/runtime.ts` owns async frames and closure contexts.

Add an optional debug observer to the shared interpreter with the current function, instruction origin and a scoped accessor for selected values. Add JavaScript binding information at translation where a source name can be associated with a register or context slot. Preserve the bytecode offset and file identity. Studio diagnostics and the live debugger can then point to the same file. Avoid copying the entire interpreter map or walking object getters on every operation. Snapshot primitives and bounded summaries of explicitly selected values. Show when a binding is unavailable.

### Stepping without blocking React

First deliver previous and next source locations over a captured execution. That is recorded navigation. Live pause and step require a resumable execution boundary. The current interpreter runs synchronous code on the same thread that draws the inspector. Blocking it on a user command would freeze the inspector.

Factor the interpreter loop into an explicit frame containing block, predecessor, next value, incoming arguments, environment and fuel. Drive that frame to completion by default. For debug-enabled handlers retain the call stack at a requested origin and return control to the event loop until the operator continues. Preserve async suspension state and pending exceptions. Use the same instruction evaluator for both modes. The shared CTK change belongs in its own upstream change with the submodule pinned to the reviewed version.

```text
debug step on a stopped handler:
    remember its current file, line and call depth
    resume the interpreter frame
    at the next distinct executable source location:
        record selected locals and the activation
        yield to the inspector
    if awaiting a reply:
        show the wait and resume through the async frame
```

Start with explicitly invoked service and event handlers that the host can resume. For synchronous React render functions use recorded source navigation. A React render must return a tree synchronously. Arbitrarily yielding inside it needs a separate renderer scheduling design. Make the two kinds of navigation visibly different.

## Proposed control APIs and application migration

| Operation | Purpose and policy |
| --- | --- |
| process.list | Include headless records and window membership |
| process.stop, restart | Supervise another selected owner through the shell |
| process.revoke | Invalidate a named grant and report affected work |
| telemetry.watch, clear, toggle | Reuse the existing stream and explicit body capture |
| debug.attach, step, resume, detach | Own an authorized debug session for one process generation |
| ui.inspect | Fetch a selected live view and activation history |
| compiler.compile | Compile a Pulse request and return the existing report |

Keep service method exposure restricted. The UI should never receive mutable kernel arrays. Serialize telemetry into snapshots and exclude the inspector's own polling and capture traffic from the trace it is presenting. Detach and resume a paused target when its debug client closes. Stopping a target requires an explicit operator action. Keep a shell action for closing a failed inspector so one debugging tool cannot make supervision unavailable.

Move `apps/Inspect.tsx` and the application parts of `apps/Live.tsx` into named modules. Keep reusable listing, graph and CodeMirror views in the host library also consumed by Studio. Move `apps/IR.tsx` to a compiled program using the same host views, the existing YAML reader with aliases disabled and `compiler.compile`. Its current trial renders one second of a 440 Hz tone at 48 kHz. Preserve the distinction between offline elapsed time and instrumented block counts. Clicking a captured Pulse compile request should load exactly its wire input in IR Studio.

## Delivery and verification sequence

1. Establish request identity first. Compare two identical reads from one handler and follow each distinct request back to source.
2. Run the summary service with no window. Close a client, launch a second client and inspect its reply. Revoke a live grant. Stop and restart the server. Confirm the old endpoint is unusable and the new one has a fresh owner.
3. Record a function with an await. Step through source and check that the local value after resume is the returned value. Throw after resume and inspect the failing activation. Include a nested call to verify frame restoration.
4. Mount System Inspector and IR Studio as packages. Exercise an audio reply arriving after Stop, a stale file revision, and a captured Pulse input. Check that stopping the inspector releases all its subscriptions.
5. Run the existing workstation package and type checks. Use one browser walkthrough with disposable data. Record traces, screenshots and the exact pinned CTK revision in the ticket before closing it.

### Later

- Untrusted programs require execution isolation beyond the broker and shared React realm.
- Live suspension during a synchronous React render requires renderer coordination.
- Persistence of service execution across browser restarts needs a durable job format and a policy for replaying side effects.
