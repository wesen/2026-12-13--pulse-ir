---
Title: Programming PatchOS services from applications and agents
Ticket: PATCHOS-032
Status: active
Topics:
    - patchos
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/13/PATCHOS-032--programmable-services-and-reflective-agent-sdk/scripts/01-policy.mjs
      Note: Weighted selector probe
    - Path: repo://workbench/workstation/coding.ts
      Note: Eval host operations
    - Path: repo://workbench/workstation/instrument.ts
      Note: Bounded scores and owner-scoped playback
    - Path: repo://workbench/workstation/runtime.ts
      Note: Service exposure, grants and cleanup
    - Path: repo://workbench/workstation/trace.ts
      Note: Function inspection
ExternalSources: []
Summary: An intern guide to service contracts, real compiler routes, execution, review, inspection and cleanup.
LastUpdated: 2026-12-13T20:11:38.661330969-05:00
WhatFor: ""
WhenToUse: ""
---

# Programming PatchOS services from applications and agents

## 1. Run the example first

Open **Service Lab** in PatchOS. Select scheduler, choose the weighted priority example, compile it and simulate. The job called render has a priority of eight and costs five units. Mixing has a priority of six and costs one unit. With weight zero the scheduler picks render. Set weight to one and simulate the same build again. Mixing wins because its net priority is five and rendering's is three. Inspect the change in the ordered task list. Press Install and read the desktop's review. The approved installation emits these tasks at the selected interval. Unload it to cancel outstanding dispatches.

Open Coding Agent. Ask it to discover the installed service interfaces and try a different ordering in simulation. Review the code in its single `eval` call. The same operation in either window uses the same service handler. Each window owns its own builds and jobs. To follow the implementation, start with [the examples](../reference/02-service-sdk-examples.md), then read sections 3, 6 and 8 with the source tree open.

### Supported inputs and observable effects

- A client is a connected PatchOS process. It can inspect public built-ins and running background service endpoints. Metadata describes an interface. An active method grant authorizes a call. The standard SDK examples use the service name as the import alias.
- Each programmable endpoint in this release has one named slot. A slot specifies the input and result of the code that the endpoint accepts. A compiler route maps one frontend to that slot's versioned IR. An ordinary RPC method needs no compiler.
- The scheduler accepts a synchronous CTK JavaScript declaration `function select(queue, params)` or a data expression `{by:"priority"|"cost",direction:"asc"|"desc"}`. A nonempty finite list contains unique string IDs and finite numeric priorities and costs. Each selection returns one remaining ID. Parameters are finite slider values. A positive millisecond interval spaces dispatches within the desktop's finite sequence budget. Consumers decide what to do on each event using their own grants.
- The synth accepts a finite nonempty list of MIDI integers or a complete `score/1` object produced by the PatchSDK builder. The list means one note per half beat. Score simulation includes the supplied parameters and BPM. Tone belongs to the playback filter. The existing score and audio bounds apply.
- Scheduler installation dispatches the reviewed order to owner-scoped listeners. It does not implement a persistent system cron daemon. Synth installation starts an actual voice. Both end on explicit unload, loss of the installing grant or process close. The examples use the existing trusted CTK desktop application model. The policy runs separately, with a private input and no OS handles.

### Why these two targets

A scheduler needs executable logic and a changing input collection. A score needs structured operations and a real output device. Supporting both forces us to distinguish source, IR, simulation and activation. Just adding a JavaScript string argument to the audio service would couple the frontend to that one consumer. A universal compiler graph would have no demonstrated routing problem here. A small route table indexed by the slot and language is sufficient. A direct `score/1` route makes existing programs useful without another frontend.

## 2. Read the current system

Paths in this guide are under `workbench/workstation/` unless prefixed otherwise. The system runs entirely in the built page. Slop supplies hosting, authentication, persistent projects and the model conversation. The browser desktop owns the local process table, compiler workers and audio context. Changing a service in this guide requires rebuilding the page, not deploying a separate server.

