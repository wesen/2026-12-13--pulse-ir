---
Title: From a click to compiler IR and back
Ticket: PATCHOS-031
Status: active
Topics:
    - patchos
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://compiler-toolkit/packages/workbench/src/trace.ts
      Note: Snapshots and lineage
    - Path: repo://ttmp/2026/12/13/PATCHOS-031--compiler-explorer-for-patchos-developer-tools/scripts/01-probe.mjs
      Note: Proof of CTK instrumentation
    - Path: repo://workbench/bytecode.ts
      Note: Verified executable and source positions
    - Path: repo://workbench/workstation/ReactSession.tsx
      Note: Per-owner runtime and libraries
ExternalSources: []
Summary: A developer guide to CTK snapshots, scoped build traces, runtime probes and a shared PatchOS explorer.
LastUpdated: 2026-12-13T19:32:24.117601572-05:00
WhatFor: ""
WhenToUse: ""
---

# From a click to compiler IR and back

## Start with the question

When someone clicks Increment, the visible number changes. Which closure received the event? Which instruction added one? Was the result used? Did a service receive a message? Answer each question with a distinct observation. The JSX names the handler, the executable identifies the closure, the intermediate representation (IR) describes the calculation, and a recording tells us which operations ran. The request log is evidence for communication with services. A local React update needs no service call.

This ticket integrates the compiler-toolkit workbench into the PatchOS workstation. Read it with `workbench/workstation/apps/examples.ts` open at Counter. First learn the path through a single function. Then follow an application with modules and an asynchronous service call. The implementation assumes basic JavaScript, React and TypeScript. It does not assume experience writing an interpreter.

### Supported inputs and outcomes

The input is a successfully built PatchOS application containing a `ctk-js/1` program. Both single-file JSX and packages with an entry module and named files are supported. Live inspection covers mounted CTK React windows and CTK service processes. A debugger frame can identify a location in an instrumented build. The agent can inspect a successful build of its selected project. Retain existing viewers for declarative View IR, Action IR, Pulse and Wasm. They have different execution semantics.

For each supported program a developer should be able to do the following.

- Choose a function and move between JSX, bytecode offsets, ign values and basic blocks. Follow a created closure into its body, then inspect an argument or use of the result.
- Compare the original IR with the version instrumented for profiling. Compare separately built revisions by text. See which identities are valid in each comparison.
- Record the operations of a running program, inspect the hottest sites and the order of calls, and navigate from requests or debugger locations to relevant code.
- Use the same operations from App Studio, System Inspector and the Coding Agent. A tool query needs no second editor or additional model tool.

## The path that already works

`PatchSDK` is a JavaScript builder for application manifests and program resources. Its outer script declares requirements, a window and the code for that window. The author worker runs the outer builder in isolation. A JSX string inside `.react` is a second program. The distinction matters when showing source lines. Line 9 inside that string need not be line 9 of the outer `app.js`.

```text
 App Studio or Coding Agent
   | builder.build({code, files})
   v
 author worker -> PatchSDK -> JSX resource
                                |
               Sucrase, then CTK JS frontend
                                |
                    verified bytecode + positions
                                |
          package.programs[name].wire
                     /                    \
              build inspection          ui.mount
                     |                      |
              decode, translate     check bound resource
                     |                      |
              ign function         HostRuntime / ModuleSession
                     |                      |
                 snapshots             React callbacks
```

`workbench/workstation/jsx.ts` calls Sucrase and `compileSource` or `compileModules`. `workbench/bytecode.ts` serializes instructions, constants and source positions. The package can cross a structured-clone boundary. A JavaScript function or a CTK Value cannot travel through that boundary. `desktop.ts` checks the incoming executable against the program registered to the window. `ReactSession.tsx` gives each window its own runtime and supplies React, the approved UI components and an OS object bound to the owner.

There are two consumers of the same executable. A static trace can translate a verified build on demand without running its code. A mounted trace can use the session's original ign module directly. Running a second copy of the app to get a profile would measure another state, possibly starting timers and issuing unrelated requests. Use the mounted session for all runtime observations.

