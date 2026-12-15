---
Title: Compiling interactive CTK JavaScript to browser WebAssembly
Ticket: PATCHOS-033
Status: active
Topics:
    - patchos
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://compiler-toolkit/apps/js/src/ir.ts
      Note: Operation semantics
    - Path: repo://compiler-toolkit/apps/js/src/lower.ts
      Note: CTK typed integer lowering
    - Path: repo://ttmp/2026/12/13/PATCHOS-033--browser-wasm-compilation-for-ctk-javascript/scripts/01-census.mjs
      Note: Baseline census
    - Path: repo://ttmp/2026/12/13/PATCHOS-033--browser-wasm-compilation-for-ctk-javascript/scripts/03-host.mjs
      Note: Externref probe
    - Path: repo://workbench/workstation/ReactSession.tsx
      Note: Per-session host and module hooks
ExternalSources: []
Summary: A practical guide to browser object identity, CTK lowering, persistent sessions, measurement and compiler inspection.
LastUpdated: 2026-12-13T20:37:34.399030174-05:00
WhatFor: ""
WhenToUse: ""
---

# Compiling interactive CTK JavaScript to browser WebAssembly

## 1. The experiment

Open Counter and press Increment. The number changes because React invokes a callback that passes an updater to the setter returned by `useState`. The updater performs arithmetic. The callback must also retrieve the right setter, preserve its identity, construct the updater and arrange for React to receive the result. Each of these operations is observable.

This project gives each CTK application function a WebAssembly body. The browser retains ownership of React, DOM objects, promises and process capabilities. The distinction is essential when evaluating the result. Compiling a JavaScript function to Wasm does not make its library calls disappear. A Wasm function can call an import. Which operations become imports and how frequently they execute have a direct bearing on performance.

Use the following three questions as an implementation test.

1. Can we point to the Wasm export that implements a particular callback and show its actual control flow?
2. Can a value such as the setter make the round trip through that function unchanged, even after the original render call has returned?
3. Can we demonstrate that the export ran, distinguish its work from imported JavaScript operations and account for every uncompiled body?

### Scope and milestones

The inputs are packages accepted by the current CTK JavaScript frontend, decoded and translated to verified ign functions with the existing host semantics. They include the built-in CTK applications, ordinary scripts, linked JSX modules and the scheduler's synchronous selector. Keep the existing process restrictions and the current deadlines and execution budgets. Treat compiled code crossing a browser process boundary as executable input. Generate it from the verified program inside the trusted compiler path.

| Milestone | Deliverable | Evidence |
| --- | --- | --- |
| PATCHOS-033 | Browser-bundleable function compiler, host reference ABI, integer specialization and standalone execution harness | Execute all five Counter functions and compile all shipped CTK packages. Preserve counts, artifacts, failures and reproducible scripts. |
| Desktop execution | Dedicated ticket for compiler workers, in-memory program ownership, persistent React sessions, events, suspension, scheduling and cleanup | Exercise real Counter, Inventory, Service Lab, Coding Agent and the other packages. Show which engine runs callbacks and resumes. |
| Inspection and measurement | Dedicated ticket for Compiler Explorer, pass snapshots, Wasm listings, execution counters and comparisons | Navigate live and stored programs, inspect a changed function and reproduce measured cost and behavior. |

Do not count the browser's implementation of React, the desktop host, the outer authoring function, the coding agent's isolated native tool body or vendor dependencies as guest application functions. These are separate execution contexts. The architecture keeps their existing JavaScript implementations. The DSP and brush compilers already produce Wasm and retain their own calling conventions. This is a hosted JavaScript compiler for the code that CTK compiles. A standalone Wasm operating system would be a different runtime.

### What to read before writing a lowering

Begin in `workbench/workstation/apps/examples.ts`. The outer JavaScript program constructs an app bundle. Its nested string is the caller's JSX program. The builder stores a `ctk-js/1` entry with a source field. The built-in desktop packages instead provide an entry filename and a set of files. Follow `componentSource` and `compileWindows` in `workbench/workstation/runtime.ts` to see how the sources reach a worker.