| File | Read this code | What to follow |
| --- | --- | --- |
| `../os/kernel.ts` | `Kernel.grant, valid, send, revoke, destroy` | A request belongs to a live owner and grant. The queue checks authority before dispatch. Parent requests propagate cancellation and budgets. |
| `runtime.ts` | `service, expose, verify, connect, delegate` | Registration installs handlers. Exposure selects importable methods. Connecting resolves requested aliases to concrete grants. Delegation restricts the destination as well as the alias. |
| `runtime.ts` | `stream, listen, dispose` | A stream handle is checked again by owner and method. Cleanup is attached to the process and to revocation. |
| `sdk.ts` | `contract, app, program, score` | Builder functions construct data. Score callbacks append operations to a block and return plain wire data. |
| `background.ts` | `startService` | A running package can own an endpoint such as `service:pictures`. It disappears when its owner closes. |
| `ReactSession.tsx` | `call, watch, os` | CTK module code receives the process-bound API. Calls contribute to the current handler trace. |
| `agent.ts`, `coding.ts`, `coding.worker.ts` | human decision, `operation`, `ask` | The model has one tool. The tool code runs in a disposable worker. Host operations must check real destinations even if the sender bypasses the helper. |
| `jsx.ts`, `../bytecode.ts`, `trace.ts` | `compileComponent, encode, decode, translateBuild, inspectFunction` | Source becomes serialized bytecode. Translation constructs the ign module. Explorer instruments a clone. |
| `instrument.ts` | `renderScore, play, controls` | Expand the bounded score, compile the DSP filter, start the AudioWorklet and stop the previous owner voice. |
| `main.tsx`, `apps/desktop-apps.ts` | Desktop permission review and app builders | The host owns the dialog. The application is editable JSX compiled like the other desktop tools. |

In the original system, `service` and `expose` already separated internal implementation and public rights. Enumerating the global handler map alone would advertise private methods. For example, the UI server allows applications to inspect windows while the desktop retains privileged window operations. Read the public set at query time. Join it against current grants by owner identity and destination. Background services already maintain a live map, so do not keep a separate snapshot of their lifetimes.

## 3. Follow a request

```text
 CTK JSX application                    Coding Agent
 ReactSession.call                      eval in disposable worker
         |                                      |
         |    shared serviceClient              | ask("service", ...)
         |                                      v
         |                               coding.operation
         |                               allowlist + delegate
         +------------------+-------------------+
                            v
                    Kernel.send(grant)
                            |
          +-----------------+------------------+
          |                 |                  |
    catalog.describe   scheduler.compile    synth.compile
    public methods       route table          route table
    + owner rights       CTK JS wire          score/1
                            |                  |
                     simulate(queue)     renderScore(...)
                            |                  |
                         host review of saved plan
                            |                  |
                     timer -> stream     play -> Wasm / worklet
```

Consider a caller with `catalog.list` and `catalog.describe` rights. The caller can obtain the name of the synth and learn what `play` means. It still cannot play anything. The browser's React closure resolves the receiver's alias to a grant. The eval worker uses a host-controlled map that permits catalog reads and particular program operations. It has no generic forwarding path for arbitrary methods discovered in the catalog. The built-in endpoints check authority through the broker on each call.

The kernel copies inputs and returns handler results in process. A retained object returned directly to a trusted React package would let ordinary application code alter the host's build state accidentally. Return snapshots for descriptions, build IR, plans and events. Persistent state belongs to the endpoint. A client may hold functions locally as conveniences. Only data crosses the boundary.

## 4. Define a contract once

Extend the small `contract` helper already present in `sdk.ts`. Keep this grammar separate from the compiler implementation so a disposable eval worker can use it without bundling CTK translation or the player. A declaration has method, event and program children. Evaluate document lambdas against the node being authored. Store the resulting object. Normalize a string into a summary when useful. Provide `use(fragment)` for reusable groups of calls. Avoid a generic parser for JavaScript or a proxy for arbitrary service calls. Explicit child selectors can print valid names on a typo.

