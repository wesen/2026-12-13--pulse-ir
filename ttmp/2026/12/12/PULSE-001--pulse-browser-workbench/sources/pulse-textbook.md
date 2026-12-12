---
title: "Pulse: Verified Mobile Computation"
subtitle: "Designing a programmable audio service with compiler-toolkit, abstract interpretation, SSA and WebAssembly"
author: "An implementation-driven textbook"
lang: en-US
---

<!-- md-navigation-start -->
# Pulse: Verified Mobile Computation

**Designing a programmable audio service with compiler-toolkit, abstract interpretation, SSA and WebAssembly**

## Contents

- [Preface: computation as an operating-system interface](#preface-computation-as-an-operating-system-interface)
- [1. Mobile code and the service boundary](#1-mobile-code-and-the-service-boundary)
- [2. Architecture: share machinery, not a universal safety language](#2-architecture-share-machinery-not-a-universal-safety-language)
- [3. The Pulse/1 language specification](#3-the-pulse1-language-specification)
- [4. SSA, block arguments and acyclic control flow](#4-ssa-block-arguments-and-acyclic-control-flow)
- [5. Case study I: a streaming moving average](#5-case-study-i-a-streaming-moving-average)
- [6. Case study II: batching across callbacks](#6-case-study-ii-batching-across-callbacks)
- [7. The verifier: from untrusted bytes to a trusted program](#7-the-verifier-from-untrusted-bytes-to-a-trusted-program)
- [8. Abstract interpretation and compositional resource bounds](#8-abstract-interpretation-and-compositional-resource-bounds)
- [9. Reference execution: defining the meaning of a program](#9-reference-execution-defining-the-meaning-of-a-program)
- [10. A direct compiler to WebAssembly](#10-a-direct-compiler-to-webassembly)
- [11. The custom CTK IR and lowering to mid](#11-the-custom-ctk-ir-and-lowering-to-mid)
- [12. The browser service: Worker, broker and AudioWorklet](#12-the-browser-service-worker-broker-and-audioworklet)
- [13. Testing, reproduction and an experimental lab](#13-testing-reproduction-and-an-experimental-lab)
- [14. Toward a reusable verification framework](#14-toward-a-reusable-verification-framework)
- [Appendix A. Selected exercise solutions](#appendix-a-selected-exercise-solutions)
- [Appendix B. Quick reference and research reading](#appendix-b-quick-reference-and-research-reading)
<!-- md-navigation-end -->

# Preface: computation as an operating-system interface

The central question of this book is what happens when an operating-system service accepts **programs**, not merely requests. Suppose an audio client wishes to apply its own filter, or a filesystem client wishes to maintain an application-specific histogram. Conventional IPC moves arguments and results across a protection boundary. A programmable service can instead receive a small program, validate it, bind it to a deliberately restricted environment, and run it where the data already lives. The service need not anticipate the client's algorithm. It only needs to define the algorithm's permissible computational structures and effects.

Pulse is a concrete experiment in this idea. It is a small service-specific intermediate representation (IR), a verifier, an interpreter, two WebAssembly compilation paths, and a browser-oriented audio runtime. The intended long-term setting is a capability-based microkernel such as seL4. The prototype runs in a much more convenient environment: JavaScript and WebAssembly. It is designed to integrate with the TypeScript project [go-go-golems/compiler-toolkit](https://github.com/go-go-golems/compiler-toolkit), abbreviated **CTK**.

This is not a book about wrapping an unrestricted compiler IR in an opcode allow-list. Pulse is a different language, with independent semantics and invariants. It contains general computation—arithmetic, typed values, forward branches, calls, bounded iteration, and persistent mutable arrays—but omits constructs that would force its verifier to solve unnecessarily difficult problems. The existing CTK `mid` IR is used as a *trusted compilation target*, not as the format accepted from a hostile client. Reusing a powerful compiler after establishing safety is the point of the exercise.

The reader is assumed to know programming, basic discrete mathematics, and the idea of an intermediate representation. Familiarity with SSA, abstract interpretation or WebAssembly helps but is not required. The book develops their relevant portions from first principles, then follows the actual source. Each major chapter closes with a checkpoint or exercise. The final chapter supplies further research directions; Appendix A contains selected exercise solutions.

## Reading the implementation honestly

The source package discussed here is `@go-go-golems/ctk-pulse`, version `0.0.1`, supplied in `pulse-ctk-experiment.zip` and as `pulse-ctk.patch`. The intended upstream CTK snapshot is commit `3d992083636851c43c436425178d47c0ee950d98` on `main`. The upstream source interfaces were inspected, but that repository could not be cloned into the execution environment. The implementation is therefore an experiment with two distinct paths:

| Component | Evidence in this edition |
|---|---|
| Pulse decoder, verifier, abstract analysis | Implemented; standalone tests executed |
| Reference interpreter and direct Wasm emitter | Implemented; real WebAssembly execution tested |
| Moving and batch averages | Tested, including persistent state and multiple callbacks |
| CTK custom IR, structural passes, `tk.lower` and `mid` backend | Adapter implemented against inspected APIs; integration not executed |
| Worker protocol | Tested using real Node worker threads and module cloning |
| Browser AudioWorklet demo | Implemented; local Chromium navigation blocked, so browser test not executed |
| Formal assurance, hard real-time guarantees | Not established |

The standalone suite was rerun while writing this book with Node.js 22.16.0: **20 of 20 tests passed**. The CTK integration requires the workspace packages and upstream's Node >=22.18 environment. Neither a test pass nor a mathematical proof sketch in this book establishes that the implementation is a production-grade security boundary.

Throughout, **Listing** denotes source excerpts from the supplied implementation (occasionally reformatted for readability). **Notation** denotes explanatory pseudocode, not a parser-supported source syntax. **Extension** denotes a design that has not been implemented. The actual wire format is JSON. There is no textual Pulse parser, C frontend, Rust frontend, SIMD implementation, or native-code execution path in this edition.

# 1. Mobile code and the service boundary

## 1.1 From remote operations to remote computation

Consider a 48 kHz mono audio stream. A service supplies blocks of 128 samples. A client computes a low-pass filter and returns the transformed samples. If each block requires communication with another process, the path includes at least synchronization and ownership transfer; it may also include copying, cache interference, scheduler activity and queueing. Shared-memory designs can reduce much of this overhead and are an important baseline, so avoiding IPC is not automatically a measured speedup.

The service can alternatively accept a filter program once. Each time a block becomes available, it executes that program locally. The client no longer needs to be awake on every callback. Parameters and installation commands use the control plane; the block loop belongs to the data plane. The analogous filesystem service receives a statistics program and invokes it on authorized events. Instead of sending every event record, it can return an aggregate on demand.

```text
Conventional                         Programmable
---------------                      --------------------
service -- block --> client          client -- program --> service
service <-- result -- client                              |
       repeated                                           v
                                                local execution on block
```

*Figure 1.1 — Computation moves across the boundary once; data processing repeats on the receiving side.*

At 48,000 samples/s, 128 samples represent 2.6667 ms of audio and 375 callbacks per second. A window of 256 samples spans 5.3333 ms; a batch of 512 samples spans 10.6667 ms. A program's internal window does not have to equal the service's callback size. It can retain state and reconstruct a larger logical stream.

## 1.2 Why eBPF is a useful model, not necessarily the target ISA

Linux eBPF is a motivating example of executing restricted submitted code. Its verifier reasons about possible scalar values, pointer types and provenance, stack initialization, bounds, and paths through the program. For example, if an unsigned byte is checked to be below 128, the verifier can establish that multiplying it by four yields an offset at most 508, making a four-byte access to a 512-byte buffer safe. Its actual abstract domains and state-pruning machinery are much richer than Pulse's interval analysis. Bounded loops and iterator or helper mechanisms allow forms of iteration; a verifier can reject programs it cannot prove safe.

A service-specific language can borrow the verification principle while changing the problem being solved. Standard eBPF has integer operations rather than a native general floating-point and SIMD instruction set. Audio needs binary32 operations and would benefit from vectors. Filesystem queries may need iteration that yields or resumes. A network service may need guarded packet accesses. Designing each language around its own invariants avoids forcing all of these decisions into one verifier.

The most important difference in Pulse is that it does not accept arbitrary pointer arithmetic or arbitrary backward branches at all. It supports array indexing and bounded folds as primitive operations. These are not DSP algorithms; they are general computational constructs, chosen to make safety arguments local and compositional.

## 1.3 Three distinct meanings of safety

Spatial safety concerns what memory can be read or written. In Pulse the relevant units are logical typed regions, not just the entire Wasm page. A Wasm load might remain within a page and still violate a service's policy by reading a different region. Authority safety concerns which region, device, event source or effect the client is permitted to use. A write to input is forbidden even if its address would be in range. Temporal safety concerns how much execution or other resource consumption is possible. A loop with no invalid memory accesses can still monopolize the audio thread.

A fourth issue is algorithmic correctness: does the code compute a moving average, for example? This is intentionally not something the verifier attempts to prove. A numerically nonsensical filter may still be spatially and temporally acceptable. The host can also impose signal policies, such as clipping non-finite values, without proving the filter's mathematics.

## 1.4 A capability interpretation

The OS service owns resources. A client receives authority to submit a processor for a particular stream. The service binds the stream and private state to the program at installation. In the prototype, names such as `input` and `output` are static symbolic references into this environment. They are not transferable seL4 capability handles; they are a much simpler scoped analogue. A service may choose not to give the client any authority over a microphone, even if the client's program is structurally safe.

A useful formal framing is a judgment of the form

$$
\Gamma \vdash P : A \to B\; !\; E\;[W,M].
$$

Here Gamma specifies available resources and their types, A and B describe an entry and result interface, E describes permitted effects, and W and M bound work and memory. This notation is conceptual; the actual implementation stores a program, regions and derived reports rather than a dependent type judgment. The verifier constructs evidence sufficient for the service's installation policy.

**Checkpoint.** Why is a general-purpose extension language more attractive than adding `moving_average` and `batch_average` as two RPC calls? The former permits clients to express algorithms the service designer did not predict, while preserving the same authority boundary. The cost is that the language and compiler now become security-relevant.

# 2. Architecture: share machinery, not a universal safety language

## 2.1 The separation of concerns

The fundamental architectural decision is that a service owns its IR semantics. It need not accept the full `mid` language to use CTK's optimizers and backends. CTK supplies graph structures, fragments, rewriting, analyses, pass composition and lowering. These are mechanisms. The rules that make an audio program safe are policy and language semantics.

```text
                CLIENT (untrusted)
           builder / arbitrary frontend
                     |
              pulse/1 JSON
=====================|=====================
                SERVICE (trusted)
                     v
         strict decode + structural checks
                     v
        range / authority / resource checks
                     v
           frozen, locally branded result
                  /         \
                 /           \
      build CTK Pulse      direct reference
         IR graph            Wasm emitter
            |                     |
      tk.lower -> mid             |
      verifyMid + backend         |
                 \               /
                  v             v
                 WebAssembly.Module
                          |
                private instance per client
```

*Figure 2.1 — Two compiler paths share the verified Pulse input. The reference path runs without CTK. The CTK path is implemented but untested against the upstream checkout.*

This design permits unrestricted evolution of `mid` without silently expanding the untrusted instruction set. For instance, `mid` can acquire a new pointer operation for a C frontend without making that operation available in Pulse. Only the Pulse decoder, language model, verifier or trusted translation can change what the audio service accepts.

## 2.2 The source tree as a map of concerns

The package is designed to be copied into `packages/pulse` inside the CTK monorepo.

| File or directory | Responsibility |
|---|---|
| `src/model.mjs` | Wire syntax, limits, typing table, concrete operation semantics |
| `src/u32.mjs` | Reusable unsigned 32-bit arithmetic |
| `src/analysis.mjs` | DAG traversal, abstract intervals, joins, transfer and saturating costs |
| `src/verify.mjs` | Pulse-specific structure, types, effects, bounds and policy |
| `src/compiled.mjs` | Local provenance mapping of compiled modules |
| `src/runtime.mjs` | Checked interpreter and Wasm host harness |
| `src/wasm.mjs` | Independent direct Wasm emitter |
| `src/ctk-validation.mjs` | Reusable CTK SSA/DAG/edge-type checker |
| `src/ctk.mjs` | Custom Pulse graph, `mid` lowering, CTK Wasm backend |
| `examples/programs.mjs` | Client-side IR builders and the two processors |
| `examples/build.mjs` | Artifact generator |
| `browser/` | Demo, workers, worklet, offline selftest |
| `test/pulse.test.mjs` | Standalone regression and differential tests |
| `test/ctk.test.mjs` | CTK integration tests to execute in the upstream workspace |

The independent direct emitter exists because the upstream dependencies were not accessible in the build container. It is also a useful pedagogical and testing oracle. It does not demonstrate that CTK's backend works for Pulse; that is a separate test obligation.

## 2.3 What can be extracted into CTK itself?

There are four natural seams. The first is pure numeric semantics: wrapping unsigned addition, subtraction, multiplication and shifts have the same meaning wherever those operations are chosen. The second is abstract-domain algebra: interval joins and sound transformers need not depend on instruction names. The third is structural graph analysis: a DAG is a DAG, regardless of whether it represents audio, storage or a network. The fourth is parameterized signature validation: the mechanics of comparing argument and parameter types are independent of the types themselves.

Pulse already has a partial separation of the first three and a small CTK-specific structural checker. It does not yet refactor the existing `mid` implementation. An extraction should start by making the arithmetic semantics explicit and independently testable. A `mid` adapter could map its operation names onto these semantics; another service can map a different set of names. A domain-specific operation, such as packet-header access, would need its own transfer function. Shared machinery does not imply a shared effect model.

Avoid the opposite mistake of inventing a universal `SafeIR` that contains every service's special cases. A universal analysis framework is useful; a universal validation policy can re-create the problem this architecture was intended to avoid.

## 2.4 Trust and provenance

After verification, `verify.mjs` creates a recursively frozen result and adds it to a module-local `WeakSet`. All trusted compiler entry points require that exact object identity. A caller cannot construct a plain object containing `work: 1` and bypass verification. `compiled.mjs` keeps a `WeakMap` from a `WebAssembly.Module` to the locally verified object it was compiled from. A local host harness refuses a mismatched pair.

These are software API defenses against accidentally trusting the wrong data. They are **not** a defense against arbitrary hostile JavaScript running inside the trusted realm. Code with access to internal module functions or the host's ports can bypass assumptions. Nor do the local weak collections survive structured cloning. The browser broker must own the installation channel, not share it with untrusted applications.

**Exercise 2.1.** Suppose a new `mid` pass uses an `inbounds` assertion to remove a check. Should the client be able to supply that assertion? Explain the correct origin of compiler facts and the difference between trusting a client annotation and independently validating a proof certificate.

# 3. The Pulse/1 language specification

## 3.1 A deliberately closed grammar

Pulse v1 is first-order and scalar. Its executable syntax is a JSON document with exactly three top-level keys. The entry function must be `process() -> unit`. A function contains ordered blocks; its first block is the entry. Helpers return one scalar, and ordinary calls and repeats name a statically defined helper. Every function and block must be graph-reachable from its entry.

The following EBNF-like notation is a description of the object shape, not a textual parser grammar. Brackets indicate arrays, and angle-bracketed words indicate schema-defined objects.

```text
Module = {version: "pulse/1", state: [State], functions: [Function]}
State = {name: Id, type: MemType, length: PositiveInt}
Function = {name: Id, params: [Param], result: Result, blocks: [Block]}
Block = {name: Id, params: [Param], ops: [Op], term: Term}
Param = {id: Id, type: Type}
Type = u32 | f32 | bool
MemType = u32 | f32
Result = Type | unit
Edge = {to: Id, args: [Id]}
```

An identifier matches `[A-Za-z_][A-Za-z0-9_]{0,39}`. Extra attributes are rejected, including any claim about range, aliasing, purity or undefined behavior. The decoder validates each node and constructs a canonical object. The client does not supply region offsets, types of imported buffers, or compiler options.

### Complete minimal program (Listing 3.1)

```json
{
  "version": "pulse/1",
  "state": [],
  "functions": [{
    "name": "process",
    "params": [],
    "result": "unit",
    "blocks": [{
      "name": "entry",
      "params": [],
      "ops": [],
      "term": {"op": "ret", "args": []}
    }]
  }]
}
```

This program performs no writes. The runtime zeroes the output buffer before the callback, so the result is silence. This explicit convention eliminates stale samples as a consequence of an incomplete writer. It is not a requirement that the program initialize each output element itself.

## 3.2 Value types and their semantics

| Type | Concrete values | Role |
|---|---|---|
| `u32` | integers 0 through 4,294,967,295 | indices, counters, bit patterns |
| `f32` | IEEE binary32 values | audio samples and numerical state |
| `bool` | integer 0 or 1 | control conditions |
| `unit` | no returned value | public entry only |

Integer arithmetic is modulo 2^32. There is no signed integer overflow undefined behavior. Shift counts are masked to five bits, matching Wasm i32 shifts. Float constants must round to a finite `f32`, but computations may produce infinities or NaNs, e.g. division by zero. The interpreter uses `Math.fround` after arithmetic to model binary32 rather than silently retaining JavaScript's double-precision result. Float NaN payloads, signed zero, subnormal handling, and exceptional cases should be tested separately when pursuing full cross-engine equivalence. The prototype does not allow conversion of floats to indices; this is what makes float range tracking unnecessary for memory safety.

### Concrete semantics (Listing 3.2)

The shared `u32.mjs` defines the exact bit-vector operations. Here is an extract:

```javascript
export const UMAX = 0xffffffff;
export const U32_EVAL = Object.freeze({
    uadd: (a, b) => (a + b) >>> 0,
    usub: (a, b) => (a - b) >>> 0,
    umul: (a, b) => Math.imul(a, b) >>> 0,
    and: (a, b) => (a & b) >>> 0,
    or: (a, b) => (a | b) >>> 0,
    xor: (a, b) => (a ^ b) >>> 0,
    shl: (a, b) => (a << b) >>> 0,
    ushr: (a, b) => a >>> b,
    ult: (a, b) => +(a < b),
    ueq: (a, b) => +(a === b),
});
```

`>>> 0` interprets the result as unsigned; `Math.imul` is important because ordinary JS multiplication of two large integers may not preserve the low bits after double-precision rounding. For floats, the `evalOp` dispatcher in `model.mjs` includes, for example, `Math.fround(a + b)` for `fadd` and `+(a < b)` for `flt`.

## 3.3 Full operation set

Arithmetic instructions share the record shape `{op, id, args: [a,b]}`. `id` names the result; `a` and `b` are value references, not immediate numbers. The typing rules in `OPS` are triples of operand types and result type.

| Operations | Operand types | Result type |
|---|---|---|
| `uadd`, `usub`, `umul` | `u32`, `u32` | `u32` |
| `and`, `or`, `xor`, `shl`, `ushr` | `u32`, `u32` | `u32` |
| `ult`, `ueq` | `u32`, `u32` | `bool` |
| `fadd`, `fsub`, `fmul`, `fdiv` | `f32`, `f32` | `f32` |
| `flt`, `feq` | `f32`, `f32` | `bool` |

The remaining instructions have specialized record shapes.

| Operation | Required fields besides `op` |
|---|---|
| `const` | `id`, `type`, `value` |
| `read` | `id`, `region`, `index` |
| `write` | `region`, `index`, `value` |
| `call` | `id`, `fn`, `args` |
| `repeat` | `id`, `count`, `init`, `fn`, `captures` |
| `ret` | `args` (terminator) |
| `jump` | `edge` (terminator) |
| `br` | `cond`, `yes`, `no` (terminator) |

`write` and terminators do not define result IDs. Note that `const.value` is a literal, while `write.value` is a reference. The `region` field always names a declared region; it is not an integer, a pointer or an expression. There are no external calls, generic load/store-by-address operations, heap allocation, exception instructions, or instructions for dynamic code loading.

## 3.4 Regions, mutability and the ABI

The service supplies `input: f32[128]` with permission `r` and `output: f32[128]` with permission `w`. Client state declarations add zero-initialized arrays of `f32` or `u32`, with permission `rw`. A scalar state variable is simply an array of length one. Clients may not shadow `input` or `output`. Boolean memory is not supported. The implementation does not yet have parameter or scratch regions, despite their usefulness in a future language.

For a region R with length L and element type T, `read R,i` requires a value `i:u32`, readable permission, and a proof that `i < L`. Its result has type T. `write R,i,x` requires writable permission, the same bound, and `x:T`. Memory is private to each instance; host transfers the current input and zeroes output, while state persists over callbacks. Client state begins at zero; there is no initializer field on the wire.

These restrictions are stronger than Wasm's bounds checking. Wasm would allow any store within the linear page. Pulse forbids a write into the input even when it is in-bounds, and an index into a different part of that page is not a valid index for a particular region.

## 3.5 Explicit iteration

`repeat` is a sequential fold, with effects allowed in its helper. It has a positive static count (1 through 1024), a starting accumulator, a helper, and zero or more captured scalar arguments.

```json
{"op":"repeat", "id":"result", "count":128,
 "init":"sum0", "fn":"step", "captures":["cursor0"]}
```

If the initial value has type T and the captures have types U1 through Uk, the helper must have signature `(u32,T,U1,...,Uk) -> T`. Its operational meaning is:

```text
acc = value(init)
for i = 0, ..., count-1:
    acc = invoke(fn, [i, acc, ...capturedValues])
return acc
```

The helper may read or mutate regions, so this is not necessarily a pure mathematical fold. The index and accumulator are ordinary function parameters, not a hidden mutable counter. Captures are values, not references to mutable SSA cells. All references to functions, including repeat helpers, form a DAG. A helper cannot call itself directly or indirectly.

This design trades some expressiveness for tractable resource analysis. It still supports bounded convolution, sorting arrays, reductions, accumulation, and state machines. But there is no unbounded recursion, while loop, dynamic repeat count, or explicit break in v1. A bounded search can simulate early termination using a flag in state or a carried accumulator; the full budget still covers all iterations.

**Exercise 3.1.** Write an explanatory Pulse program that doubles every input sample using one `repeat` and a helper. Why does that not require any service-specific opcode for gain?

# 4. SSA, block arguments and acyclic control flow

## 4.1 Why SSA matters

Static single assignment (SSA) means that each value name is defined at most once. Instead of modifying `x`, a computation creates `x1`, then `x2`, and so on. The resulting def-use structure lets a verifier associate facts with individual values, makes type checking simple, and supports optimizations such as constant propagation.

Pulse is more restrictive than standard SSA: except for function parameters, a value defined in one block is not visible in a different block. A client passes it as a block argument. That is stronger than ordinary dominance, but it gives the wire verifier an especially simple lexical environment. It also makes the reference emitter's branch argument assignment easy: the source IDs and target parameter IDs are distinct, so sequential assignments to fresh target locals cannot destroy the source operands.

A function parameter is available in every block. Each block's environment starts with the function parameters, then its own block parameters. Each instruction must use names already present in that environment. The verifier maintains a function-wide set of claimed IDs, enforcing uniqueness across parameters, blocks and instructions.

## 4.2 Typed edges instead of phi nodes

In conventional SSA, a phi node selects a value based on the predecessor. In block-parameter SSA, the same selection is represented by the predecessor's edge carrying a tuple of values to the successor's parameters. This is the style used by CTK's `edges` fragment and by Pulse.

```text
entry:
    ok = ult i, limit
    br ok, inside(i), done()
inside(j:u32):
    x = read input, j
    write output, j, x
    jump done()
done:
    ret
```

*Notation 4.1 — A guard transports a refined range through a block argument.*

The `br` condition must be a `bool`. Each outgoing edge names an existing block and passes the correct number and type of values. A `ret` in `process` has zero operands. A helper's `ret` has one operand of its declared result type. The entry block cannot have block parameters, since it is entered by invoking the function rather than by an edge. The example demonstrates that the same `done` block can have two predecessors and no parameters.

## 4.3 Acyclicity replaces general loop inference

A directed graph is acyclic when it has no path of positive length from a node to itself. A topological ordering lists every predecessor before its successors. Pulse uses a DFS with three states: unvisited, on the traversal stack, and complete. Discovering an edge to a node on the stack signals a cycle. An edge to an already completed node is fine. On leaving a node, append it to the postorder list; reversing that list gives a topological order in a DAG.

The actual helper `dag` in `analysis.mjs` accepts a node map, roots, a successor function, a diagnostic context and an error handler. It rejects unknown targets and nodes not reachable from the roots. The same algorithm is used for each function's CFG and for the entire call/reference graph, with `process` as the root.

### Listing 4.1 — Reusable graph traversal, reformatted

```javascript
export function dag(nodes, roots, successors, where, error) {
    const marks = new Map(), order = [];
    function visit(id) {
        if (!nodes.has(id)) error(`${where}: unknown target ${id}`);
        if (marks.get(id) === 1) error(`${where}: cycle at ${id}`);
        if (marks.get(id) === 2) return;
        marks.set(id, 1);
        for (const s of successors(nodes.get(id))) visit(s);
        marks.set(id, 2);
        order.push(id);
    }
    for (const r of roots) visit(r);
    if (order.length !== nodes.size) error(`${where}: unreachable node`);
    return order.reverse();
}
```

The actual function supplies a default throwing error handler. DFS runs in O(V+E) time and O(V) space, excluding the cost of enumerating successors. The bounded decoder limits the depth and graph size. Requiring all code to be reachable means the service cannot skip validating a hidden helper merely because the current sample does not activate it. Graph reachability is structural, not semantic: a branch with a statically false condition still makes its successor graph-reachable, and that code is checked.

## 4.4 Topological order has three uses

The verifier traverses blocks in topological order for abstract interpretation, ensuring every incoming abstract edge has been processed before evaluating a block. It traverses them in reverse topological order for worst-case cost analysis, so successor costs are available. It traverses the call graph in reverse order when calculating costs for functions, ensuring that callee summaries are known before callers. The direct emitter also uses topological order to compile forward edges to nested Wasm labels without a dispatch loop.

In ordinary SSA with loops, a dataflow engine often needs a fixed point and widening, since abstract values return to earlier blocks. Pulse's design deliberately avoids that here. A repeat helper is analyzed as a separate finite DAG. A generic fixed-point engine may still be useful for a more expressive service language, but it is not a prerequisite for this one.

## 4.5 A local SSA proof obligation

For each block B, let its initial environment contain the function's formals and B's block parameters. After processing the first k instructions, extend that environment with exactly the k instructions' result IDs (excluding instructions without a result). This creates an ordered series of environments. An operand reference is legal precisely when it is present before the instruction is evaluated. The function-wide uniqueness set prevents a different definition from reusing an existing ID.

The edge rule completes this local proof: each edge supplies one correctly typed source value per target parameter. Consequently, each target parameter is defined whenever the target block is entered. This rule is essential even when ordinary dominance holds. A CFG can have well-formed dominators yet contain an edge with too few arguments or an argument of the wrong type.

Consider two blocks both reachable from entry, with `a` defined in the first and used by the second. If there is an independent edge from entry to the second, `a` does not dominate that use. In general SSA a dominance verifier detects this. In Pulse, the use is rejected immediately because `a` is non-local, unless the second block explicitly receives a parameter and *both* predecessors supply its value. The stricter rule rejects some ordinary SSA programs but makes a direct importer easy to audit.

For a general reusable CTK checker, these are separate predicates:

| Predicate | Meaning |
|---|---|
| SSA dominance | Definitions dominate all uses |
| Edge well-formedness | Edge arity and types match block parameters |
| Locality | Nonformal definitions are used only in their defining block |
| DAG | No reachable control-flow cycles |

A different service IR might require only the first two. There is no reason for the core toolkit's ordinary SSA verifier to impose Pulse's locality or acyclicity restriction universally.

**Exercise 4.1.** For the `entry`, `inside`, `done` graph above, give a valid topological order and reverse order. Show what happens if `done` jumps back to `entry`. Why does introducing a compiler-generated loop *after* verification not contradict the source-language invariant?

# 5. Case study I: a streaming moving average

## 5.1 Deriving the algorithm

Let x[t] be the input sample at time t and let W be the size of a sliding window. For t < 0, define x[t] = 0. The windowed mean is

```text
y[t] = (x[t] + x[t-1] + ... + x[t-W+1]) / W
```

A direct implementation uses W additions per sample. But consecutive windows differ only by the new sample and the sample leaving the window. Maintain a running sum S[t]:

```text
S[t] = S[t-1] + x[t] - x[t-W]
y[t] = S[t] / W
```

Maintain a circular array `history` of W samples and a cursor identifying the next element to replace. On each sample, read the old element, update the running sum, store the new element in the same slot, and advance the cursor. The complexity becomes O(1) work per sample and O(W) persistent memory.

At callback boundaries, the running sum and cursor must be stored in persistent state. At the next callback, the service passes a new input block, not the complete history. This is precisely why the state region is necessary. The filter's history belongs to the program, not the host.

If W is a power of two, the index wraps with `& (W-1)`. The default W = 256 uses mask 255. This is not a valid modulo implementation for arbitrary W. The builder accepts a window argument, but the verifier establishes safety, not this power-of-two precondition for the mathematical filter. A non-power-of-two W might pass verification and produce the wrong filter; a correct frontend should require a power of two or implement explicit wrapping. The state cap also means W = 1024 is too large once the two scalar state elements are included.

## 5.2 Source-like view

The following is conceptual C-like code, not an accepted input to Pulse:

```c
// persistent, initially zero
float history[256];
uint32_t cursor;
float sum;

void process(const float in[128], float out[128]) {
    for (uint32_t i = 0; i < 128; i++) {
        uint32_t k = (cursor + i) & 255u;
        float x = in[i];
        float old = history[k];
        sum += x - old;
        history[k] = x;
        out[i] = sum * (1.0f / 256.0f);
    }
    cursor = (cursor + 128) & 255u;
}
```

The actual example splits the loop into a pure control skeleton and an effectful step function. The public entry loads the state scalars once and writes them at the end. `cursor0` remains constant throughout the callback; the helper computes the offset using its iteration index. The running sum is carried as an SSA accumulator, not loaded and stored on each sample.

## 5.3 Complete Pulse program in readable notation

```text
state history: f32[256]
state cursor:  u32[1]
state sum:     f32[1]

fn process() -> unit:
  zero = const.u32 0
  cursor0 = read cursor, zero
  sum0 = read sum, zero
  result = repeat 128, sum0, step(cursor0)
  n = const.u32 128
  mask = const.u32 255
  next = uadd cursor0, n
  wrapped = and next, mask
  write cursor, zero, wrapped
  write sum, zero, result
  ret

fn step(i:u32, sum:f32, cursor:u32) -> f32:
  mask = const.u32 255
  offset = uadd cursor, i
  k = and offset, mask
  x = read input, i
  old = read history, k
  delta = fsub x, old
  next = fadd sum, delta
  write history, k, x
  scale = const.f32 0.00390625
  avg = fmul next, scale
  write output, i, avg
  ret next
```

*Notation 5.1 — `movingAverage()` in `examples/programs.mjs`, rendered as a readable program.*

There is no `moving_average`, `delay`, or `lowpass` primitive. The service has no algorithm-specific optimization or validation rule here. It only interprets `repeat`, `read`, `write`, arithmetic and calls. A completely different client program, e.g. an FIR filter with client-selected coefficients, could use the same mechanisms.

### How the client builds the wire program

The example module is built with small JavaScript constructors. These are convenient but untrusted; clients may construct JSON directly or write their own frontend. Listing 5.2 shows the helper constructors used in `examples/programs.mjs`.

```javascript
export const p = (id, type) => ({ id, type });
export const c = (id, type, value) =>
    ({ op: 'const', id, type, value });
export const op = (op, id, ...args) => ({ op, id, args });
export const read = (id, region, index) =>
    ({ op: 'read', id, region, index });
export const write = (region, index, value) =>
    ({ op: 'write', region, index, value });
export const repeat = (id, count, init, fn, ...captures) =>
    ({ op: 'repeat', id, count, init, fn, captures });
export const ret = (...args) => ({ op: 'ret', args });
export const block = (name, params, ops, term) =>
    ({ name, params, ops, term });
export const fn = (name, params, result, ...blocks) =>
    ({ name, params, result, blocks });
export const state = (name, type, length = 1) =>
    ({ name, type, length });
export const moduleOf = (state, ...functions) =>
    ({ version: 'pulse/1', state, functions });
export const wire = x => JSON.stringify(x);
```

For instance, the wire record emitted by `op('and', 'k', 'offset', 'mask')` is `{"op":"and","id":"k","args":["offset","mask"]}`. The repeat is a record with the count, helper name, initial accumulator ID and capture IDs. The generated `moving-average.pulse.json` contains the complete wire object and can be loaded directly by the browser editor.

## 5.4 Walking through multiple callbacks

Use a constant input of 1. All history begins at zero. On the very first sample, S becomes 1 and the output is 1/256. At the end of the first block, 128 history slots contain 1, S = 128, and the cursor is 128. The second block replaces the remaining zeroes. At its end S = 256 and the cursor returns to zero. In the third block, each old value and new value are both 1, so S stays 256.

| Sample index | Running sum | Output | Next history cursor |
|---:|---:|---:|---:|
| 0 | 1 | 0.00390625 | 1 |
| 63 | 64 | 0.25 | 64 |
| 127 | 128 | 0.5 | 128 |
| 128 | 129 | 0.50390625 | 129 |
| 255 | 256 | 1 | 0 |
| 256 | 256 | 1 | 1 |
| 383 | 256 | 1 | 128 |

The filter has a ramp during startup because it averages over a fixed denominator with unavailable samples treated as zeros. A warm-up variant could divide by the number of available samples, but would need extra state and arithmetic. This implementation uses a running sum rounded in binary32; cancellation and accumulation error can lead to drift for arbitrary long streams. That numerical limitation does not undermine the memory-safety proof.

```text
Amplitude
1.00 |                   +--------------------- output
     |                . /
0.50 |         .-----/ 
     |      . /
0.00 |_____/___________________________________ sample
        0         127        255       383
        | block 1 | block 2  | block 3 |
```

*Figure 5.1 — Schematic response to a unit step, with zero-initialized history. The actual samples are discrete.*

## 5.5 State and layout

The concrete layout assigned by `verify.mjs` is fixed by the service, based on the order of state declarations. All elements take four bytes. The arrays are contiguous and naturally four-byte aligned.

| Region | Type and length | Byte range (half-open) | Permission |
|---|---|---|---|
| `input` | `f32[128]` | [0, 512) | r |
| `output` | `f32[128]` | [512, 1024) | w |
| `history` | `f32[256]` | [1024, 2048) | rw |
| `cursor` | `u32[1]` | [2048, 2052) | rw |
| `sum` | `f32[1]` | [2052, 2056) | rw |
| Unallocated page space | — | [2056, 65536) | no Pulse region |

The persistent state takes 1,032 bytes; the active buffers plus state occupy 2,056 bytes. WebAssembly allocates a full 64 KiB private page. The remaining bytes are not addressable by any Pulse operation, assuming the lowering is correct. State arrays have no client-specified base addresses.

## 5.6 Exact verifier report

The supplied `moving-average.report.json` records eight distinct access sites. The index intervals are inclusive; the declared region length is an exclusive upper bound.

| Site (zero-based op index) | Effect | Region | Proven index interval |
|---|---|---|---|
| `process/entry/1` | read | cursor | [0, 0] |
| `process/entry/2` | read | sum | [0, 0] |
| `step/entry/3` | read | input | [0, 127] |
| `step/entry/4` | read | history | [0, 255] |
| `step/entry/7` | write | history | [0, 255] |
| `step/entry/10` | write | output | [0, 127] |
| `process/entry/8` | write | cursor | [0, 0] |
| `process/entry/9` | write | sum | [0, 0] |

The verifier derived 2,060 abstract work units, 25 analysis steps, and the 1,032-byte state allocation. The independently emitted Wasm binary is 327 bytes. Chapter 8 derives the exact work figure rather than treating it as a benchmark. The static access count is not the number of runtime loads and stores; several sites execute 128 times.

**Exercise 5.1.** Change W to 128 or 512. Derive the state allocation and mask. Does the number of primitive Pulse operations per callback change? Try W = 1024. Explain the difference between a language bound, a service policy limit, and an algorithm-specific precondition.

# 6. Case study II: batching across callbacks

## 6.1 Nonoverlapping windows

The previous moving average produces one output per input sample and overlapping windows. The batch average instead collects 512 consecutive samples, computes their mean, and holds that result until the next batch completes. This illustrates an application-defined batching strategy implemented with nothing more than private state and branches.

It is not necessary to buffer 512 samples when the only desired statistic is their mean. The program retains `sum: f32[1]`, `count: u32[1]`, and `last: f32[1]`, using a total of 12 bytes of persistent state. The counter counts samples, not callbacks, so the logical update boundary is the 512th sample itself. With 128-frame callbacks, the boundary occurs on every fourth block's final sample.

```text
Callback 1     Callback 2     Callback 3     Callback 4
[128 samples]  [128 samples]  [128 samples]  [128 samples]
  count=128      count=256      count=384      count=0
                                               last=mean
  output: previous held value ................... ^
```

The emitted result is a held **audio output signal** in this prototype. It is not delivered through a telemetry API. A future version could add a bounded mailbox and an explicit publication effect, but neither is present in the current wire language.

## 6.2 The program

The `process` function uses a dummy unsigned accumulator initialized to zero. The step function uses persistent memory instead of carrying the running total through the repeat accumulator. This is somewhat less efficient than carrying the sum in SSA, but it demonstrates effectful loops, branch signatures, and block parameters.

```text
fn process() -> unit:
  z = const.u32 0
  ignored = repeat 128, z, step()
  ret

fn step(i:u32, ignored:u32) -> u32:
entry:
  z = const.u32 0
  one = const.u32 1
  mask = const.u32 511
  lastCount = const.u32 511
  count0 = read count, z
  count = and count0, mask
  sum = read sum, z
  x = read input, i
  newSum = fadd sum, x
  nextCount = uadd count, one
  complete = ueq count, lastCount
  br complete, complete(newSum, z),
               continue(newSum, nextCount, z)

complete(total:f32, zero:u32):
  scale = const.f32 0.001953125
  zf = const.f32 0
  mean = fmul total, scale
  write last, zero, mean
  write sum, zero, zf
  write count, zero, zero
  jump finish(zero)

continue(running:f32, next:u32, zero2:u32):
  write sum, zero2, running
  write count, zero2, next
  jump finish(zero2)

finish(zero3:u32):
  held = read last, zero3
  write output, i, held
  ret zero3
```

*Notation 6.1 — The complete batch-average control-flow graph, corresponding to `batchAverage()`.*

The `i` used in `finish` is a function parameter, so it is visible across blocks. The `z` defined in `entry` is not. The block parameter `zero3` explicitly conveys the index at the join. This distinction is exercised by a negative test that replaces `zero3` with `z`, and receives a non-local SSA error.

```text
                  entry
        compute count and sum
                    |
               count == 511
              /             \
             v               v
          complete        continue
       publish, reset    retain state
              \             /
               v           v
                  finish
        read last, write output
                    |
                   ret
```

*Figure 6.1 — A DAG inside the repeat helper; there are no backwards CFG edges.*

## 6.3 Observing the exact boundary

For the test input, fill callback k with the constant k, for k from 1 through 8. The first 512-sample average is (1+2+3+4)/4 = 2.5. The next is (5+6+7+8)/4 = 6.5. The implementation writes the updated value immediately on the final sample of a completed batch, not at the beginning of the next callback.

| Block | Samples 0–126 | Sample 127 | State after block |
|---:|---:|---:|---|
| 1 | 0 | 0 | count = 128 |
| 2 | 0 | 0 | count = 256 |
| 3 | 0 | 0 | count = 384 |
| 4 | 0 | 2.5 | count = 0; last = 2.5 |
| 5 | 2.5 | 2.5 | count = 128 |
| 6 | 2.5 | 2.5 | count = 256 |
| 7 | 2.5 | 2.5 | count = 384 |
| 8 | 2.5 | 6.5 | count = 0; last = 6.5 |

These values are verified by the supplied standalone test at specific boundary samples, with interpreter and Wasm outputs and snapshots compared at each block. The local `instantiate` harness returns the raw numeric output. The browser demo clips audio to [-1,1], so values such as 2.5 in this synthetic test should not be confused with audible playback results.

## 6.4 Verification and costs

The step helper has 11 ordinary operations in `entry`, six in `complete`, two in `continue` and two in `finish`. All three scalar arrays have length one. Every scalar access uses an index proven to be zero, and the input and output indices are bounded by the repeat index. The batch's data-dependent branch is safe without knowing how many calls have occurred before the current callback. The proof does not depend on `count` remaining a particular value across invocations. The bit mask is an algorithmic defensive operation, not a proof about persistent state.

The report records 30 abstract-analysis steps, ten access sites, 3,332 abstract work units and 411 Wasm bytes. This larger cost than the moving-average processor is not because its logical batch is longer. It is because it performs several persistent memory operations and a branch per sample, and the policy bounds the more expensive branch every time. State use and execution work are independent dimensions: this program uses much less memory and more abstract work.

**Exercise 6.1.** Rewrite the batch algorithm so that it accumulates the whole block in a repeat accumulator before reading and updating persistent batch state. When is it valid to make this change? What would happen if the batch size were not a multiple of the callback size? Try to retain the exact update-boundary semantics rather than silently delaying publication.

# 7. The verifier: from untrusted bytes to a trusted program

## 7.1 The security contract and validation order

The verifier must establish more than validity of SSA. It must determine that all operations are allowed, values have the right types, every branch and call matches its target, memory accesses are authorized and in range, and resource use meets service policy. The checks are ordered so that later passes can rely on facts established by earlier ones. All later stages consume the canonical decoded program, not the original JSON or a caller-supplied graph.

```text
verify(wireText)
    decode and canonicalize
    allocate symbolic regions and validate state total
    resolve function names and check reference DAG
    for each function: CFG, local SSA, types and permissions
    reverse DAG: worst-path cost calculation
    forward DAGs: context-sensitive interval analysis
    freeze result and register local identity
```

*Notation 7.1 — Logical order in `verify.mjs`.*

The implementation performs an inexpensive cost check before potentially repeated interprocedural analysis. It also caps abstract-analysis steps independently. This matters: a verifier that accepts untrusted inputs has its own resource consumption, even if its eventual output is a cheap program. Bounded validation cannot be replaced by bounded execution.

## 7.2 Decoder: closed world and installation limits

`PROFILE` in `model.mjs` fixes the experimental audio contract.

| Policy setting | Value |
|---|---:|
| Frames per callback | 128 |
| Maximum persistent state bytes | 4,096 |
| Maximum abstract execution work | 20,000 |
| Maximum wire bytes | 131,072 (128 KiB) |
| Maximum functions | 24 |
| Maximum total blocks | 96 |
| Maximum total operations | 2,048 |
| Maximum parameters / reference-list length | 12 |
| Maximum repeat count | 1,024 |
| Maximum abstract-analysis steps | 100,000 |
| Maximum state declarations (decoder) | 32 |

These are deliberate prototype constants, not properties of WebAssembly or seL4. Some of them are structural, some are execution policy, and some bound analysis. The decoder validates the string length and UTF-8 byte length before calling `JSON.parse`. It then checks exact object keys, array lengths, identifiers, enumerated types and instruction-specific fields. It counts blocks and operations across the whole module, not just within one array.

### Listing 7.1 — Exact-field validation in `model.mjs`

```javascript
const own = (o, k) => Object.hasOwn(o, k);
function obj(v, keys, where) {
    if (!v || typeof v !== 'object' || Array.isArray(v))
        fail('decode', `${where}: object expected`);
    const actual = Object.keys(v);
    if (actual.length !== keys.length ||
        !keys.every(k => own(v, k)))
        fail('decode', `${where}: expected exactly ${keys.join(', ')}`);
    return v;
}
```

A malicious record cannot include `nontrap`, `inbounds`, `noalias`, a raw pointer, or optimizer flags. Opcode names are dispatched through a closed table checked with `Object.hasOwn`, not used to dynamically call arbitrary builder methods. The decoder reconstructs a fresh object from the permitted fields. `JSON.parse` uses last-value semantics for duplicate keys; the current decoder does not reject duplicates before parsing. A canonical signing or hashing protocol would need stricter duplicate handling and a well-defined byte encoding. This is a separate issue from the current verifier consuming the canonical parsed object exactly once.

The installation envelope itself is not a production IPC protocol. A worker should enforce a message size quota at ingress, not rely solely on the decoder after a potentially expensive structured clone. The current `maxWireBytes` bounds the parser's input, not the sender's allocations or message flood rate.

## 7.3 Authority before address arithmetic

The verifier initializes the trusted region map as follows:

```javascript
const regions = new Map([
    ['input', {
        name: 'input', type: 'f32', length: PROFILE.frames,
        base: 0, mode: 'r'
    }],
    ['output', {
        name: 'output', type: 'f32', length: PROFILE.frames,
        base: PROFILE.frames * 4, mode: 'w'
    }],
]);
let end = PROFILE.frames * 8;
```

State declarations are processed in order. The verifier rejects duplicate or reserved names, then installs each region with a service-generated `base`, `mode:'rw'` and the declared element type and length. It increments `end` by four times the element count and rejects a state total above 4,096 bytes. The Wasm page is sufficiently large: the largest permitted active layout is 1,024 + 4,096 = 5,120 bytes. Arithmetic on these addresses cannot wrap a 32-bit integer if indices obey region lengths.

The structural pass validates that a requested memory operation names an existing region and that the permission allows the operation. It checks that every index has type `u32`, and every store value matches the region element type. Bounds checking happens later; an index of zero cannot make an unauthorized write to input legal.

## 7.4 SSA and type validation

The verifier constructs a unique function map. It checks that `process` exists and has no parameters and no return value. It gathers all `call` and `repeat` references and requires the reference graph to be a reachable DAG. Every helper must return a scalar. For each function it constructs a block map and validates that the first block has no block parameters. The same DAG procedure checks the CFG.

For each block, the verifier builds a `Map` from visible IDs to types. It uses a function-wide claimed-ID set. Every operand reference must be present, every output ID must be new, and binary operands must match the table in `OPS`. Function calls compare their argument types to the target signature. Repeat signatures are checked against `[u32, accumulatorType, ...captureTypes]` and the same scalar result. It checks return values and edge parameters even for branches that cannot execute concretely.

### Listing 7.2 — Local name and type lookup

```javascript
const typeOf = (env, id, where) => {
    if (!env.has(id))
        fail('ssa', `${where}: undefined or non-local ${id}; ` +
            'pass values via block parameters');
    return env.get(id);
};
const expect = (env, id, t, w) => {
    const actual = typeOf(env, id, w);
    if (actual !== t)
        fail('type', `${w}: ${id} is ${actual}, expected ${t}`);
};
```

This is intentionally not the full general SSA dominance algorithm. For the wire language, local lexical visibility implies dominance because definitions are encountered in order and block arguments arrive at entry. CTK's standard SSA pass runs on the reconstructed toolkit graph in the CTK path. The duplication is not ideal for a mature system, but it makes the standalone semantic checker independent of the toolkit dependency.

## 7.5 Failure cases: why reject rather than guess?

A verifier must fail closed. Unknown operations, invalid types, unreachable blocks, and unproven bounds are errors, not opportunities for permissive defaults. An untrusted client may submit code that is actually safe but too complicated for the verifier to prove. Rejection is an acceptable limitation of a deliberately incomplete static analysis.

| Modification to valid program | Rejection stage |
|---|---|
| Add a client `nontrap: true` attribute | decode |
| Replace a constant by `memory.grow` | decode |
| Add a state named `input` | authority |
| Write to input or read output | authority |
| Use a float as an index | type |
| Use a result from another block directly | ssa |
| Add a backedge to entry | structure |
| Use an unmasked persistent cursor as history index | bounds |
| Add nested 1,024 x 1,024 repeats | budget |

These are not merely theoretical examples; the supplied tests mutate valid programs in these ways and assert the appropriate diagnostic. The verifier's diagnostics include a stage prefix such as `decode:`, `authority:`, `bounds:` or `budget:` via `PulseError`.

**Exercise 7.1.** A malicious client changes the `history` length to 64 but leaves the bit mask at 255. At which step does rejection occur? Why is the answer different from replacing `history` with `output` in a `read`?

# 8. Abstract interpretation and compositional resource bounds

## 8.1 Abstract values represent sets

A verifier need not know the exact contents of persistent state, input samples, or call arguments. It instead represents sets of possible values. Let U = 2^32 - 1. The unsigned interval domain has elements `[l,h]` with `0 <= l <= h <= U`, ordered by inclusion of their represented sets. The top element is `[0,U]`. An interval concretizes to all integers in that closed interval. An exact constant is `[v,v]`.

The implementation uses records `{type:'u32',lo,hi}`. Boolean values have domain `[0,1]` and can also become singletons. Float values are represented only by `{type:'f32'}`: all floats are possible, including exceptional arithmetic values. There is no explicit unreachable bottom element in the abstract numeric representation; `undefined` serves as an absent incoming fact when building joins. The analysis traverses all structurally reachable blocks and is conservative about semantically impossible edges.

At a merge, join two same-type intervals by their convex hull:

```text
join([l1,h1], [l2,h2]) = [min(l1,l2), max(h1,h2)]
```

The join may include values that could not arise on either path. That loss of precision is safe. The soundness condition is that every concrete result belongs to the abstract result's represented set, not that the abstract set is exact.

A sound abstract transfer for a concrete binary function F obeys:

```text
For every x in gamma(A) and y in gamma(B):
    F(x,y) is in gamma(F_hat(A,B)).
```

Here gamma denotes concretization. The domain is selected to prove the memory-access property, not to model every numerical feature. Because only `u32` can index regions and there is no float-to-int conversion, float range analysis can be omitted in v1 without weakening the logical bounds guarantee.

## 8.2 Wrapping arithmetic is not mathematical integer arithmetic

Suppose `[100,200]` is added to `[3,4]`. No overflow is possible, so the result is `[103,204]`. But adding `[U-2,U]` and `[1,1]` yields values around U and also zero. A simple ordinary interval cannot represent this disjoint wraparound set precisely. The safe response is top, `[0,U]`.

The actual interval transfer rules in `analysis.mjs` are:

| Operation | Useful abstract result |
|---|---|
| Addition | Sum of endpoints if the maximum sum <= U; else top |
| Subtraction | `[l1-h2, h1-l2]` if `l1 >= h2`; else top |
| Multiplication | Product of nonnegative endpoints if maximum product <= U; else top |
| AND | `[0,min(h1,h2)]` |
| Logical right shift | Shift interval endpoints when count is constant; else top |
| Left shift | Scale endpoints if count is constant and no overflow; else top |
| OR, XOR | Top except exact operands |
| Unsigned less-than | True or false when intervals prove it; else both |
| Unsigned equality | False for disjoint intervals; exact for exact operands; else both |

If both integer operands are singleton intervals, the implementation evaluates the actual wrapping operation and returns an exact result, even when wraparound occurs. For example, `[U,U] + [1,1]` is `[0,0]`. The exact case uses `U32_EVAL`, avoiding a discrepancy between the concrete and abstract operators. Products that are accepted as nonwrapping have magnitude <= U and are exactly representable as JavaScript numbers; larger products are not used to justify a narrow result.

### Listing 8.1 — Selected actual transfer rules

```javascript
case 'uadd':
    return a.hi + b.hi <= UMAX
        ? u(a.lo + b.lo, a.hi + b.hi) : u();
case 'usub':
    return a.lo >= b.hi
        ? u(a.lo - b.hi, a.hi - b.lo) : u();
case 'umul':
    return a.hi * b.hi <= UMAX
        ? u(a.lo * b.lo, a.hi * b.hi) : u();
case 'and':
    return u(0, Math.min(a.hi, b.hi));
```

The AND rule is intentionally imprecise but sound for unsigned operands: bitwise conjunction cannot set a bit that is absent from either operand. Thus the numeric result is no larger than each operand. Knowing an upper bound of 255 for one operand proves an upper bound of 255 for the result regardless of the other operand's value. eBPF's tnum known-bit domain would encode much more information; this example does not need it.

## 8.3 Proof of the circular buffer access

For a repeat of 128, the verifier checks `step` under the following entry facts:

| Value | Abstract fact |
|---|---|
| `i` | `u32 [0,127]` |
| `sum` | arbitrary `f32` |
| `cursor` | `u32 [0,U]` |

The cursor is read from persistent memory, so it is not assumed to be initialized to zero on later callbacks. Even if the actual program maintains an invariant `cursor < 256`, the verifier need not discover it. `offset = uadd cursor,i` may wrap, so its range is top. `mask` is exactly 255. The AND rule gives `k` in `[0,255]`. Therefore both accesses to history are safe, while the iteration index proves both input and output accesses safe.

```text
           cursor: [0, U]       i: [0,127]
                   \            /
                    uadd (wrap)
                         |
                       [0,U]
                         |
                   AND with 255
                         |
                      [0,255]
                         |
              history length = 256
                   bounds proven
```

*Figure 8.1 — Abstract evaluation of the dynamic array index.*

For lowering, the history base is 1,024, and address = 1,024 + 4k. The largest start address is 1,024 + 4 x 255 = 2,044. A four-byte access ends before 2,048, the end of the history region. Notice that the verifier never needs to reason about byte offsets or integer-to-pointer casts on the source side. The layout and lowering make that proof a simple arithmetic consequence of element bounds.

## 8.4 Branch refinement and explicit value flow

If a block computes `ok = ult i, limit`, and the true branch is taken, it follows that `i < limit`. The abstract analysis can intersect possible intervals with the inequality. For `[a,b]` and `[c,d]`, the true edge uses an upper bound of `min(b,d-1)` on the left and a lower bound of `max(c,a+1)` on the right, provided the edge is feasible according to a coarse interval test. The false edge uses `i >= limit` and tightens the corresponding endpoints.

A real test uses a persistent index and an explicit typed edge:

```text
entry:
  zero = const.u32 0
  i = read j, zero           # unknown u32
  limit = const.u32 128
  ok = ult i, limit
  br ok, inside(i), done()
inside(j:u32):                # refined [0,127]
  x = read input, j
  write output, j, x
  jump done()
done:
  ret
```

The branch refinement algorithm only recognizes a locally defined `ult` used as the branch condition. It propagates the refined facts through the edge arguments. At the target block the environment is rebuilt from function formals and block parameters. Thus a refined formal argument must be carried explicitly if its stronger fact is needed in another block. The code does not suppress infeasible edges; it retains conservative facts for them, and may reject an unreachable bad access. More precise analysis could add an explicit bottom/unreachable representation and guard propagation without changing the language.

At a join block with two incoming values in `[0,10]` and `[20,25]`, the merged fact is `[0,25]`. A read from an array of length 26 is proven, even though the gap 11–19 does not occur concretely. A read from length 24 is not proven. This simple method intentionally sacrifices relational and disjunctive information to keep the implementation small.

## 8.5 Interprocedural analysis and sound repeat invariants

A direct call is analyzed using the actual abstract facts at its call site. The return facts of all possible return blocks are joined. This is context-sensitive without requiring the program to supply preconditions. A helper that reads `input[i]` can be accepted in one call context with `i=0` and rejected in another with `i=128`. Both call sites are checked. Access reports for the same static site across contexts combine their index intervals by min/max.

A repeat is different. Suppose its initial accumulator is exactly zero. It would be unsound to check the helper only with `acc=0`: the first iteration may return 128, making a read `input[acc]` in the next iteration out of bounds. The prototype uses a very conservative invariant: the accumulator is top for its type at *every* helper invocation. The helper's result must have that same type, so it is automatically contained in top. The static index is `[0,count-1]` and captures keep the original abstract facts.

The critical code is:

```javascript
else if (x.op === 'call')
    r = analyze(fns.get(x.fn), x.args.map(id => env.get(id)));
else if (x.op === 'repeat')
    r = analyze(fns.get(x.fn), [
        u(0, x.count - 1),
        full(env.get(x.init).type),
        ...x.captures.map(id => env.get(id))
    ]);
```

*Listing 8.2 — Context-sensitive calls and repeat analysis in `verify.mjs`.*

Since each repeat count is positive, the abstract return of the helper under these inputs also contains the final accumulator. This can be returned to the enclosing analysis. If zero repeats were added to the language, both the initial value and the possible helper result would have to be considered for a dynamic count that might be zero. Currently the decoder prohibits zero counts, so the do-while form in both emitters is legal.

This is a major simplification over arbitrary loop analysis. The verifier neither unrolls 128 copies nor searches for a fixed point at the repeat header. For the moving-average example it inspects the helper body once per call context. However, calls can occur at many sites or in shared DAG structures, so the total context-sensitive analysis is not simply linear in the IR size. The `tick` cap of 100,000 rejects expensive verification contexts. Memoizing summaries by function and abstract arguments is a natural extension, provided memory effects remain conservatively modeled and cache size is bounded.

## 8.6 The exact cost algebra

The implementation chooses a scalar abstract cost. Every primitive op or terminator costs one. A direct call costs one plus its callee's bound. A repeat of N iterations costs `2 + N*(4 + bodyCost)`. The extra constants are chosen as a conservative abstract overhead, not as CPU-cycle estimates. Sequential work adds; the worst alternative path takes the maximum. A function's block cost is computed in reverse topological order:

```text
C(block) = 1 + sum(cost(op)) + max(C(successor))
C(ret block) = 1 + sum(cost(op))
C(call f) = 1 + C(entry of f)
C(repeat N,f) = 2 + N * (4 + C(entry of f))
```

The cap is `maxWork+1 = 20,001`. Saturating addition and multiplication avoid overflow and prevent a huge cost from wrapping into a small accepted cost. The verification result is rejected if `C(process)>20,000`. No particular branch is assumed cheap based on probability or typical sample values.

### Derivation for moving average

The `step` body contains 11 ordinary ops and one `ret`, so its cost is 12. The `process` function contains nine non-repeat ops and one terminator, costing 10 apart from the repeat. Thus:

```text
repeat = 2 + 128 * (4 + 12) = 2050
process = 10 + 2050 = 2060
```

### Derivation for batch average

The helper's `finish` block has two ops and one return: cost 3. `complete` has six ops, a jump and the successor, so cost 7 + 3 = 10. `continue` has two ops, a jump and the successor, so cost 3 + 3 = 6. `entry` has 11 ops and a branch, plus the maximum of those successors: cost 12 + 10 = 22. The public entry has one constant, the repeat, and one return.

```text
repeat = 2 + 128 * (4 + 22) = 3330
process = 2 + 3330 = 3332
```

The bound is deliberately pessimistic. In the actual batch algorithm `complete` occurs rarely, but the analysis does not establish a persistent counter invariant, so it charges the expensive branch for every iteration. This is sound and easy to derive.

## 8.7 What can actually be proved?

A useful conditional theorem for the *specified language*, not a machine-checked result for the implementation, is the following:

**Claim (conditional).** Assume that decoding and typing enforce the grammar, each abstract transfer is sound for its concrete semantics, all reachable CFGs and the function-reference graph are acyclic, and the `repeat` rule is implemented as specified. Then an accepted program, executed with well-typed region bindings of the specified lengths, can access only permitted region elements; every invocation terminates after a finite number of Pulse operations bounded by its structural work estimate.

The proof is by induction over the call DAG and over each function's topological control-flow order. Well-typed constants and function arguments establish the base case. Transfer soundness preserves the invariant that every concrete value belongs to its abstract fact. For a branch, the edge transfer contains every value satisfying the branch outcome, and joins contain every incoming value. For a memory operation, typing and authority checks establish the named region and permission; the index interval establishes membership. Direct calls use the inductive hypothesis for callees. Repeats invoke a smaller helper at most N times, and the top accumulator invariant remains true by type preservation. A structural induction using addition, maximum and multiplication supplies the work bound. Layout correctness then implies physical byte safety for compiled operations, provided code generation preserves these semantics.

Several premises remain implementation obligations. The test suite samples the transfers but does not prove them for all values. The verifier is not formally verified; the backend, host and engine are trusted. Wasm optimization can change the number of machine instructions. A finite abstract work estimate does not prove wall-clock timing on a browser or any specific CPU. This distinction will recur throughout the runtime chapters.

**Exercise 8.1.** For an unsigned interval `[U-10,U]` added to `[0,5]`, compute the current transfer result. Then AND the result with exact 63. What is the minimum region length sufficient for a subsequent read?

**Exercise 8.2.** A repeat helper costs 15 units. The enclosing function has seven other ops and a return. Compute the maximum allowed positive repeat count under the policy, considering both `maxWork` and `maxRepeat`.

**Exercise 8.3.** Design a more precise repeat accumulator rule using a supplied invariant I. What must be true of the initial abstract value and the helper return fact for I to be sound? What should the verifier do if it cannot establish these conditions?

# 9. Reference execution: defining the meaning of a program

## 9.1 Why a reference interpreter matters

A compiler is difficult to evaluate if there is no executable reference semantics. The interpreter in `runtime.mjs` provides a direct implementation of Pulse's language, operating on the verified canonical program rather than the CTK representation. It is intended to be easy to inspect, not efficient. It maintains a private memory buffer, resolves named resources, evaluates scalar operations, and follows the specified edge and repeat semantics.

In addition to statically verified properties, the reference interpreter performs runtime checks on each memory access and tracks fuel. These extra checks make failures visible during testing. They are not inserted into every compiled load/store. The difference is valuable: if the static verifier erroneously accepts an invalid program, the interpreter should fail rather than silently access another region. In the compiled path the lowering depends on the static proof.

## 9.2 Memory and invocation state

The interpreter allocates `new ArrayBuffer(v.memoryBytes)`, which in this implementation is 65,536 zeroed bytes. It constructs a `DataView` for typed reads and writes, and `Float32Array` views for the host input and output. The helper `address` rechecks the named region, mode and integer element bound before converting an index into a byte address. `DataView.getFloat32` and `getUint32` take a little-endian flag set to `true`; the host views assume the typical little-endian platform used by the tests. A portable ABI would explicitly address host endianness if supporting a big-endian implementation of typed arrays.

Every callback copies 128 samples into the input region, clears output, sets fuel to the verified work bound, and invokes `process`. The persistent region is never reset by a callback. Afterward, the harness returns a copy of the output. `snapshot()` returns a copy of the allocated state bytes only, not the whole page. These copies are convenient for tests but not intended as the real-time worklet hot path.

## 9.3 Evaluating the SSA program

For each function call, the interpreter creates a map of formal parameters and a map of named blocks. Starting at entry, it reconstructs the local environment from the formals and passed block arguments. It evaluates ordinary operations in sequence. On a jump or conditional branch, it extracts the actual edge arguments before rebuilding the environment of the successor. On return, it returns a scalar or `undefined` for unit.

### Listing 9.1 — Effectful repeat in the reference interpreter

```javascript
else if (x.op === 'repeat') {
    y = get(x.init);
    const caps = x.captures.map(get);
    for (let i = 0; i < x.count; i++) {
        tick();
        y = invoke(x.fn, [i, y, ...caps]);
    }
}
```

The interpreter charges a tick for each ordinary instruction, each terminator, and each repeat iteration. The verifier's work formula accounts conservatively for these charges. An exhausted fuel counter throws an exception. The interpreter's tick count is not the same as the exact cost estimate: the estimate deliberately includes extra overhead for a repeat. The interpreter can therefore complete with fuel remaining.

The call graph's depth is bounded by the function limit and acyclicity, although interpreter allocations on every call are considerable relative to an audio callback. The JavaScript interpreter is a semantic reference and test tool. It should not be the default real-time implementation.

## 9.4 Running a program in two backends

The package's public standalone API is small: `verify`, `interpret`, `emitPortable`, `compilePortable`, `instantiate`, `PROFILE`, and `PulseError`. The following lab can be executed from `packages/pulse` using Node 22.

```javascript
import {
    verify, interpret, compilePortable, instantiate
} from './src/index.mjs';
import { movingAverage, wire } from './examples/programs.mjs';

const verified = verify(wire(movingAverage()));
const reference = interpret(verified);
const compiled = instantiate(verified, compilePortable(verified));

const block = new Float32Array(128).fill(1);
for (let k = 0; k < 3; k++) {
    const a = reference.process(block);
    const b = compiled.process(block);
    console.log(k, a[0], a[127], b[127]);
}
```

Expected output (the columns are zero-based callback, first interpreted sample, last interpreted sample, last Wasm sample):

```text
0 0.00390625 0.5 0.5
1 0.50390625 1 1
2 1 1 1
```

The test suite uses an independent numerical implementation as well, computing the running sum and circular buffer with direct JavaScript rather than invoking Pulse's interpreter. This reduces the risk that both compiler and interpreter agree on an incorrect reading of the source algorithm. It also compares the state byte snapshots over many callbacks.

## 9.5 Designing the semantic comparison

When comparing backends, decide what the observation is before choosing an assertion. The existing tests observe the returned output samples and the persistent state bytes at callback boundaries. The internal SSA names, Wasm locals, exact instruction sequence and interpreter fuel remaining are not language-level observations. Two backends may use different storage for temporaries while producing identical observable results.

Floating-point results complicate an otherwise simple equality relation. For the finite, carefully chosen moving-average inputs, the tests use deep equality rather than an arbitrary tolerance, and compare state snapshots exactly. A more general semantic test suite should distinguish these cases:

| Case | Comparison to investigate |
|---|---|
| Finite arithmetic | Exact binary32 values when specified operations agree |
| Positive and negative zero | Preserve sign where subsequent computation can observe it |
| NaN | Decide whether payload differences are observable or canonicalized |
| Infinity | Preserve sign and exceptional arithmetic behavior |
| Trap or fuel exhaustion | Compare failure policy, not merely output arrays |

A portable language definition should be explicit about NaN payload observability before using byte-for-byte state comparison as a general semantic equivalence test. Also distinguish the raw harness output from the worklet's clipped output: the latter is a host policy applied *after* the language computation, and is deliberately not used as the compiler oracle.

**Exercise 9.1.** Run the lab with two independently instantiated Wasm processors from the same compiled module. Give one processor a block of ones and the other a block of zeros. Explain why sharing a `WebAssembly.Module` is compatible with separate state.

# 10. A direct compiler to WebAssembly

## 10.1 Why keep an independent compiler?

`wasm.mjs` is an intentionally small direct emitter. It compiles verified Pulse without using CTK. This enabled executable testing when the upstream repository was unavailable. A second compiler is also useful for differential tests because it has different lowering machinery from the intended `mid` path. Both still share the language model and verifier, so agreement is not an independent proof of verifier soundness.

The emitter uses the WebAssembly binary format directly. It contains no text assembler dependency, no dynamically generated JavaScript, and no runtime compiler inside the audio callback. The browser or Node runtime validates and compiles the emitted bytes into a `WebAssembly.Module`.

## 10.2 Module construction and stack-machine code

WebAssembly organizes a module into sections, each with an ID, payload length and contents. The module starts with the four-byte magic and version bytes:

```text
00 61 73 6d 01 00 00 00
```

The reference emitter generates the type section (1), function section (3), memory section (5), export section (7) and code section (10). There is no import section, start function, table, global section or data segment. The memory declaration specifies both minimum and maximum as one page. The only exports are `process` and `memory`. Functions use Wasm `i32` for Pulse `u32` and `bool`, and Wasm `f32` for Pulse floats. The distinction between unsigned and signed operations is encoded in opcodes, e.g. `i32.lt_u`.

Binary vectors have length prefixes. The helper `U(n)` encodes unsigned LEB128, and `S(n)` encodes signed LEB128 for an i32 constant. For example, a nonnegative index of 127 uses one unsigned LEB128 byte, while 128 uses two (`80 01`). Float constants are encoded as four little-endian binary32 bytes. The actual emitter assembles ordinary JavaScript arrays of bytes and converts them to `Uint8Array` at the end.

### Listing 10.1 — Module assembly, excerpt from `wasm.mjs`

```javascript
return Uint8Array.from([
    0, 97, 115, 109, 1, 0, 0, 0,
    ...section(1, types),
    ...section(3, funcs),
    ...section(5, memory),
    ...section(7, exports),
    ...section(10, codes)
]);
```

Every Pulse value with a result, including block parameters, is assigned a Wasm local. Function parameters take the first local indices. A further compiler-generated unsigned local is reserved for the repeat counter. There is no attempt at register allocation, local coalescing or stackification in this reference backend. For `uadd`, it emits `local.get` for each operand, the `i32.add` opcode, and `local.set` for the result. This simple correspondence makes individual instructions easy to audit.

## 10.3 Address lowering

The emitter calculates the byte address using the service-owned layout. Its `addr` helper pushes the base and index, multiplies the index by four and adds the base. It emits a `f32.load` or `i32.load` for a read and the corresponding store for a write. The memory immediates specify alignment exponent two (four-byte alignment) and offset zero. Pulse's verifier has proved the element bounds and permission; the emitter does not insert a separate check for each logical region.

For `read history,k` with base 1,024, the schematic Wasm text is:

```wat
;; Not an actual dump; equivalent instruction sequence.
i32.const 1024
local.get $k
i32.const 4
i32.mul
i32.add
f32.load align=4 offset=0
local.set $old
```

A Wasm engine still validates the module and enforces its own linear-memory bounds. It does not know the distinction between history, input and output. A maliciously altered emitter could generate an in-page address that violates Pulse policy without triggering a Wasm trap. This is why the translation is trusted.

## 10.4 Translating a bounded repeat to Wasm

Pulse `repeat N,init,step(caps)` lowers to an ordinary structured Wasm loop. The compiler initializes the private iteration local to zero, copies the initial value to the result local, executes the helper with the index, accumulator and captures, stores the new accumulator, increments the counter, and branches back if the new count is less than N. The result local is also the accumulator local. Since counts are guaranteed positive, a loop whose body executes before its first test is semantically correct.

```wat
;; Equivalent structured control flow
local.set $acc           ;; after pushing init
i32.const 0
local.set $counter
loop $repeat
    local.get $counter
    local.get $acc
    local.get $capture
    call $step
    local.set $acc
    local.get $counter
    i32.const 1
    i32.add
    local.tee $counter
    i32.const 128
    i32.lt_u
    br_if $repeat
end
```

*Notation 10.1 — Conceptual WAT, not a byte-for-byte disassembly. The actual emitter initializes the counter before the accumulator; this does not affect the observable result.*

Nested repeats in Pulse occur through helper calls. The same generated local may be reused for multiple sequential repeats within a function, but distinct function activations have distinct locals. The call graph excludes recursion. No client value can refer to the hidden counter local.

## 10.5 Lowering acyclic CFGs without a dispatch loop

Wasm branch targets are structured labels rather than arbitrary basic-block addresses. A compiler for arbitrary CFGs usually needs a structurizer, and an irreducible graph can complicate the process. Pulse's forward-only block graph admits a very simple reference strategy.

Given topologically ordered blocks B0, B1, ..., Bn, the emitter opens n nested forward `block` labels before B0. Each label ends just before the corresponding later basic block. A branch to a later block exits the appropriate number of enclosing labels. For B0 jumping to B1, depth zero exits the innermost block; to B2, depth one exits the next block; and so on. An `if` introduces one extra enclosing label, so the emitter adds one to the branch depth for either arm. There are no backwards CFG edges to encode.

```text
block label_for_B3
  block label_for_B2
    block label_for_B1
      B0: branch to B1, B2, or B3
    end
    B1: branch forward
  end
  B2: branch forward
end
B3: return
```

*Figure 10.1 — Nested structured labels represent forward edges in topological order.*

For each edge, assign its argument values to the target block's parameter locals, then issue `br` to the calculated depth. Because IDs are unique and block-local except for formals, the target locals cannot be among the source operands on an acyclic edge. This makes ordinary sequential copies safe without resolving parallel-copy cycles. A language with general SSA cycles would need more machinery. Here, the source restriction benefits both verification and reference code generation.

The batch average exercises this lowering: its two branch arms lead to `complete` or `continue`; both jump to `finish` with a `u32` block argument. The reference backend's tests compare both control paths across multiple batches.

## 10.6 The generated artifacts

`examples/build.mjs` produces `.pulse.json`, `.report.json` and `.wasm` files for both examples. When run with `--ctk`, it uses the CTK backend and additionally writes `.pulse.txt` and `.mid.txt` graph dumps. Those additional artifacts require the unavailable workspace integration; only the independent emitter artifacts accompany this implementation.

The actual portable binary sizes are 327 bytes (moving average) and 411 bytes (batch average). These are useful sanity checks for the supplied program and emitter, not size guarantees for future implementations. The emitter uses many locals and does not optimize aggressively. CTK's stackification and local coalescing may yield different sizes; this has not been measured.

**Exercise 10.1.** Draw the nested forward Wasm labels for the `entry`, `complete`, `continue`, `finish` graph. Choose a valid topological ordering. Compute each forward branch depth, including the extra `if` label for the conditional arms. Compare your construction with `jump` in `src/wasm.mjs`.

# 11. The custom CTK IR and lowering to mid

## 11.1 Why the actual CTK path is separate

The intended research goal is not to maintain a second Wasm compiler. It is to integrate a closed, independently validated IR into CTK's existing compiler machinery. `ctk.mjs` is the adapter implementing that architecture. It imports the toolkit, the `Mid` IR and `typedParams`/`verifyMid`, and the `emitModule` and `encode` functions from `@go-go-golems/ctk-backend/wasm`. This chapter examines the actual adapter, with the explicit qualification that it has not been executed against the upstream checkout.

No existing CTK package was modified in the supplied patch. The extracted reusable helpers live inside `packages/pulse`. This is a deliberate first step: integrate and exercise the design, then refactor the shared code into CTK itself after seeing which abstractions hold up in a second language.

## 11.2 Constructing an independent toolkit IR

CTK's `tk.ir` begins with a minimal instruction set. A fragment adds reusable IR structure; `tk.frag.edges` adds blocks, block parameters and terminators. Pulse uses this existing fragment but defines its own ordinary operations. In the reconstructed graph, ordinary Pulse operations use the prefix `p.` to avoid conflating them with `mid` op names. `PulseType`, a toolkit side table, associates a value with its validated Pulse type. A fragment exposes it as `v.type`.

### Listing 11.1 — Custom CTK IR definition, excerpt

```javascript
export const PulseType = tk.attr('pulse.type', {
    follows: 'replace'
});
const typeMember = tk.fragment('pulse-type').op({
    get type() { return PulseType.get(this); }
});
export const Pulse = tk.ir('pulse').use(
    tk.frag.edges, typeMember
);
for (const [op, sig] of Object.entries(OPS))
    Pulse.op(`p.${op}`, {
        args: 2,
        type: sig[2],
        eval: ([a, b]) => evalOp(op, a, b)
    });
```

The definition uses the trusted `OPS` table and concrete evaluation functions already used by the wire model. Effectful reads, writes, calls and repeats declare effects and carry trusted evaluation callbacks. No such callback is transmitted by the client. The memory and invocation functions in the evaluation context are supplied by the trusted runtime. `p.repeat` is represented as one operation with a helper name, count, result type and value operands. It is not yet a cyclic CFG.

`tk.frag.edges` itself provides more infrastructure than the wire grammar accepts. For example, a fragment may make `switch` or `trap` available to a trusted builder. This is not a wire-language feature: the strict decoder cannot create those operations, and `buildPulse` only reconstructs permitted nodes. The security boundary is the canonical language, not the entire public toolkit builder API.

## 11.3 Importing a verified program into the graph

`buildPulse(v)` first calls `requireVerified(v)`. It constructs a new `Pulse.module()` and reconstructs every function using the toolkit's module builder. It creates the blocks, allocates and types their parameters, and then populates each block using an environment with the function formals and block parameters. Each ordinary wire node maps to a trusted builder operation; the terminators are rebuilt through the edges API. The builder's metadata is derived from verified signatures, not supplied by the wire object.

The function returns an inspection graph that can be printed or analyzed. It is important that the lowering does not accept an arbitrary such graph from a caller. `lowerToMid(v)` accepts the frozen verified object and builds a fresh graph internally. Otherwise an application could verify a program, mutate the graph and then lower a different program. This separation prevents that class of time-of-check/time-of-use API error in the intended entry point.

## 11.4 Reusing structural validation as a parameterized pass

The toolkit's existing `tk.std.verifySSA` checks SSA graph structure and definition dominance. The new `acyclicTypedSSA` wrapper composes it with reachable-DAG checks and typed block edges. It is independent of Pulse's arithmetic, region policy and operation names. Its optional `typeOf` function lets other IRs define type retrieval differently.

### Listing 11.2 — `ctk-validation.mjs` (reformatted)

```javascript
export function acyclicTypedSSA(tk, {
    name = 'acyclic-typed-ssa', typeOf = v => v.type
} = {}) {
    const cfg = tk.pass(`${name}-cfg`).run(fn => {
        const { rpo, retreating } = tk.std.depthFirst(fn);
        if (rpo.length !== fn.blocks.length || retreating.length)
            throw Error(`${name}: CFG must be a reachable DAG`);
        for (const b of fn.blocks) {
            for (const e of b.terminator.edges) {
                if (e.args.length !== e.block.params.length ||
                    e.args.some((a, i) =>
                        typeOf(a) !== typeOf(e.block.params[i])))
                    throw Error(`${name}: invalid block signature`);
            }
        }
    });
    return tk.seq(tk.std.verifySSA, cfg);
}
```

The implementation relies on the graph having well-formed block terminators and types from trusted construction. It does not itself verify every semantic rule of Pulse, nor is it a universal malicious-graph validator. This is exactly the boundary between reusable mechanisms and service-specific validation. A future integration could bring the wire structural checker and toolkit graph checker closer together, with a single canonical typed representation or a sound importer.

## 11.5 Lowering ordinary operations with provenance

`tk.lower(Pulse, Mid, 'pulse-to-mid')` builds a lowering table. CTK's lowerer maps source functions, blocks and values into a target module. For each source operation it receives the source value, a target builder, already lowered operands, and the block map. It tracks the source value as provenance for generated values. Pulse uses explicit lowering cases for ordinary operations and for edges, rather than relying on a generic fallback that was designed for older phi-style terminators.

Arithmetic maps directly through the trusted `MID_OP` table. For example:

| Pulse graph op | `mid` operation |
|---|---|
| `p.uadd` | `i32.add` |
| `p.and` | `i32.and` |
| `p.ult` | `i32.lt_u` |
| `p.fsub` | `f32.sub` |
| `p.fmul` | `f32.mul` |
| `p.feq` | `f32.eq` |

`u32` and `bool` lower to `i32`, while `f32` retains its type. `mid`'s floating-point constants are represented by IEEE bit patterns, so the adapter converts a Pulse float constant through `DataView` to unsigned 32-bit bits. This is a semantic representation change, not a different numerical constant. An unsigned constant becomes a signed JS i32 bit pattern with `| 0`, preserving the same 32 bits in the target.

The lowering cases for reads and writes use trusted region metadata, map the element type to the appropriate `mid` load/store mnemonic and generate `base + index*4`. The original wire has no byte offsets. The case does not need to reconstruct the source's index proof from the target addresses; it is correct if the verified bounds hold and the translation preserves the arithmetic.

```javascript
const addr = (b, r, i) => b['i32.add'](
    b['i32.const'](r.base),
    b['i32.mul'](i, b['i32.const'](4))
);
lowering.op('p.read', (v, b, [i]) => {
    const r = regions.get(v.attrs.region);
    return b[`${midType(r.type)}.load`](
        addr(b, r, i), { offset: 0, align: 2 });
});
```

*Listing 11.3 — Region projection into `mid` memory operations.*

## 11.6 Structural expansion of repeat

One source operation expands into a new header block and a new exit block in the target. The header has two block parameters: the i32 iteration counter and the typed accumulator. The exit has a result parameter. The lowering introduces a call to the helper, increments the index, and branches either back to the header or to the exit. The target builder is positioned at the exit so following source operations are appended there.

### Listing 11.4 — Actual `repeat` lowering in `ctk.mjs`

```javascript
lowering.op('p.repeat', (v, b, [init, ...caps]) => {
    const tag = serial++;
    const head = b.block(`$repeat${tag}`);
    const exit = b.block(`$end${tag}`);
    const ty = midType(v.attrs.ty);
    const [i, acc] = typedParams(b, head, ['i32', ty]);
    const [result] = typedParams(b, exit, [ty]);
    const zero = b['i32.const'](0);
    const one = b['i32.const'](1);
    const n = b['i32.const'](v.attrs.count);
    b.jump(head.to(zero, init));
    b.at(head);
    const next = b.call(i, acc, ...caps, {
        func: idx.get(v.attrs.fn), ty
    });
    const i1 = b['i32.add'](i, one);
    const more = b['i32.lt_u'](i1, n);
    b.br(more, head.to(i1, next), exit.to(next));
    b.at(exit);
    return result;
});
```

This is the key lowering: a trusted compiler constructs a cyclic target graph from a source that has no CFG cycles. The source's termination proof is a consequence of explicit bounded semantics; the target loop uses generated control flow implementing it. The verifier does not have to rediscover a ranking function in hostile `mid` code. The generated index cannot be modified by a client callback except as a value passed to the helper. It increases by one and remains below the positive constant N <= 1,024, so the increment cannot wrap.

```text
          existing block
                 |
            (0, init)
                 v
            head(i,acc) <------+
                 |             |
          call step(i,acc)     |
          next_i = i+1         |
                 |             |
          next_i < N ? --yes---+
                 |
                 no
                 v
            exit(result)
                 |
          rest of source block
```

*Figure 11.1 — Generated loop with typed block parameters. The cycle exists only in trusted target code.*

The graph code relies on the upstream lowering implementation supporting an insertion-point change within a case, and on preserving correct provenance across generated blocks. That integration remains an explicit test obligation. A future toolkit refactor might expose a dedicated multi-block lowering API to formalize this use case.

## 11.7 Building the target ABI and running the backend

`shellFor(v)` constructs the target's Wasm module description, including all function types and indices, a one-page memory declaration and the exact exports. The shell has no imports, tables, globals, elements, data segments or start function. The adapter creates corresponding trusted `mid` metadata (`fnNames`, `funcTypes`, `types`, import count, globals, tables, tags) and function index/signature metadata. The shell and the IR must agree on function types and indices.

The final stage is intentionally small:

```javascript
export function compileCTK(v) {
    const { ir, shell, source } = lowerToMid(v);
    const emitted = emitModule(shell, ir.clone());
    const bytes = encode(emitted.module);
    const module = markCompiled(v, new WebAssembly.Module(bytes));
    return { bytes, module, source, mid: ir, emitted };
}
```

*Listing 11.5 — Compilation entry point in `ctk.mjs`.*

`lowerToMid` applies `tk.std.verifySSA` and `verifyMid` before returning. The backend internally legalizes and transforms the graph, so a clone is supplied to keep the lowered IR available for inspection. The backend's inspected API includes legalization, CFG preparation, reducibility handling, critical-edge splitting, stackification, local assignment, structurization and byte emission. These are precisely the compiler capabilities the architecture intends to reuse.

The optional `mid` optimization pipeline is deliberately not invoked by the prototype. Adding it would require additional semantic testing and consideration of facts, trapping behavior and effects. Structural checks such as `verifyMid` are important for catching incorrect compiler output but do not prove preservation of the source language's region authority. An optimizer bug could invalidate a verified property. To claim end-to-end assurance, a system would need a verified translation chain, translation validation, runtime guards, or an independent isolation boundary appropriate to the risk.

## 11.8 A checklist for testing the unexecuted integration

The existing adapter should be tested inside the pinned workspace before expanding its feature set. Begin with the minimal no-op module, then the gain lab, followed by moving and batch averages. These progressively exercise module metadata, calls and generated loops, region addressing, and forward branches with block parameters. Inspect the source and target graph dumps at each stage. A particularly useful test is one source block containing two repeats followed by a branch; this stresses the builder's insertion point and the mapping from source block to target continuation.

The following failures would reveal distinct integration bugs, even if the wire verifier is correct:

| Symptom | Likely obligation to inspect |
|---|---|
| No target value for a source operand | Value mapping and lowering order |
| Use before definition in target graph | Insertion point, generated block parameters and dominance |
| Incorrect helper return type | Function and call metadata, type projection |
| Bad Wasm branch or local index | CFG structurization and local assignment |
| Valid Wasm, wrong audio | Semantic translation, memory layout, calls and edge copies |
| Matching output but wrong history | Preservation of persistent effects, not just returned values |

The final two failure modes are why a backend's structural validation is insufficient as the only test oracle. Include state snapshots and future callbacks, since corruption that is not observable in one block can affect the next. Also confirm that an invalid wire program is rejected *before* constructing a CTK graph. The proposed test sequence is additional work, not a report that these cases have already been exercised.

**Exercise 11.1.** Extend Pulse hypothetically with a new `repeat0` that permits count zero. Design the target CFG so the helper is not called when N is zero. Identify changes required in decoding, abstract interpretation, cost analysis, the interpreter and both compilers. Why is changing only the CTK lowering insufficient?

# 12. The browser service: Worker, broker and AudioWorklet

## 12.1 Mapping OS concepts onto browser mechanisms

The browser provides useful approximations to an operating-system design: Web Workers are independently scheduled execution contexts, message ports support asynchronous transfer, and Wasm instances have private linear memories. An AudioWorklet executes in the Web Audio rendering environment. These are not equivalent to seL4 address spaces, capability slots, synchronous IPC or scheduling contexts. In particular, a same-origin JavaScript application should not be assumed to be isolated merely because it uses different Worker objects.

The prototype has three roles: the UI/broker, the compiler Worker and the rendering worklet. The UI owns the processor selection and the trusted installation flow. The Worker is the service's control-plane compiler. The worklet is the data-plane host. The default browser Worker uses `compilePortable`; a separate entry can use `installCTK` when bundled with workspace dependencies.

```text
 Main thread / trusted broker         Compiler Worker
 +-----------------------+          +--------------------+
 | editable JSON / UI    | install  | decode + verify    |
 | request generation id | -------> | compile to Wasm    |
 | report and status     | <------- | report + Module    |
 +-----------+-----------+          +--------------------+
             |
             | trusted Module (structured clone)
             v
 +-------------------------------------------------------+
 | AudioWorklet                                          |
 | fixed private memory | input view | output view        |
 | 128 samples -> process() -> finite, clipped samples    |
 +-------------------------------------------------------+
```

*Figure 12.1 — Compilation happens off the rendering path. The broker must control the worklet's install authority.*

## 12.2 Control-plane protocol and stale results

The standalone worker receives `{type:'install', id, wire}`. It ignores messages not matching the expected install shape, verifies the wire string, and compiles to Wasm. If successful, it returns `{type:'installed', id, module, report}`. A failure returns `{type:'rejected', id, error}`. The report includes the verified state/work counts, analysis steps, access ranges and emitted binary length. The CTK worker additionally includes printed Pulse and mid graphs. The reference worker calls the emitter again to report the byte length; this is redundant installation-time work, not per-callback work.

The UI increments a request generation ID whenever the selected example changes or the user edits JSON. It ignores worker responses whose IDs no longer match the current generation, so a result for an old input cannot accidentally become the installed module for a new source. This is an ordinary consistency feature, not authentication. A more robust broker must control the origins and endpoints of messages, enforce installation quotas and manage cancellation.

A `WebAssembly.Module` is a compiled representation that can be structured-cloned. It does not contain a live processor's state; instantiating it creates a new memory. `WeakSet` and `WeakMap` provenance are realm-local, so the structured-cloned module cannot carry the local proof token as a security credential. A trusted broker can nevertheless pass the result it received from its own private compiler worker directly into the worklet. An untrusted client must not be permitted to substitute an arbitrary Wasm module.

## 12.3 Installation in the worklet

The worklet validates that the object is a `WebAssembly.Module` with no imports. It creates an instance with an empty import object, checks that memory is one page and `process` is a function, and constructs views at byte offsets zero and 512, each of length 128. It reports `ready` or `error`. The demo passes the module via `processorOptions` when constructing `AudioWorkletNode`; a message-based install path also exists. The host sends only trusted compiled modules; the superficial shape checks are not an independent Pulse verifier. They would not establish the safety of an arbitrary Wasm module with a malicious start function, an infinite loop or a store into the wrong logical region.

Compilation happens before playback. Instantiation and audio-graph setup still require care: compiling on a Worker is not a guarantee that installing or swapping a module in an active worklet cannot glitch. The example waits for the worklet's ready message before connecting and starting the oscillator. It uses a quiet gain of 0.08 downstream and does not require microphone access.

## 12.4 The hot path

The worklet stores typed arrays created at installation, avoiding per-block typed-array allocation in normal processing. It accepts a single mono output and expects 128 frames. If no input is connected, it fills the input with zeros. If the kernel is unavailable or a block size is unsupported, it clears the output and returns. The callback copies samples into Wasm memory, clears output, invokes the compiled function and copies sanitized samples into the browser's output buffer.

### Listing 12.1 — Core of `processor.worklet.mjs`

```javascript
if (src)
    k.input.set(src);
else
    k.input.fill(0);
k.output.fill(0);
try {
    k.run();
    for (let i = 0; i < 128; i++) {
        const v = k.output[i];
        dst[i] = Number.isFinite(v)
            ? Math.max(-1, Math.min(1, v)) : 0;
    }
} catch {
    this.kernel = null;
    dst.fill(0);
    this.port.postMessage({
        type: 'error', error: 'processor trapped'
    });
}
```

The complete method first checks `dst`, the kernel and buffer lengths. It returns `true` to keep the processor alive. It mutes each non-finite sample and clips finite output to [-1,1]. In case of a trap it disables the current instance and outputs silence for that callback. This policy is a protective demonstration convention; it cannot preempt an arbitrary infinite Wasm loop. Bounded execution must be established before the module reaches the worklet. The browser's Web Audio quantum is commonly 128 frames, but code should not assume that every future environment always provides that quantum; this prototype deliberately mutes unsupported lengths rather than mishandling them.

## 12.5 Real-time resource accounting

At 48 kHz, a 128-frame block period is about 2.67 ms. The policy limit of 20,000 abstract work units is not a proof that an accepted processor can meet that deadline. Native code generation, call overhead, tiering, cache misses, memory contention and scheduling all affect runtime. Even a measured worst observation from a finite benchmark is not a verified worst-case bound. To host many processors, the service would need a graph-level admission policy and a budget for mixing, copy operations and its own overhead.

A future seL4 implementation can combine software proof of bounded work with hardware-enforced protection domains, dedicated or donated scheduling contexts where appropriate, and explicit service capabilities. MCS scheduling budgets can limit CPU use by threads but do not automatically recover a shared service if an in-process extension monopolizes it while holding resources. The operating-system design would need a fault containment and deadline failure strategy, not just an abstract instruction counter. None of that is implemented in the browser prototype.

**Exercise 12.1.** Suppose a client can send arbitrary messages directly to the worklet's port. Explain why checking `WebAssembly.Module.imports(module).length === 0` does not protect region authority or guarantee termination. Design a control-plane ownership scheme that prevents the bypass.

# 13. Testing, reproduction and an experimental lab

## 13.1 Running the supplied artifacts

The standalone code is ECMAScript modules and needs no dependency installation. Extract the supplied source archive into a fresh working directory, then run the tests and generate example files:

```sh
unzip pulse-ctk-experiment.zip
cd packages/pulse
npm test
npm run demo
```

The `npm test` script runs `node --test test/pulse.test.mjs`. `npm run demo` invokes `examples/build.mjs`, writing to `examples/generated` by default. It accepts an alternate output directory. The checked-in example files and the generated output can be compared with your own run.

Expected example-generator summary:

```text
moving-average: 2060 work units, 1032 state bytes, 327 Wasm bytes
batch-average: 3332 work units, 12 state bytes, 411 Wasm bytes
```

These are the reference-backend figures from the supplied reports. The actual timing lines of Node's test runner vary. In the authoring environment the standalone suite passed all 20 tests twice across the implementation and this textbook's verification run. The upstream CTK tests and browser selftest have different status; do not confuse a standalone pass with their execution.

## 13.2 Test design and what each test establishes

The tests are intentionally layered. They check accepted-program behavior, reject malformed or unauthorized programs, and exercise the boundary between worker and host. A static verifier needs particularly strong negative tests because a false acceptance is a potential safety failure whereas a false rejection is a usability problem.

| Test group | What the existing suite checks |
|---|---|
| Report | Known work/state totals and proven ranges; valid Wasm |
| Moving-average differential | 64 blocks (8,192 samples), independent f32 algorithm, interpreter and Wasm outputs/state |
| Batch boundaries | Held averages at exact fourth/eighth callback endings, both branch paths, snapshots |
| Instance and output behavior | Separate instance state; a no-write callback returns zero |
| Decoder | Shape, byte limit, version, non-finite constants and forbidden ops |
| Authority | Forbidden input writes, output reads, unknown/reserved regions |
| Bounds | Unknown indices, incorrect masks, off-by-one, wraparound |
| Dataflow | Guard refinement through a block parameter |
| SSA and signatures | Duplicate or non-local names, undefined IDs, types and edge arity |
| Graph validity | Cycles in CFG and reference graph; unreachable code |
| Repeat | Accumulator must not inherit only initial value; nested cost multiplication |
| Calls | Analyze every call site, even repeated calls to same helper |
| Provenance | Reject forged/mutable verified values and mismatched compiled modules |
| Worker | Reject malformed request, accept valid one, clone Wasm module into receiving realm |
| Abstract transfer sampling | Deterministic sampling of unsigned interval containment including overflow |

For the main differential test, the input signal contains two sinusoids with different angular frequencies and amplitudes. The independent oracle uses a `Float32Array` history, a wrapping cursor and `Math.fround` on the delta and running sum. This is stronger than testing one constant waveform, but it is still a finite example. Both backends might contain a shared semantic error. The state snapshots are compared byte-for-byte for this input. For arbitrary NaNs, exact payload bits need not be portable across engines; a future differential test should define equality carefully.

The interval containment test samples all ten unsigned operations using 1,500 pairs of ranges and four concrete operand pairs per operation. This gives 60,000 sampled transfer checks. It deliberately includes near-wrap ranges and some constants. It is not an exhaustive bit-vector proof. Stronger follow-up work might encode the soundness obligation in an SMT solver, prove it for bit-vectors, or use a small-width exhaustive model as another test oracle.

## 13.3 Lab A: inspect a real verification result

Create `lab.mjs` in `packages/pulse`:

```javascript
import { verify, emitPortable } from './src/index.mjs';
import { movingAverage, wire } from './examples/programs.mjs';

const v = verify(wire(movingAverage()));
console.log(v.work, v.stateBytes, v.analysisSteps);
console.table(v.regions);
console.table(v.accesses);
console.log('bytes', emitPortable(v).length);
```

Run `node lab.mjs`. Observe how the report distinguishes physical state allocation and abstract access bounds. `v.orders` contains topological block orders. Try printing `v.program` and compare it with the original builder output. The verifier has canonicalized and frozen the representation. The report fields are evidence produced by the service, not facts the client can include in the JSON.

## 13.4 Lab B: modify a valid program and observe rejection

Start from a known valid moving-average program, and replace the `old` history read's index with the raw cursor formal. The formal has an unknown unsigned range, while history has length 256. Then try the original mask, a mask of 511, or a literal index equal to the length.

```javascript
import { verify } from './src/index.mjs';
import { movingAverage, wire } from './examples/programs.mjs';

const bad = movingAverage();
const step = bad.functions.find(f => f.name === 'step');
step.blocks[0].ops.find(x => x.id === 'old').index = 'cursor';
try {
    verify(wire(bad));
    console.error('unexpected acceptance');
} catch (e) {
    console.log(e.stage, e.message);
}
```

Expected diagnostic:

```text
bounds bounds: step/entry: read history[0..4294967295] outside [0,256)
```

This test rejects without generating Wasm. Now append a field `nontrap:true` to a known-valid `read` node. The error moves earlier to the decoder. The goal is to observe validation stages rather than infer success from runtime traps.

## 13.5 Lab C: create an entirely new processor

Use the builder API to implement gain by two. This is a complete client program construction, not a modification of the verifier. It uses the existing binary operation table, one constant and the input/output regions.

```javascript
import {
    c, p, op, read, write, repeat, ret,
    block, fn, moduleOf, wire
} from './examples/programs.mjs';
import {
    verify, compilePortable, instantiate
} from './src/index.mjs';

const program = moduleOf([], fn('process', [], 'unit',
    block('entry', [], [
        c('z', 'u32', 0),
        repeat('unused', 128, 'z', 'step')
    ], ret())), fn('step', [p('i','u32'), p('acc','u32')], 'u32',
    block('entry', [], [
        c('gain','f32',2),
        read('x','input','i'),
        op('fmul','y','x','gain'),
        write('output','i','y')
    ], ret('acc'))));

const v = verify(wire(program));
const r = instantiate(v, compilePortable(v));
console.log(v.work, v.stateBytes);
console.log(r.process(new Float32Array(128).fill(0.25))[127]);
```

There is no private persistent state. The helper costs five units, and the process costs `1 + (2+128*(4+5)) + 1 = 1,156`. The last output is 0.5. Change the repeat count to 129: the verifier then sees input and output index range `[0,128]` and rejects. Change the gain to 0.1: the algorithm changes, but its type and memory proofs remain the same.

## 13.6 Lab D: integrate with compiler-toolkit

Use a normal environment with network access and Node >=22.18. From a directory containing the supplied patch:

```sh
git clone https://github.com/go-go-golems/compiler-toolkit.git
cd compiler-toolkit
git checkout 3d992083636851c43c436425178d47c0ee950d98
git apply /absolute/path/to/pulse-ctk.patch
npm install
npm test -w @go-go-golems/ctk-pulse
npm run test:ctk -w @go-go-golems/ctk-pulse
```

Alternatively, copy the supplied `packages/pulse` directory into the checkout instead of applying the patch. Upstream's root package declares workspaces over `packages/*`, so a new package is discoverable. In the supplied environment Git cloning failed because GitHub could not be resolved. The CTK test command failed before tests could execute, with `ERR_MODULE_NOT_FOUND` for `@go-go-golems/compiler-toolkit`. Do not report those tests as passing. If the pinned commit is unavailable in a future checkout, inspect the upstream API differences before using a different version.

The CTK tests are designed to assert that the source graph has the custom Pulse IR, apply SSA verification, confirm that lowering produces `mid` with calls, check Wasm validity and lack of imports, and compare 64 blocks of output and state against the reference interpreter for both examples. A third test rejects an invalid history index before CTK construction. These are planned integration assertions, not executed results.

Once those tests pass, generate CTK artifacts:

```sh
cd packages/pulse
node --conditions=ctk-source examples/build.mjs --ctk /tmp/pulse-ctk-out
```

The output includes graph dumps, providing the basis of a before/after compiler inspector. Run the integration suite also with `TK_CHECKS=1` to exercise CTK's internal consistency checks. Investigate any failure before enabling the backend in the browser. In particular, examine graph insertion points across multi-block lowering, typed block arguments, function metadata and preservation of source provenance.

## 13.7 Lab E: browser playback and offline rendering

From `packages/pulse`, serve the files on localhost:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/browser/`. Select an example, validate and compile the JSON, then play the oscillator through the processor. The browser demo defaults to the independent reference emitter. `browser/selftest.html` provides an offline audio rendering selftest. Browser navigation in the authoring environment failed with `ERR_BLOCKED_BY_ADMINISTRATOR`, so this selftest has not been executed there. The Node worker transfer test does not substitute for an actual Web Audio test.

To enable the CTK path after the integration suite passes, bundle its worker inside the workspace:

```sh
npx esbuild browser/compiler-ctk.worker.mjs --bundle \
  --platform=browser --conditions=ctk-source --format=esm \
  --outfile=browser/compiler-ctk.bundle.mjs
```

Then open the same demo with `?ctk=1`. The optional esbuild step has not been run in the authoring environment. The CTK Wasm-specific backend exports are designed to avoid native Node APIs, but the complete browser bundle still needs to be checked. The demo should be treated as experimental software served locally, not exposed as an untrusted multi-tenant Internet service.

# 14. Toward a reusable verification framework

## 14.1 Extract semantic components, not a common opcode namespace

A more mature CTK could expose independent semantic components: concrete operations, type signatures, abstract domains, transfer functions, effect descriptions, cost algebras and lowering adapters. Different IRs could opt into individual fragments and supply their own policies. The current `analysis.mjs` is an early version of this design: its graph traversal and interval operations import only the unsigned arithmetic semantics, not Pulse or mid. `ctk-validation.mjs` similarly takes the toolkit and type accessor as parameters.

A possible refactoring target is the following. This is a proposal, not a present API or a change already made to upstream CTK.

```typescript
interface AbstractDomain<A> {
    top(type: Type): A;
    join(x: A, y: A): A;
    contains(x: A, y: A): boolean;
}
interface OpSemantics<A> {
    typeRule(op: Op, operands: Type[]): Type | undefined;
    eval(op: Op, values: Value[], context: Context): Value;
    transfer(op: Op, operands: A[], context: AnalysisContext): A;
    effects(op: Op, context: AnalysisContext): EffectSet;
    work(op: Op, context: AnalysisContext): bigint;
}
```

The details of these interfaces should follow the implementation experience rather than precede it. Some operations may have no result, some have multiple results, and some have control regions rather than just value operands. A type rule should not automatically grant an effect. An abstract interpreter needs transfer rules for edges and calls as well as ordinary operations. Cost bounds may depend on types and negotiated service parameters. A useful API should handle these concerns without requiring that each service use the same opcode set.

From a PL perspective, one syntax admits several interpretations: concrete evaluation, abstract evaluation, typing, effect inference and compilation. Their relationship is the interesting mathematical problem. Concrete and abstract semantics should satisfy a soundness relation. Lowering should preserve observations (including state and allowed effects), not just produce a well-typed program. Resource interpretations may form an algebra of sequential composition and worst-case branching. In a future framework, proof obligations should be explicit when installing a new reusable operator.

## 14.2 A second IR: filesystem event aggregation

To test whether the shared machinery is genuinely reusable, implement a second, independently designed service language rather than a larger Pulse audio profile. A filesystem service might invoke `on_event` on a fixed read-only event record and allow private arrays of unsigned counters. It might use a `u64` domain for byte totals or explicit saturating counters. Its state should be initialized and scoped to a monitoring capability; input records must already be filtered to those the subscriber is authorized to observe.

The source computation can be ordinary general arithmetic:

```text
# Proposed filesystem IR, not implemented.
state reads: u64[1]
state buckets: u64[64]
fn on_event() -> unit:
    kind = event.get operation
    cond = eq kind, READ
    br cond, record(), done()
record:
    latency = event.get latency_ns
    k = ilog2(max(latency,1))
    counter.add reads, 0, 1
    counter.add buckets, k, 1
    jump done()
done:
    ret
```

The region and bounded iteration abstractions might be reused, but the event schema, `ilog2`, saturating counter semantics and authority policy belong to the filesystem language. The service can prove `k` in [0,63] for a positive u64 argument, and then prove the histogram index valid. This does not require the host to understand what a histogram is. A different filesystem query language may need resumable iteration over an unbounded directory tree; it can share graph and abstract-domain machinery while *not* sharing Pulse's positive static repeat rule. Bounds can be imposed on each resume slice, output quota and state memory rather than total traversal length.

This is a more meaningful test of reusability than adding another audio primitive. It forces the separation of numeric semantics, type and effect checks, resource contracts, execution backends and the service-specific model.

## 14.3 Improving the expressive envelope of Pulse

A production-oriented research branch could add a runtime-checked region access for indices not statically provable. For example, an operation `read_or_zero region,i` could return zero for out-of-range `i` rather than trap. This expands expressivity without making the static interval domain more complex, at the cost of an explicit runtime guard. The semantics must be specified for `u32` and `f32` independently and the lowerer must not optimize the guard away unless justified. If a store is out of range, define whether it is ignored or signals an error; do not reuse the read behavior blindly.

A more precise repeat may accept a dynamic count bounded by a service constant. It needs a verified count bound or a runtime clamp/check; if zero is allowed, the semantics must include the zero case and abstract result must cover the initial accumulator. A typed `fold` carrying multiple values would reduce the need for persistent reads/writes in examples such as the batch mean. But multi-value calls, type checking, local assignment and backend conventions must then be handled consistently.

SIMD would be valuable for gain, mixing and independent FIR operations. Add an explicit vector type and load/store operations with lane-count-aware index checks. A load of eight `f32` elements requires proving `i+7 < L` without wrapping, rather than merely `i<L`. The abstract cost should account for vector operations and target-specific legalization. The moving average has a dependency across consecutive samples, so naive vectorization over time does not automatically preserve the algorithm. Parallel channels or a different prefix-sum formulation may be more suitable.

Parameter automation could be represented by read-only per-callback snapshots or fixed-size control arrays. A telemetry effect might write into a bounded host-drained mailbox. These are new authority surfaces. The corresponding quota, lifetime, rate and overflow policy should be explicit in the IR and the service environment, not hidden in an arbitrary callback into JavaScript.

## 14.4 Security review before performance work

The architecture removes many classes of bugs by construction, but the trusted computing base still includes the decoder, verifier, reference or CTK compiler, Wasm engine, service binding logic and the host runtime. The current design does not implement cryptographic code signing, inter-client revocation, privilege attenuation, real-time scheduling, side-channel isolation, or a multi-client graph manager. The static verifier's tests sample correctness; they do not constitute a formal proof. The browser has no hard real-time guarantee. The upstream CTK path is still untested.

An effective next engineering sequence would be: run the real CTK integration suite, fix all mismatches, test the browser worklet and build, fuzz the decoder and verifier, test abstract transfer functions more exhaustively, inspect the binary for expected ABI properties, and benchmark against the reference and conventional audio paths. If security is the aim, prefer checked or proved transfer functions and explicit compiler invariants over an ever larger collection of heuristic validations. A native seL4 path would have further proof obligations about physical memory, code generation, cache coherence, scheduling and fault containment. A separate hardware protection domain for extensions may offer a useful defense even when code is statically checked.

## 14.5 Conclusion

Pulse illustrates a concrete compromise: define the smallest service-specific computational language that still expresses useful algorithms, check that language directly, and reuse a general compiler only after crossing the validation boundary. The moving average and batch mean are not built-in service operations. They are user computation over typed, bounded data and state. Their semantics, safety arguments, compiled behavior and tests can all be understood within a relatively small implementation.

The point is not that all services should use Pulse. It is that a toolkit can amortize the engineering of IR construction, graph algorithms, abstract interpretation, lowering and code generation while leaving each service's accepted language and authority policy explicit. That is the architectural principle this experiment is meant to explore.

# Appendix A. Selected exercise solutions

**2.1 — Compiler facts.** A client-provided `inbounds` claim is not authority to remove a guard. It must be derived from verified facts or supplied as part of a certificate whose proof is checked independently. A proof-producing client can help reduce verifier work, but proof checking must establish the exact precondition relied on by the lowering. The prototype simply refuses extra fields.

**3.1 — Gain.** A `process` function creates a dummy u32 accumulator and uses `repeat 128` with a step that loads input at i, multiplies by constant f32 two, and stores output at i. Lab C provides the executable builder version. The algorithm is expressed with general arithmetic and the standard region access operations.

**4.1 — CFG.** `entry, inside, done` is a topological order; reverse order is `done, inside, entry`. Adding `done -> entry` creates a backedge detected by DFS when it encounters a node already on the stack. Compiler-generated loops are allowed because target code is not the accepted source language; the lowering is obligated to implement a source operation with already bounded semantics.

**5.1 — Window.** W=128 uses mask 127 and state 4 x 128 + 8 = 520 bytes. W=512 uses mask 511 and state 2,056 bytes. Neither changes the number of Pulse operations because the helper uses constant-time incremental work. W=1024 requires 4,104 state bytes, exceeding 4,096. A power-of-two window is a mathematical requirement of this algorithm's bit-mask wrapping, not a general language safety condition. A maximum repeat count is a language/profile condition, while the total memory cap is an installation policy.

**6.1 — Batch.** If the batch size is a multiple of 128 and all batches begin on callback boundaries, the service can sum the callback with an accumulator and update state once. However, the held output must change at the final sample of the completion block. If the batch size is not a multiple of callback length, the completion may occur in the middle of a callback. The program must process the prefix to the boundary, publish, and continue with the remainder; blindly aggregating whole blocks changes the result timing.

**7.1 — Bad history.** A 64-element state array with a 255 mask is a valid declaration and type, but the interval `[0,255]` does not fit in `[0,64)`. The `bounds` stage rejects. A read of `output` fails earlier at `authority`, independent of index precision.

**8.1 — Wraparound.** The maximum sum can exceed U, so the abstract addition returns top. AND with 63 produces `[0,63]`. A length of 64 suffices. This example demonstrates a lost precision that is recovered by a bitwise operation.

**8.2 — Work.** Total cost = 8 + 2 + N(4+15) = 10+19N. The work cap alone gives floor((20000-10)/19)=1052. The repeat-count cap is 1024, so the allowed maximum is 1024. Its total abstract cost is 19,466.

**8.3 — Invariant.** Require the initial abstract accumulator to be contained in I. Analyze the step under index `[0,N-1]`, accumulator I and captured facts; require its returned abstract value to be contained in I, with all memory obligations satisfied. Then induction establishes I for every iteration. The verifier must reject or use another sound rule (such as top plus runtime checks) if containment cannot be shown. It must not simply trust the client's proposed invariant.

**9.1 — Instances.** A compiled Wasm module is immutable executable code and declarations. Each instance creates its own defined memory. Reusing the module does not share that memory when it is privately defined and not imported. The two processors should have different state snapshots after different inputs.

**10.1 — Forward labels.** Choose order `entry, complete, continue, finish`. From entry, depths to `complete` and `continue` are respectively 0 and 1 before accounting for the `if`; the actual conditional arm depths are 1 and 2. From `complete` to `finish`, depth is 1; from `continue` to `finish`, depth is 0. A valid alternative ordering exchanges the middle two blocks and changes branch depths correspondingly.

**11.1 — Zero repeats.** Add count zero to the decoder and make the target test before entering the loop, or generate a direct copy of init for statically zero count. The reference emitter must do likewise. The interpreter's `for` already permits zero iterations. If the analysis evaluates the helper for zero counts, that is conservative but may be unnecessarily restrictive; the return value must at least include init when zero iterations are possible. The cost formula should charge only setup for zero, and the reference graph rules must still define whether the never-invoked helper is structurally reachable.

**12.1 — Worklet authority.** An import-free module may still have arbitrary loops and accesses within its memory. Module import count and one-page shape are not a semantic safety proof. The trusted service owns the install endpoint; clients get a request-only endpoint accepting wire Pulse text. Only the compiler's successful result is routed to a worklet instance. Do not share that port or allow arbitrary JavaScript in the broker's realm.

# Appendix B. Quick reference and research reading

## B.1 Public API and source reading order

Read `examples/programs.mjs` and the generated reports first, then `model.mjs`, `verify.mjs`, `analysis.mjs`, `u32.mjs`, `runtime.mjs`, `wasm.mjs`, and finally `ctk.mjs` and `ctk-validation.mjs`. The browser files show how the verified result becomes a service installation; the tests clarify which invariants are intentionally enforced. In a real upstream checkout, inspect the toolkit's `src/frag.ts`, `src/std/passes.ts`, `src/std/graph.ts` and `src/lower.ts`, the mid IR/verification modules, and the Wasm pipeline implementation.

| API | Contract |
|---|---|
| `verify(text)` | Accept wire string; return frozen branded module and derived report, or throw `PulseError` |
| `interpret(v)` | Return checked interpreter instance with `process` and `snapshot` |
| `emitPortable(v)` | Emit Wasm bytes from a verified result |
| `compilePortable(v)` | Compile portable bytes and record local provenance |
| `instantiate(v,module)` | Require matching local provenance; instantiate and expose host harness |
| `buildPulse(v)` | Build an independent CTK Pulse graph (CTK adapter) |
| `lowerToMid(v)` | Rebuild verified graph and return `{ir,shell,source}` |
| `compileCTK(v)` | Intended CTK-to-Wasm path, returning bytes, module and graph artifacts |
| `installCTK(wire)` | Verify text then compile via CTK |

Local provenance is not a security credential across processes. Installation must be bound to a trusted endpoint and resource policy. CTK adapter functions are exported from the `./ctk` package entry rather than the standalone entry.

## B.2 Suggested primary references

The implementation itself is the primary source of this book. These external references are useful for understanding the surrounding research; they are not claims of additional executed integration tests.

- [compiler-toolkit repository](https://github.com/go-go-golems/compiler-toolkit), intended snapshot `3d992083636851c43c436425178d47c0ee950d98`. In particular, the toolkit's fragments, graph analyses, SSA verifier and lowering engine; `packages/mid/src/ir.ts`, `verify.ts`, `numeric.ts`, `opt/ranges.ts`; and `packages/backend/src/wasm/pipeline.ts`.
- [Linux kernel BPF verifier documentation](https://docs.kernel.org/bpf/verifier.html). The reference point for path-sensitive register tracking, pointer types, bounds and state pruning.
- [WebAssembly core specification](https://webassembly.github.io/spec/core/). The meaning of typed stack instructions, structured control flow, linear memory and module validation.
- [Web Audio API specification](https://webaudio.github.io/web-audio-api/). Audio processing, AudioWorklet and rendering semantics.
- [seL4 documentation](https://docs.sel4.systems/). Capabilities, protection domains, IPC and scheduling as the long-term operating-system context.
- Patrick Cousot and Radhia Cousot, *Abstract Interpretation: A Unified Lattice Model for Static Analysis of Programs by Construction or Approximation of Fixpoints* (POPL 1977). The conceptual foundation for sound abstract domains and transfer functions.
- Ron Cytron et al., *Efficiently Computing Static Single Assignment Form and the Control Dependence Graph* (ACM TOPLAS, 1991). Classic SSA construction and control-dependence work.
- [MLIR documentation](https://mlir.llvm.org/). A different compiler ecosystem illustrating reusable infrastructure and multiple dialects with progressive lowering.

## B.3 Glossary

| Term | Meaning in this book |
|---|---|
| Abstract interpretation | Computing sound approximations of runtime values or behaviors |
| Abstract work | Structural cost bound in Pulse units, not physical time |
| Authority | Permission to access an object or perform an effect |
| Block argument | Value supplied by a predecessor edge to a successor parameter |
| CFG | Control-flow graph of blocks and edges |
| CTK | go-go-golems/compiler-toolkit |
| DAG | Directed acyclic graph |
| Effect | Observable interaction such as a region write or call |
| IR | Intermediate representation with defined syntax and semantics |
| Lowering | Translation into another representation closer to execution |
| Provenance | Association between derived code or objects and their origins |
| Region | Named typed finite memory object with fixed permission |
| SSA | Static single assignment |
| Top | Abstract element representing every possible value of a type |
| TCB | Trusted computing base on which a safety property depends |
| WCET | Worst-case execution time |
| Wire format | Serialized, versioned data accepted at an IPC boundary |

**End of textbook.** The supplied code remains an experimental implementation. The most important uncompleted verification task is exercising the actual CTK and AudioWorklet integration; the standalone reference path provides a working foundation, not evidence that those integrations already pass.