```text
     app builder                         component module graph
          |                                         |
          +------ JSX source and module files ------+
                               |
                       compileComponent
                     Sucrase, CTK frontend
                               |
                 serialized bytecode + positions
                               |
                   decode, translate, verify
                               |
                  ign SSA with block arguments
                          /           \
             host values /             \ proven int32 bodies
                        v               v
                 host ABI lowering     CTK TJS + checks
                        |               |
                        +---- CTK Mid --+
                                |
                       optimize, structure,
                       stackify and encode
                                |
                  browser module and imports
                                |
                  per-session Wasm instance
```

An **IR** is a compiler's representation of a program. **SSA** means that every value has a single definition. A block argument receives a value selected by its incoming control-flow edge. An **ABI** defines which values cross a call boundary, in which order and with what representation. In this project the ABI also determines how a browser object can be passed back to the correct window.

## 2. Measure the starting point

The baseline is PatchOS `511446e` with CTK `1a6f87b`. The scripts in this ticket retain the exact input selection. The Node tier uses an installed CTK workspace for its native imports. The four relevant source trees were compared with the pin. The browser probes use the linked sources directly.

| Observation | Input | Result and interpretation |
| --- | --- | --- |
| `01-census.mjs` | All 20 bundled CTK programs | 690 ign functions. The union of the two existing function speculation policies accepted 9. This measures static eligibility. It does not measure hot code. |
| `02-counter.mjs` | Real Counter JSX with a small React fixture | The int32 updater ran once. The remaining four functions include the outer entry, component and callbacks. Each had a reason for refusal in the original function tier. |
| `03-host.mjs` | A Mid function that passes an object through an import | The emitted 83-byte module returned the same object and callable property. Undefined, null, negative zero, NaN, symbol, BigInt and a distinct function also round-tripped. |
| `04-integers.mjs` | The function `add(x) { return x+1 }` | CTK's existing integer lowering, Mid optimizer and Wasm encoder produced a 192-byte module. The call with 41 returned 42. |

The int32 policy and the number-oriented generic policy in `compiler-toolkit/apps/js/src/speculate.ts` implement a specific contract. A speculative call may decline or trap and start again. That is sound only for functions whose effects do not need to be undone. If a click handler calls `setCount` and later throws, replay would apply the update twice. The general host ABI must never retry such a body.

The whole-program compiler in `apps/js/src/whole/` is a second existing path. It can compile much richer object programs and carries its own runtime image and allocation scheme. A standalone build creates a WASI command. It cannot directly use a browser's existing React setter as a tagged pointer into its private heap. Treating the two heaps as identical would corrupt the program. Introducing a general foreign-object protocol into that runtime is possible, but would require changes to every object access, identity test, call, exception path and garbage collection root. The existing ign host semantics already cover these operations with actual browser values.

**Decision.** Preserve the complete frontend and use CTK Mid and the Wasm backend for every function's control flow. Bind the existing ign operation implementations as typed imports for dynamic JavaScript behavior. Reuse CTK's TJS integer compiler for eligible pure arithmetic. This permits meaningful direct arithmetic today and leaves more specializations open to measurement. Do not construct a Wasm wrapper that calls `Module.run` to interpret the body. A full numeric implementation is also insufficient for the observed application population.

## 3. A precise boundary for JavaScript values

Wasm `externref` carries a host reference across a module boundary. Passing an object as an externref does not serialize it. The JavaScript host retains ownership and identity, including for functions, arrays, promises and symbols. A table of integer handles would also work, but would require allocation, explicit release, reentrant pinning and rules for promises that outlive a render. Use the reference representation that the tested backend already supports.

### Function input

A typical ign function has parameters for its closure and receiver followed by the declared parameters. Some functions additionally read the original argument array. A resumable function has a private frame. The translator decides the exact layout. The compiler maps the actual list of function parameters in order, without inferring the count from a source function's `length`.

```text
React invokes onClick(event)
  browser closure created by HostRuntime.newClosure
    actual[0] = closure        contextOf(closure) owns captured setCount
    actual[1] = receiver
    actual[2...] = declared arguments and any hidden state
        |
        v
   Wasm export for onClick#2
     read context, load captured setter
     make the closure for f0
     call the setter with f0
        |
        v
   React invokes f0(previous)
     Wasm numeric specialization if the guard holds
     otherwise normal host-linked Wasm body
        |
        v
   React requests another render of Counter
```

The original setter remains a browser function. The updater remains a host closure whose implementation enters Wasm. Trying to convert a React element into a record of strings loses symbols, functions and reference equality. An externref preserves the element so React receives its normal input.

### Functions, values and effects