```text
service := contract(name) .doc(info) .method(name, configure)*
           .event(name, payload)* .program(name, configure)* .build()
method  := .takes(schema) .returns(schema) .doc(info)
program := .accepts(dialect) .entry(name, arguments, result)
           .imports(names) .limits(bounds) .doc(info)
draft   := slot.source(language, source) .param(name, configure)*
           .use(fragment)* .doc(info) .compile()
slider  := .slider(minimum, maximum, step, initial) .doc(info)
info    := object | node => object
```

An authoring fragment is a normal function. A declaration callback runs once when the builder is called. A runtime selector executes once per remaining task until the simulation consumes the queue. A stream callback executes at dispatch time in the consuming application. This distinction determines which code can capture an application reference. A policy source string only has the queue and parameter object supplied at execution.

### Metadata and completion

A catalog summary lists name, available methods, granted methods and slots. Detail includes the contract, frontend examples and limits. Each frontend entry contains a language name, source example and documentation. The compilation function stays on the host. Build completion candidates from the same names and summaries that are shown to a person. When methods have no extended declaration, publish their real names and avoid guessing their types. A service description is data, including all model-visible comments. Render it as text.

```text
describe(owner, name):
    public = exposed names or live background methods
    grants = live grants where grant.owner is owner and grant.to equals name
    methods = public joined with optional authored documentation
    allowed = public intersect union(grant.methods)
    return a copy of methods, allowed and declared slots with registered routes
```

## 5. Compiler configuration and execution

| Target | Frontend | Lowering | Verification and inspection |
| --- | --- | --- | --- |
| `scheduler.policy` | `javascript` | Append a publication of `select` and run the existing CTK browser compiler. | Decode and translate the resulting wire. Inspect the selected function with CTK Explorer. |
| `scheduler.policy` | `order` | Select a known field and comparator, then emit a deterministic JavaScript reduction. | Same path as JavaScript. Ties preserve incoming order. |
| `synth.score` | `notes` | Expand pitches with `score.program(...).generate(...)`. | Check pitch and score bounds, then use the existing renderer and score listing. |
| `synth.score` | `score/1` | Receive a complete structured score with parameter defaults. | Use the existing score checks and render with the actual supplied values before playback. |

Do not identify a language by a filename. Register the named route next to its example and implementation. A service supporting a given target IR does not imply support for every language that might produce it. In particular the Elixir package's AST path alone would not let a browser user paste a complete source file. A future frontend needs a functioning parser, explicit entry ABI and the same verification path.

### The compiler probe

Run `node --input-type=module < ../ttmp/2026/12/13/PATCHOS-032--programmable-services-and-reflective-agent-sdk/scripts/01-policy.mjs` from `workbench/`. The probe used the linked compiler to compile and clone one weighted policy. The serialized wire was 2,470 characters. The selected function had two basic blocks. Passing weights zero and one returned render and mix respectively. The reported fuel stayed at 20,000. Do not claim a measured instruction count from this value. The worker deadline bounds execution even when a host callback or native operation does not decrement that counter. Record elapsed simulation time, selections and actual dispatches separately.

### Execution pseudocode

```text
compile(draft, context):
    route = this endpoint's routes[draft.language]
    validate source and slider metadata against service limits
    ir = route.compile(draft.source)
    save private build identified by context.request
    return copy of build metadata, original source and IR

simulate(buildId, input, context):
    select caller's build and merge declared parameter defaults
    if policy:
        give a fresh isolated worker the private wire and queue
        translate the wire and obtain the synchronous select function
        while tasks remain:
            id = select(snapshot(remaining), params)
            remove the matching task and append its ID to the plan
        verify the returned permutation against the original IDs on host
    if score:
        render with score parameters, tempo and tone
    retain the input and plan under the new simulation request ID
    return plan and timing

activate(simulationId, previousInstanceId?, context):
    review the exact saved simulation on the desktop
    recheck ownership, liveness, saved simulation and current instance
    activate the target using private inputs
    publish the installation request ID and retain cleanup
```