### Read a callback before implementing a widget

```js
<button onClick={() => setCount(n => n + 1)}>Increment</button>
```

The outer component creates a callback and passes it to React. On a click the callback loads the captured setter, creates an updater closure and calls the setter. React supplies the current state to the updater. The updater performs the addition. A later render reads the new state and emits a new element tree. React controls when it evaluates the updater. The trace should show observed order and should not imply all work shares one synchronous stack.

```text
 Counter
   CreateClosure ------> onClick#2
                           context slot -> setCount
                           CreateClosure ------> updater
                           call setter             |
                                                  n + 1
                                                   |
                                               return value
 React invokes Counter again -> useState -> rendered text
```

Counter has two click handlers. Their display names can look identical. `bytecodeListing` resolves function constants through a package-local address, then emits the unique function ID. Use that ID for navigation. Do not match closures by human name, row number or slot index.

### Arithmetic, control flow and source locations

Bytecode describes a register machine. A load writes the accumulator. A store copies from it. A jump names an offset. CTK's translator builds ign using static single assignment (SSA). Each SSA value has a single definition and a list of uses. Copies can disappear during translation. One bytecode instruction can also emit several values. A basic block is a sequence of operations with control leaving through the terminator. Edges of the control-flow graph (CFG) show possible successors. They do not describe data dependencies.

In the probe for this ticket the function `inc(n)` returned `n + 1`. CTK produced the following body.

```text
entry:
  %3 = context %closure
  jump b0()
b0:
  %4 = smi 1
  %5 = add %a0, %4, slot=0
  ret %5
```

The operand `%a0` is a parameter. Selecting `%4` should highlight the add as a consumer. Selecting the add should reveal its two inputs and its return user. Selecting the jump should reveal a graph edge. The return has no result ID. This is why the implementation needs line indices and executable site indices even though many operations have a value reference.

The translation assigns `loc.where` in `compiler-toolkit/apps/js/src/translate.ts` as the function ID followed by `@` and the bytecode offset. Parse the final numeric suffix only. The bytecode position table maps offsets to lines of the transformed file. Sucrase preserves line breaks here. Distinguish an exact position, the function declaration as a fallback, and a synthetic operation with no source. Never promise column precision.

## Design and ownership

### One trace service and two sources

The natural alternative is to pass the compiler module to a React panel. It cannot be cloned and exposes the mutable runtime. Instead extend the existing broker with a `trace/1` service. A build stores a reference to the successful bundle in an owner-scoped record. A live query resolves a process through the same lookup used by the debugger. Only the service sees the live module. The display receives plain objects.

```text
 Studio       Inspector / Debug         Coding Agent
   |                  |                      |
   +------- Compiler Explorer ---------------+
                      |                eval worker
                      |                     |
                   os.call            checked delegate
                      |                     |
                      +---- trace/1 --------+
                            |        |
                    owned build    live owner
                            |        |
                       CTK trace functions
```

Use separate rights for built data, live data and recording. Give Studio and the agent build access. Reserve live controls for the inspector. Scope build receipts to the caller. A study of two revisions needs a current and a comparison build, so keep the original and draft for the agent, or successive builds for Studio. Retire stale receipts when their slot is replaced. An unbounded global build history would retain source text for the lifetime of the desktop.

The build ID must stay outside the signed-off package data. Installing or exporting should not retain instrumentation or diagnostic history. A process identity is distinct from a package ID. Launching the same package twice produces two different sets of counters. On stop or exit remove the recorder from both owner cleanup sets. Do not let the recorder outlive its controller, survive a revoked grant or profile the inspector's own rendering loop.

### API guide

These are the operations to implement. Payloads are plain records passed through the existing `os.call(alias, method, data)` path. Calls from a JSX app still require rights listed by its PatchSDK builder. Use the existing owner, request and grant data in the broker context.