| ign construct | Wasm implementation | Reason |
| --- | --- | --- |
| Function parameters and block parameters | Externref arguments, SSA values and locals | Preserve arbitrary host identities. |
| Dynamic arithmetic, property access, globals, context manipulation and calls | Signature-specific host imports with immutable operation attributes | Reuse CTK semantics for coercion, accessors, feedback and exceptions. |
| Jump, conditional branch, return | Mid edges and returns compiled by the Wasm backend | Preserve loop structure and block argument transfer without a host program counter. |
| Conditional exception transfer | Branch on the runtime's pending exception flag | Honor the existing protected-operation behavior. |
| Throw | Host operation that throws the original value | An object caught outside the function must keep its identity. |
| Numeric specialization | Checked TJS lowered by CTK to typed Mid and Wasm arithmetic | Limit speculative retry to a pure, bounded domain. |
| Suspension | Return a value after saving the current frame using ign's frame operations | The asynchronous driver supplies the same frame on the next entry. |

Each host operation has a known signature at compile time. The implementation can specialize by operation kind and arity and pass a static site number. The site identifies constant attributes such as a property name. The host receives exactly the operands chosen by Wasm. It never walks a block or resolves an SSA argument from an interpreter environment. The Wasm bodies select calls, store values, choose branches and pass edge arguments.

## 4. Lower a control-flow graph

Consider `function choose(a, b) { return a ? a : b }`. The bytecode references registers. The translator replaces register reads with SSA definitions. A join point may have one block parameter. The true arm supplies `a` and the false arm supplies `b`. Branch arguments are assigned simultaneously. Emitting sequential writes into the source registers would break swaps on loop back edges.

```text
                    entry(a,b)
                        |
                   truthy(a)
                   /       \
           true arm        false arm
              |               |
              +-- join(a)     +-- join(b)
                       \      /
                        join(v)
                        return v
```

Use `tk.std.depthFirst(fn).rpo` to visit reachable blocks in reverse postorder. Create destination blocks and parameter values first, including loop headers. Construct branch operands from the values associated with the source edge. `typedParams` and `block.to(...values)` already express these transfers. The backend performs the out-of-SSA copies and Wasm control restructuring.

```text
compile(module):
    enumerate the callable imports and required signatures
    declare all function exports before emitting any bodies
    for each source function:
        map its formal parameters to Mid parameters
        create every destination block and its typed parameters
        for each source block in reverse postorder:
            bind the corresponding Mid block
            charge the bounded execution budget
            for each non-parameter operation:
                if it ends the block:
                    emit the corresponding typed exit or control edge
                otherwise:
                    bind source operands to already defined values
                    issue the host operation for this site
                    associate its result with the source definition
    verify the Mid program
    capture the useful stages and optimize the Mid program
    emit and validate the Wasm bytes
    return the bytes and the information needed to bind imports
```

Review the reference implementation in `packages/toolkit/src/function.ts`, particularly `Module.run`. It initializes a local fuel value on each invocation and charges operations, including terminators. A generated loop must still make progress toward exhaustion. A wall-clock deadline on a worker cannot interrupt a synchronous loop running on the desktop thread. Keep the existing workstation budget and recursive call behavior. Use the CTK internal-error mechanism so a guest catch cannot consume the limit signal.

The generic route must always remain executable without a numeric specialization. Pure integer specialization is an optimization on that route. Restrict it to functions proven eligible by CTK with bounded control flow. Do not let a native loop ignore the desktop fuel budget. Preserve negative zero, nonnumeric operands and overflow semantics. The existing CTK integer entry can trap on an overflow. Only that pure specialization may transfer to its generic Wasm body. A JavaScript exception from a property getter or a service call must propagate exactly once.

## 5. Install executable code without sharing a session

The compiler and runtime have different lifetimes. Two Counter windows can run the same compiled bytes. Each one must have a distinct `HostRuntime`, closure environment, module binding table, execution budget and event history. A `WebAssembly.Module` holds executable code. A `WebAssembly.Instance` binds imports to one runtime. Cache the former with the verified program identity and create the latter when the application starts.

```text
             immutable build artifact
          /                           \
     instance A                      instance B
   imports for A                   imports for B
   closures for A                  closures for B
   session A                       session B
   owner A's grants                owner B's grants
```