The scheduler evaluates a complete order in simulation. Recomputing the program after approval could yield a different order for a stateful selector. Use the reviewed sequence directly and dispatch its IDs on the service clock. This is enough to drive animations, issue a series of application commands or update a progress display. The event contains the ID and position. The caller maps that ID to a callback. A task ID is never evaluated as code. The score uses the same validated private input when the existing synth constructs its player.

## 6. State, identity and review

Use one latest build, one current simulation and one active instance per owner per endpoint. The kernel already issues request IDs. Use these as identity within their owner scope. There is no new token service. A client that recompiles can inspect or replace the active program without interrupting it. Simulating a new parameter value supersedes the pending review. Preserve the active instance until a replacement is approved.

```text
             compile                  simulate
 source ----------------> build B ----------------> plan P
                             |                         |
                             +------ re-simulate ------+
                                                       |
                                 review + install(P)    |
                  active I <---------------------------+
                      |
                      +--- profile / events
                      +--- replace(I, P2) -> active J
                      +--- unload / disconnect / revoke -> stopped
```

This model needs no persistent version store. The latest draft is enough for Service Lab. The active instance has a separate lifetime because the agent worker is discarded after each eval. Reacquire the running instance from the same process in the next call. Compare the current instance ID on replacement and unload so a stale closure cannot stop a newer installation. Grant revocation is an independent event from a normal close. Install a cleanup callback for each path and make release idempotent. Avoid allocating an additional audio player abstraction when the synth already keeps one voice per owner.

### Resource limits and trust boundaries

- The kernel already defines `policy.steps` for a bounded sequence, `policy.seconds` for its duration, `policy.work` for score evaluation, `policy.timeout` for worker requests and `policy.wire` for program input. Use these existing budgets. The policy does repeated selection so the maximum number of comparisons for a reduction is `n(n-1)/2`. At the sequence bound of 64 tasks that is 2,016 comparisons. This calculation does not bound arbitrary JavaScript. Terminate the worker when its request ends.
- A worker receives plain cloned values, no grants and no host RPC callback. Validate its result on the host. A valid scheduler result is a permutation with no extra or missing IDs. Validate score limits before activation. Treat the introductory examples as descriptions of the input domain, never as authorization.
- Dialog content comes from the saved plan, caller and target. Render user data as text. The desktop controls the decision. An agent's approval to evaluate code and the decision to activate a particular program cover different operations. The human review can hold the broker deadline by using the existing context callback. Observe cancellation while review is open.
- Applications already run trusted CTK UI code on the desktop thread. This design makes no general sandbox claim for those packages. Keep the single coding agent tool and its existing staged file restrictions. Whitelist program operations on the host before calling `delegate`. Never forward an unrestricted pair of endpoint and method supplied by a worker.

## 7. Implementation map and API reference

| Planned file | Main responsibility |
| --- | --- |
| `contracts.ts`, `sdk.ts` | Composable declarations and shared documentation. Expose the contract builder from PatchSDK. |
| `service-client.ts` | Build the fluent client around one injected async call function. Reuse it in CTK applications and eval. |
| `runtime.ts` | Project public methods and live grants into catalog results. Reuse the existing registration and stream machinery. |
| `programs.ts`, `instrument.ts` | Define per-endpoint routes, receipts, dispatch, approval and active cleanup. Connect playback to the existing synth. |
| `policy.worker.ts`, `build.mjs` | Bundle policy execution in the standalone document using the existing worker transport. |
| `main.tsx` | Present the saved program for review through the desktop permission flow. Enable audio on the approving gesture. |
| `ReactSession.tsx`, `coding.worker.ts`, `coding.ts` | Attach the SDK to both os objects. Validate the eval worker's service operations and document them for the model. |
| `apps/desktop-apps.ts`, `apps/ServiceLab.jsx` | Declare the grants and compile the lab as a normal editable app. |
| `Explorer.tsx`, `apps/Data.tsx` | Reuse function exploration and the generic code presentation for structured IR. Keep service receipts separate from App Studio's build history. |