- `builder.build(project)` returns the existing bundle or diagnostic and a trace receipt on successful compilation. This is the only path that registers build artifacts.
- `trace.built({build, program, fn})` resolves an owned receipt and returns selectable programs, functions, source, bytecode and stage snapshots for one function. The comparison uses the retained previous revision if available.
- `trace.live({owner, fn})` resolves a session and reads the same function data with calls, recent activations and any profile. A live request ID can open the existing request viewer.
- `trace.profile({owner, ...})` starts or stops the instrumented run. Use the same owner checks for a refresh and for stopping. Sampling should never add instructions to an already instrumented copy.
- `p.trace(fn, program)` in the agent's `eval` tool returns a serializable selection from the last successful build of the current draft. The host checks the project first. Keep `p.bytecode()` for the existing query interface. Diagnostics still come from `p.build()`.

The exact selectors should use defaults for omitted function and program. Represent missing mappings as absent fields. Project code must not be able to send a raw module to the service or query an unrelated live PID through the agent. Use broker grants for control and the existing coding worker result budget for model output. Keep trace payloads out of request body capture to avoid copying source into the telemetry stream.

## Build one function trace

The browser export already supplies `translate`. Adding a second JS frontend to expose SSA would duplicate work. Reuse the CTK workbench's `Tracer`, `IRSnapshot`, `compare`, `track` and `cfgSvg`. A snapshot contains text lines, optional value IDs, source positions, a block index and a list of blocks. A value's lineage records arguments, users, operation history and source. Retain snapshot line numbers including the function header, block labels and closing brace. The CFG uses those indices in its SVG.

```text
inspect(wire, function):
    decode and verify the program
    find the requested translated function
    clone for analysis
    begin CTK tracing with history for this function
    run the profiling transformation as a named stage
    collect the input and changed output snapshots
    join each definition with its bytecode offset
    join offset with file, source line and closure target
    return snapshots, stages and mappings
```

An unchanged CTK step may omit its snapshot. The initial input step exists automatically. Present stages with elapsed times from the tracer. A timing measured during inspection includes the cost of doing that work on demand. Do not present it as the time the original application took to compile.

The host path has no native optimizing pipeline between ign and interpretation. Show bytecode, translation and the real instrumentation transformation. A second static pass over a different IR would create interesting screenshots but would misrepresent execution. The input and profiled IR share a compilation. The workbench comparator can use identity for that pair. Between separately compiled revisions call `compare(before, after, false)`. Equal numeric IDs across compiles do not establish provenance.

## Record an execution

`Module.run` interprets one operation at a time. The existing `runtime.calls` counts entries. The existing `runtime.onAsync` reports suspension and resumption. Neither tells us whether the true branch ran. The smallest experiment adds a CTK operation before each executed instruction on a clone, with its own counter index. Use `module.ir.op` once for the operation definition and `fn.builder(value)` to insert it. Keep recording state per runtime. The shared op definition must never close over an individual process.

```text
start(target, observer):
    retain target's original module and fuel
    clone the module and instrument its functions
    for each executable operation in stable order:
        insert a hit with an index
        associate index with function, line and offset
    install the clone on the runtime
    increase fuel to account for paired probes
    subscribe cleanup to both owners

on hit:
    increment the site count
    remember current site for a synchronous service call

stop:
    restore module and fuel
    retain a bounded plain summary for review
    remove all observation hooks
```

CTK skips `arg` and `phi` in its charged interpreter loop. Skip both when inserting probes. Every charged instruction now consumes one extra fuel unit. Doubling the existing per-invocation fuel preserves the previous number of application instructions. An instruction's count measures attempts, including a call that throws. Sum counts for work, not for elapsed time. Measure inclusive wall time at function execution boundaries and report suspended intervals separately where async data exists. Recording adds overhead. These are instrumented timings, not CPU percentages.