The current runtime calls `module.run` for both a normal invocation and a resumed activation. Use the existing per-session execution boundary, which `profiling.ts` also uses, to select a compiled export. Avoid changing the prototype or a module shared with another session. Preserve the runtime's receiver normalization, rest arguments, construction, binding initialization and error propagation. The module session must be linked before running a module body.

The worker should produce a browser artifact derived from the same decoded bytecode used for display. Do not add binary data to the public JSON package unless there is a concrete distribution need. JSON would expand a binary, complicate the existing package budget and allow the author to present one program while supplying unrelated executable bytes. Key a transient compiled artifact by an immutable verified program. Recreate it when loading an installed package without a cached artifact. Treat a cache miss as compilation work.

### Closing, suspending and resuming

The host's async driver already handles promise scheduling. The ign body contains frame operations for storing and restoring live values. A compiler need not recursively convert this driver into Wasm. Compile every synchronous slice of the application body, including the dispatcher that reads the resume site. Preserve the activation parent, promise result, pending exception and event sequence observed by the debugger.

```text
entry
  run Wasm with frame F
  save live slots into F
  return awaited promise P with F.waiting true
       |
  host awaits P without retaining a Wasm call stack
       |
  set F.mode and F.value
  invoke the Wasm function with the same F
  branch to the resume site and restore slots
  perform the next call or return the result
```

The browser can reenter an export synchronously. A setter, getter or imported function may call another guest closure before returning. Execution-local counters therefore belong to a call frame. Restore the previous frame in a finally block. When a window closes, stop external subscriptions, release program bindings and retain the existing checks on late service replies. Closing one instance must leave other owners' resources live.

## 6. API and file reference

The project-facing functions below describe the compiler contract. The ticket's implementation diary records the final names and the results of the executable probes.

| Boundary | Input | Output and ownership |
| --- | --- | --- |
| Compile | A translated CTK ign module with verified bytecode origins | Portable Wasm bytes, function identities, optional numeric bodies and compile statistics. No React object crosses into the compiler worker. |
| Link | A compiled artifact and the corresponding per-session runtime | Bound host imports, fresh instances and function dispatch. Retain counters for this owner. |
| Invoke | Function identifier and CTK's existing ordered call arguments | A host value, an exception or a suspended frame result. A React callback can invoke further exports. |
| Inspect | Program identity, function identity and stage | Source positions, ign and typed lowering, optimized Mid, emitted instructions, static sizes and dynamic execution counts. |
| Release | The session binding | Drop host references and prevent calls through the released session. |

### Compiler source map

Paths in the following table are relative to `compiler-toolkit/`.

| Source | Responsibility |
| --- | --- |
| `apps/js/src/browser.ts` and `front/generate.ts` | Browser-safe frontend, module compilation and bytecode production. |
| `apps/js/src/translate.ts` and `ir.ts` | Source instructions to ign SSA. Read `ctx_get`, `closure`, `call`, `frame_save` and `catch_branch` together. |
| `apps/js/src/runtime.ts`, `module-session.ts` | Host object operations, receiver and context, module bindings and continuation driver. |
| `apps/js/src/speculate.ts`, `checks.ts`, `lower.ts` | Checked arithmetic, rejected functions and typed integer code. `lowerIntegers` supplies the browser-compatible numeric route. |
| `apps/js/src/tier.ts`, `whole/link.ts`, `whole/session.ts` | Compare the existing numeric function tier with the independent heap of a whole-program artifact. |
| `packages/toolkit/src/function.ts` and `frag.ts` | Reference execution and the exact rules for edge arguments and terminators. |
| `packages/mid/src/program.ts`, `ir.ts`, `verify.ts` | `mid.program()`, `importFunction`, `declare`, `define`, `exportFunction`, `typedParams`, `verifyMid` and `finish`. |
| `packages/mid/src/opt/pipeline.ts` | Target-independent passes and their toolkit instrumentation. |
| `packages/backend/src/wasm/pipeline.ts`, `encode.ts` | Structural lowering, local assignment, code emission and binary encoding. |
| `apps/workbench/src/js/pipeline.ts` | Reference for tracing selected functions on private compiler artifacts. |

### PatchOS source map

Paths are relative to `workbench/`.