| JavaScript | Result and use |
| --- | --- |
| `await os.services.list()` | Small inventory for choosing a target. |
| `await os.service(name)` | Bound descriptor with `describe()`, `programs()`, `examples()` and `complete(prefix)`. |
| `s.program(name)` | Slot with `signature()`, `languages()`, `imports()`, `source(language, value)` and async `active()`. |
| `draft.param(key, fn).doc(info).use(fragment)` | A configurable definition with slider metadata and local authoring callbacks. |
| `await draft.compile()` | Build result with `ok`, `diagnostics()` and, on success, identity and `ir()`. |
| `await b.trace(fn)`, `await b.graph()` | CTK function snapshots and basic blocks for the scheduler. A score is a structured instruction block, shown directly. |
| `await b.simulate(input)` | Snapshot with `plan` and a review action. No schedule dispatch or audio start. |
| `await preview.review().install()` | Request host approval and return a live instance on approval. The helper cannot grant approval. |
| `await live.replace(preview)` | Ask the same host to activate a different simulation in place of this instance. |
| `await live.profile()`, `await live.events()` | Actual lifecycle counters and an ordered record of emitted events. Wall-clock times include worker and transport overhead. |
| `await live.unload()` | Release the matching active instance. |
| `os.watch("scheduler","scheduled", callback)` | Deliver dispatches to a live application. Retain the unsubscribe function for component cleanup. |

## 8. Build the application incrementally

1. Make the grammar produce plain, cloneable data. Build a small descriptor for the scheduler and inspect the generated method names. Confirm that a dynamically computed title is present after serialization.
2. Join descriptions with public endpoints. Start Picture Summary and read the catalog again. Close the service and verify its entry disappears. Check `ui` against the exposure list in `desktop.ts`.
3. Use the probe's CTK path inside the worker. Compile both frontend examples. Inspect `select` and its basic blocks. Separate a malformed source diagnostic from a runtime selection error so the user knows what to edit.
4. Send the score examples to the existing renderer. Compare MIDI 69 with 440 Hz. Derive the period from ticks, ticks per beat and BPM. Have Service Lab display the computed values.
5. Add approval, replacement and explicit unload. For the scheduler, keep an event history readable after the final dispatch. Stop queued work when the owner exits. Test the declined path before enabling the agent.
6. Connect the shared client to the CTK app and the disposable eval worker. Reuse the manual in `coding.ts`. Have the tool return a small slice of the graph. A full trace can exceed Slop's existing result limit.
7. Run the workstation checks in one pass. Capture a browser session that shows a changed order with identical code and an audible score activated by user review. Check the live mount after deployment.

```sh
cd workbench
pnpm workstation
pnpm typecheck
pnpm check:workstation
```

The first command produces the standalone file `workstation/dist/patchos.html` and live code directory `dist/workstation-live`. Open the standalone page in Chrome. When publishing to the existing Slop f instance, update the code store `patchos-live` and verify the mounted `patchos` application. The instance holds user data independently of these files.

### Debugging by observation

If discovery works but compilation does not, compare the method grant, alias and destination in the manifest and inspector. When an eval call fails while Service Lab succeeds, look at the restricted host operation handler before broadening permissions. When the scheduler accepts an unexpected ID, inspect the queue that remained at that selection. If a synth preview has valid events but produces silence, inspect the browser's audio context state, the compiler request and the worklet's reported blocks separately.

A completed end-to-end demonstration shows the same example in the catalog and source editor, a different preview for a different parameter, explicit user approval, observable runtime evidence and a clean stop. A screenshot alone cannot establish that a timer stopped or a voice was released. Probe those transitions through the service as well.

## Later

- Elixir source needs a browser parser and tested ABI mapping before being listed as an input language.
- A video shader slot needs a concrete GPU target, resource bindings and a frame lifetime.
- A UI replacement slot needs window identity, mount ownership and rollback semantics beyond the existing UI inspection methods.
- Persistent schedules would need a durable actor and explicit background authority after the browser closes.
- Cross-service routing through arbitrary compiler passes can wait until two actual paths require intermediate IR negotiation.