The existing request recorder already carries a request ID and root. Link the currently executing site at the call boundary. Preserve the debugger's separate statement stepping semantics and use its file and line to begin navigation. Reuse the history and byte limits of `policy`. Store only names, site indices, counters, durations and request references. Do not copy React objects, hook state, user arguments or locals into the recording.

### Probe result

Run `scripts/01-probe.mjs` from this ticket by piping it to `node --input-type=module` in `workbench`. It uses the same esbuild conditions as the application, Node 24.18.0 and toolkit revision `1a6f87b`. An existing closure returned 2 before switching modules, 3 on the instrumented clone and 4 after restoration for inputs 1, 2 and 3. The tracer reported five additions and the counter stopped at five. The CFG measured 366 by 213 in the generated SVG. Using the raw result ID as a probe index failed on a terminator. An extra empty stage had no changed IR. These observations determined the indexing and stage rules above.

## The human interface

Use a native React widget exported through `patchos/ui`, as with `Listing` and `Graph`. The host widget takes an OS call function and a selection. It never receives the broker. The applications remain compiled JSX packages. Starting the entire CTK page would insert a second shell into the desktop document. Use `Dock` with `R`, `C` and `T` to construct the panes and React portals to render the content. The dock implementation listens on document, so allocate it once. Explicitly transfer it between active explorer surfaces and unmount old portals. A layout preference may persist, but a previous program's content must not.

```text
 program | function | trace id | record | layout
 +-----------------+---------------------------+
 | source          | ign IR / passes / changes |
 |                 |                           |
 +-----------------+---------------------------+
 | bytecode        | CFG / why / runtime        |
 +-----------------+---------------------------+
```

Make the selection one small record. Changing the function resets the line. Clicking a source line selects a mapped instruction. Clicking an instruction selects its SSA output, if any, and scrolls the matching source into view. Clicking the graph selects an IR line. Selecting an argument or user jumps within that function. Following a closure changes function. The comparison pane identifies additions and removals in words or signs as well as color. Always make raw source and the existing YAML viewer reachable.

When a new query starts, ignore late replies for old selections. For a running target, reuse the inspector's observation cadence or offer an explicit snapshot refresh. A record button must make its current state visible. Stop when the tool is closed. Hide recording controls on static builds. In the agent panel give the explorer the whole work area when needed. A narrow project column is too small for two listings and a graph.

## Implementation sequence and review

1. Read `workbench/bytecode.ts`, `compiler-toolkit/apps/js/src/translate.ts`, `packages/workbench/src/{adapter,trace,compare}.ts` under the toolkit, then run the probe. Implement the trace projection and probe insertion together. Check positions and a two-branch function.
2. Add build receipts to `workbench/workstation/projects.ts`, register service methods near `supervision.ts`, and connect runtime observation in `ReactSession.tsx`. Study `runtime.ts` for grants, `capture.ts` for privacy and `debug.ts` for teardown. Exercise two launches of one app.
3. Export the widget via `ReactSession.tsx`. Wire `apps/Studio.jsx`, `apps/Live.jsx`, `apps/Debug.jsx`, `apps/Inspect.jsx` and `apps/CodingAgent.jsx`. Declare the corresponding rights in `apps/desktop-apps.ts`. Keep the desktop's original panel controls accessible.
4. Extend `coding.worker.ts` and `coding.ts` with one bounded query. Check a successful edit against the original and reject a query after an unbuilt edit. Preserve user approval and the existing single tool.
5. Run `pnpm typecheck`, `pnpm workstation` and `pnpm check:workstation` from `workbench`. Open the standalone HTML in Chrome. Record Counter, click Increment, stop and verify the updater and the next render. Inspect a branch, a module, a request and a debugger frame. Exercise builder comparison and the agent path. Keep scripts and screenshots in this ticket.

### Later

- Native JS optimization and machine-code stages require another execution target. The current host runs ign.
- A permanent trace archive needs a retention and source disclosure policy. This ticket keeps records in memory.
- Editing code while stepping requires reconciling closures and suspended frames. Rebuild and relaunch remains the workflow.