- `bytecode.ts` preserves constants, functions, positions, module source files and linkage. Verify the decoded instructions before converting them to executable code.
- `workstation/jsx.ts` and `jsx.worker.ts` implement the current JSX transform and source compiler. Use their output without introducing a second JavaScript parser.
- `workstation/trace.ts` translates a build and records instrumentation on a copy. `profiling.ts` tracks setters, service calls and execution counts. Extend these with actual compiled execution evidence.
- `workstation/ReactSession.tsx` creates a runtime for both script and module packages. Its closures bind `os.call` and `os.watch` to the current process. A compiler import must never grant an additional service capability.
- `workstation/programs.ts` and `policy.worker.ts` implement the scheduler selector. Its fresh opaque worker and deadline remain necessary with Wasm.
- `workstation/Explorer.tsx`, `trace-service.ts` and `apps/Data.tsx` handle function selection, source links and display. Use the execution artifact's own stage names.
- `workstation/build.mjs`, `document.mjs` and `workstation/check.ts` build the self-contained page and exercise package boundaries. Confirm that browser bundles resolve without Node built-ins.

## 7. Inspect what executed

A useful trace answers three distinct questions. What did the compiler generate? Which generated version ran? What did the host do during that call? A function can have two bodies but execute only one in a particular test. Display the accepted typed version and its actual invocation count. For an unsupported specialization display the CTK refusal and the general compiled function. Record a change of execution tier explicitly.

The original Explorer's Insert counters pass transforms a private ign clone. It does not describe the lowering that emitted a Wasm module. Keep that distinction visible. Preserve original locations while emitting Mid calls. Use the CTK instrumentation hook around the actual optimization pipeline, and prefer collecting the detailed snapshots for the selected function rather than retaining copies of every Mid stage of every open window. A regenerated detailed trace must use the same verified input and compiler settings as the executed build. Check it against the emitted artifact before presenting it as that build.

### A measurement protocol

Record raw observations with the script and the exact revision. Separate the following quantities.

- Static counts include translated functions, emitted exports, specialized bodies, operations and Wasm binary bytes. Module bytes include metadata. JavaScript source length and JSON package size are separate measurements.
- Startup includes frontend compilation, lowering, optimization, browser module compilation, import binding and first render. Distinguish cache reuse from a fresh execution.
- Steady execution includes calls to each version, imported operation counts and elapsed execution. A call through an import may spend most of its time in React. Do not label that entire interval Wasm CPU time.
- Compare equivalent outcomes and preserve the inputs. For a repeated arithmetic workload consume a checksum. For UI workloads record the exact visible values and service results. Keep raw runs and state how the reported value was selected.

A browser page and a Node fixture answer different questions. Node can verify the compiler's linked graph and identities. Chrome verifies React reconciliation, hook identity, mounting, worker isolation and interactions with the actual browser host. Neither proves a speedup in the other. If the host imports make the new path slower, retain the result. It identifies where a subsequent optimization should concentrate.

## 8. Implementation and review sequence

1. Reproduce the four baseline scripts in `scripts/README.md`. Inspect the numerical refusal for `onClick#2`. Verify that the host reference survives a Mid call.
2. Lower a small function with an actual branch and separately a loop with block parameters. Inspect the emitted Wasm. Confirm that the module chooses its own successor edges. Reject an unrecognized control transfer in the compiler.
3. Run Counter against a state fixture and confirm the reset, increment and overflow cases. Check the hooks and setter identity using real React during desktop integration. Compare two independent windows.
4. Compile every bundled CTK script and module. Include closures, exceptions, async resumes, generators, module linkage and typed argument handling in execution evidence. A successful compilation alone does not prove a working application.
5. Integrate the trusted worker, the app host and the scheduler under the next ticket. Exercise a real file operation, asynchronous requests, an approved scheduler simulation and an agent conversation fixture. Keep interpreter execution available as a measurement reference outside the production dispatch path.
6. Complete the Explorer and measurements ticket. Capture screenshots, exact static and dynamic evidence and a reproducible comparison. Retain a detailed vault report with each completed milestone.

### Later

- A fully self-hosted browser object runtime would need an explicit interoperability design for foreign values in CTK's private heap.
- Direct compilation of React itself would require a separate library distribution and bundling contract.
- Native compilation of the outer authoring environment and Slop's own tool runtime is separate from compiling verified guest packages.

The immediate goal is observable. A click invokes a specific Wasm export, that export retrieves the correct setter, and the updater computes the next state. An engineer should be able to prove each part from the execution record and the exact code that produced it.
