---
Title: Compiling typed TypeScript regions to Wasm alongside dynamic React code
Ticket: PATCHOS-040
Status: active
Topics:
    - patchos
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://compiler-toolkit/apps/js/src/tjs.ts
      Note: Typed JS representation
    - Path: repo://compiler-toolkit/apps/typed/src/ir.ts
      Note: Numeric and aggregate reference
    - Path: repo://ttmp/2026/12/13/PATCHOS-040--typed-typescript-frontend-and-ir-for-hosted-webassembly/sources/01-erasure.json
      Note: Local erasure probe
    - Path: repo://workbench/workstation/jsx.ts
      Note: Source transformation boundary
ExternalSources: []
Summary: A proposed opt-in TypeScript subset preserving numeric, layout and effect facts through CTK to hosted Wasm, with checked boundaries and a mixed React example.
LastUpdated: 2026-12-13T23:43:32.507601736-05:00
WhatFor: ""
WhenToUse: ""
---

# Compiling typed TypeScript regions to Wasm alongside dynamic React code

## The problem this ticket addresses

Suppose two variables have the TypeScript type `number`. Addition might concatenate a string if untyped code calls the function incorrectly. Even for two actual numbers, selecting WebAssembly `i32.add` would discard fractional parts and wrap on overflow. Selecting `f32.add` would round values that JavaScript normally represents with double precision. A compiler needs an explicit contract for the intended operation and a way to establish that the operands satisfy it.

A class poses a related problem. In ordinary JavaScript a read of `p.x` can invoke a getter, follow a prototype or trigger a proxy. A fixed offset load is valid when the compiler owns the representation of `p` and knows the field's representation. A TypeScript annotation alone does not establish ownership.

This is a design for a later implementation. The current workstation accepts JavaScript and JSX. It already emits real hosted Wasm. PATCHOS-039 addresses the cost of starting that code. This ticket addresses the operations that executed code performs, especially in numeric loops. None of the proposed annotation syntax is enabled by this document.

## Read the current pipeline first

Start at `workbench/workstation/jsx.ts`. A file is transformed to JS, optionally instrumented, and passed to `compileSource` or `compileModules` from `compiler-toolkit/apps/js/src/browser.ts`. CTK generates register bytecode. `workbench/bytecode.ts` keeps the instruction stream, function identities and source positions in package data. `translateBuild` in `workstation/trace.ts` translates the verified instructions to ign, CTK's dynamic JS IR.

The hosted compiler in `workbench/ctk-js-wasm/compile.ts` lowers control flow into mid IR. Most operations that implement JavaScript semantics dispatch through imports. A separate analysis in `compiler-toolkit/apps/js/src/speculate.ts` can prove some integer operations safe under entry checks. The result is expressed in tjs. See `tjs.ts` for the existing representations `tagged`, `int32`, `float64`, `bit` and `frame`. Check elimination and `defineTjs` are already part of the emitted module. The current hosted specialization limits execution to eligible leaves because retrying after a store or a service call would repeat an effect.

A second CTK project, `apps/typed`, has experience with types, aggregates and address calculation. Its `src/frontend/parser.ts` and `lift.ts` consume a different language. Its `src/ir.ts` uses statement blocks with local variables and f32 bit representations. Borrow the data layout rules where the semantics match. Routing React components through that compiler would require a new JavaScript object model and module loader.

### A reproducible failure of type erasure

Run `node ../<ticket>/scripts/01-erasure.cjs` from `workbench`. The probe passes two typed functions through the installed Sucrase transform. Both emit `function mix(a, b) { return a + b }`. The input types were `i32` and `f32`. The result in `sources/01-erasure.json` also records that the installed `typescript` 7.0.2 package entry exposes no `createSourceFile` function in this workspace.

The simplest alternative is to enable type stripping and leave CTK unchanged. That works for editing convenience. The probe shows it loses the information this optimization needs. Instead parse the annotated source in the browser compiler before erasure. Add a direct browser-bundleable TSX parser dependency to the CTK JS frontend, for example `@babel/parser` with its TypeScript and JSX syntax extensions. Probe its browser build, source spans, decorator support and bundle cost before adopting it. The tool is proposed here. The current probe measures Sucrase only.

## Supported source and semantics

Dynamic modules keep the existing CTK JS surface including JSX, closures, asynchronous handlers and service calls. Opt in to the restricted region with a fully typed function signature, a declared layout or a typed handler. The first implementation supports named function declarations, parameters and local variables, numeric literals, arithmetic, comparisons, conditionals, explicit returns and calls with known signatures. Extend the same IR to field access, updates and iteration over owned vectors in the next step. Each typed body is checked as a unit.

| Source construct | Meaning inside the region | Why the distinction matters |
|---|---|---|
| `i32`, `u32` | Signed or unsigned 32-bit integers with modular add, subtract and multiply | Identical bits, different comparisons and widening |
| `f32` | Round to binary32 at entry and after each operation | A final cast alone changes intermediate results |
| `f64` | Double precision including signed zero | Matches numeric JS arithmetic for the proposed subset |
| `boolean` | Boolean condition, represented as a bit in tjs | No implicit object truthiness inside a typed region |
| `@sealed` | A compiler-owned class with a closed sequence of data fields and defined methods | Known offsets require construction through the typed allocator |
| `@final` | Disallow further subclassing on a class or overriding a method | A known receiver and fixed method permit a direct call |
| `@struct` | Aggregate with value semantics, copied on assignment | Distinct from reference identity of a sealed instance |
| `@pure` | An effect claim checked transitively on the call graph | The annotation alone cannot authorize speculative replay |
| `Vec<T>` | Dense owned storage with a length, element type and stride | Indexed access can be checked once per proven range |
| `@message`, `@service`, `@handler` | Declarative OS schemas, registrations and entry signatures | Validation and capability checks stay at the broker boundary |

Use explicit conversions between different numeric types. Contextualize a literal from its destination or the other operand. Regard the annotations as compiler syntax in this subset. They are not decorators executed by the host. Ordinary JS classes and TypeScript's structural interfaces provide no fixed-layout guarantee. A sealed class can have a checked derived layout only when a declared base prefix is preserved. Require `@final` or a proven exact receiver for direct method dispatch. The simplest first implementation accepts sealed leaf classes and methods declared on that same class. See Later for open hierarchies.

## A worked path from source to instructions

### Step 1. Compile a numeric leaf

```ts
/** @pure */
function mix(a: f32, b: f32, amount: f32): f32 {
  return a + (b - a) * amount
}
```

Read `/** @pure */` as a leading declaration comment on a free function. Use decorator syntax on classes and methods. This avoids a new parser extension. An ordinary dynamic caller can call `mix(left, right, knob)`. Its wrapper checks numeric inputs and converts to f32 once. Another checked f32 function calls the same Wasm body directly.

```text
span mix / expression: a + (b - a) * amount
  %0 : f32 = param a
  %1 : f32 = param b
  %2 : f32 = param amount
  %3 : f32 = sub %1, %0
  %4 : f32 = mul %3, %2
  %5 : f32 = add %0, %4
  return %5

mid / Wasm
  local.get a
  local.get b
  local.get a
  f32.sub
  local.get amount
  f32.mul
  f32.add
  return
```

Each line has the original source span. Operations preserve the declared evaluation order. Floating-point contraction or reassociation can change rounding, so a compiler pass needs an explicit numeric contract before applying either. The intended structural measurement is the number of dynamic numeric imports between entry and return. This body needs none. Measure actual output when implemented.

### Step 2. Define a sealed layout and an update loop

```ts
@sealed
@final
class Particle {
  x: f32 = 0
  y: f32 = 0
  vx: f32 = 0
  vy: f32 = 0

  advance(dt: f32): void {
    this.x = this.x + this.vx * dt
    this.y = this.y + this.vy * dt
  }
}

function step(ps: Vec<Particle>, dt: f32): void {
  for (const p of ps) p.advance(dt)
}
```

Four binary32 values each occupy four bytes. Their offsets are 0, 4, 8 and 12, with stride 16. Align each field to its representation and round total size to the largest alignment. Keep the vector descriptor separate from the payload. For a checked element index `i`, the address of `vy` is `base + i * 16 + 12`. A typed vector of sealed records owns those elements. The iteration variable borrows a reference to one element. It cannot be stored in arbitrary JS or outlive the backing vector. A vector of struct values instead copies on a value read.

```text
session memory
  vector {base, length, layoutId} ---------+
                                          |
          byte +0    +4     +8     +12    |
               x      y      vx     vy  <-+ element 0
               x      y      vx     vy      element 1

loop:
    prove byte extent lies in this session's memory
    for i in [0, length):
        charge loop work against the existing execution budget
        addr = base + i * stride
        store.f32(addr, load.f32(addr) + load.f32(addr + 8) * dt)
        store.f32(addr + 4, load.f32(addr + 4) + load.f32(addr + 12) * dt)
```

Validate ownership, layout and bounds at the JS boundary. Compute byte extents before narrowing address arithmetic so wraparound cannot admit an out-of-bounds view. Wasm memory belongs to an instance. A stable session handle may refer to a typed record, but exposing a raw address to another app would defeat isolation. No import during this loop may resize or detach the storage. A generic array of JS objects would be simpler to allocate. It would still require property lookups and permit getters or aliases that invalidate the loop's layout proof.

### Step 3. Interoperate with React and the OS

```tsx
@struct
class CounterState {
  count: u32 = 0
}

/** @pure */
function increment(count: u32): u32 {
  return count + 1
}

function Counter() {
  const [count, setCount] = React.useState(0)
  return <button onClick={() => setCount(n => increment(n))}>{count}</button>
}
```

React owns the state setter, reconciliation and events. Only the arithmetic crosses the typed entry. A single addition is a useful correctness check and a poor performance demonstration because the boundary may cost more than the arithmetic. Benchmark a full vector update in one call. Avoid sending individual samples or particles through React state.

```ts
@message
class SetGain {
  value: f32 = 0
}

@service("mixer")
class Mixer {
  gain: f32 = 0

  @handler("setGain")
  setGain(m: SetGain): void {
    this.gain = m.value
  }
}
```

Emit a schema and handler entry alongside the existing manifest. Feed the schema to the existing service description and introspection code. When the broker has verified the caller's grant, decode the message into a typed value in the receiving session. Return data through the same broker. A method annotation cannot grant access, create a cross-process reference or register itself outside the package's declared service rights. A raw object is sufficient for the existing dynamic API. The schema adds inspectable types, diagnostics and one checked conversion on dispatch.

## Data flow and API boundaries

```text
original .ts/.tsx
    | parse with original spans
    +---- declaration table + typed bodies -----> bind and check
    |                                                |
    | generated JS with typed entry stubs             v
    +---- JSX and CTK JS compiler              typed facts and tjs
              |                                      |
         bytecode -> ign ---------------------> shared mid builder
              |                                      |
      dynamic Wasm entries                   typed Wasm entries
              +----------------------+---------------+
                                     |
                          PATCHOS-039 host image
                          runtime per window or service
```

Avoid a second optimizer. Extend tjs with missing f32 representation, unsigned distinctions where they affect semantics, explicit memory operations and effect data. Reuse existing mid operations and the Wasm emitter where supported. Add missing typed operators to their owning CTK dialect together with verifier and lowering cases. The existing typed application has distinct bit-level f32 conventions. Convert deliberately at an interface, never by assuming equal spelling implies equal representation.

The following are proposed internal TypeScript interfaces. The precise names can change during implementation. Bind by file and stable declaration identity, including lexical scope. Names alone fail when different functions declare a local `step`. Source spans refer to original offsets and remain separate from generated positions.

```ts
type Span = { file: string, start: number, end: number }
type Scalar = "i32" | "u32" | "f32" | "f64" | "boolean"
type Field = { name: string, rep: Scalar, offset: number, span: Span }
type Layout = { id: string, fields: Field[], stride: number, align: number }
type Signature = {
  id: string, args: TypeRef[], result: TypeRef | "void",
  effects: Effect[], span: Span
}

collect(files): { declarations, bodies, generatedJS, origins }
checkRegion(body, declarations): { signature, typedValues, effects }
layoutOf(declaration, types): Layout
lowerRegion(checked, midBuilder, origins): Entry
```

```text
compilePackage(files):
    parsed = collect(files)
    bind imports and declarations before checking function bodies
    allocate layout ids and resolve signatures
    for body in parsed.bodies:
        check operand representations, ownership and call effects
        attach declaration spans to values
    compile generated JS with CTK and associate typed entry ids
    lower checked functions and dynamic callers into the same Wasm module
    verify mid, emit code and package the host descriptors
```

Generate ordinary JS wrappers only at dynamic call boundaries. The compiler must never execute an erased version with JS arithmetic when the declared operation has different semantics. Typed-to-typed calls use direct entries. Typed functions with stores cannot use the current speculative integer bailout after the first effect. Validate values and reserve resources before entering such code. A compile-time failure should point at the original span, for example `Expected f32 for Particle.vx` during field checking or `Pure function writes receiver state` during effect checking.

## Implementation sequence and review map

1. **Preserve facts.** Add the parser probe and browser dependency in `compiler-toolkit/apps/js`. Add a declaration collector adjacent to `src/front/generate.ts`. Preserve source offsets through the JSX transform in `workbench/workstation/jsx.ts`. Feed debug checkpoints a mapping to the original files. Record the compiler version and typed mode in cache identity.
2. **Compile scalar functions.** Extend `apps/js/src/tjs.ts` and `lower.ts`, then connect `workbench/ctk-js-wasm/compile.ts`. Start with mix and increment. Verify output and source-linked op names. Reuse CTK's standard verifier and mid emitter.
3. **Establish ownership.** Add layout calculation, a session-owned allocator and bounds checks. Implement vector loops and direct final methods. Verify two sessions using the same compiled image cannot observe one another's records.
4. **Integrate across boundaries.** Extend `workbench/bytecode.ts` and image metadata with stable typed entry and layout tables, then `session.ts` with checked calls. Extend `workstation/runtime.ts` and `sdk.ts` for message schemas and `programs.ts` for discovery. Route typed source, representation decisions and offsets through `trace.ts` and the existing listing UI.
5. **Measure.** Keep typed and dynamic implementations of the workload in a benchmark fixture only. Record build size and duration, session setup, active invocation time, actual import counts and a checksum. Compare the same arithmetic in browser JS, hosted dynamic Wasm and typed Wasm. For f32, round the JS reference at each operation. Report the conversion cost separately and record the browser and revision.

Review numeric edge cases using the exact operation contract. An unsigned increment at the maximum wraps to zero. Fractional input and negative zero exercise representation boundaries. With two particles, a write to the second one's y coordinate must leave every other field unchanged. A setter callback must still update the React view. The vector case demonstrates whether a real kernel benefits from specialization. A free-function example alone cannot establish that.

## Later

- Full TypeScript type checking and declaration-file resolution are independent editor and tooling work.
- Open class hierarchies and polymorphic dispatch need method tables or guarded devirtualization.
- Escaping references and general heap reclamation need an ownership model beyond session-owned vectors.
- Async suspension inside typed loops requires resumable typed frames, so keep asynchronous orchestration in dynamic JS initially.
- Audio-thread integration needs its own scheduling and allocation measurements before using these kernels in an AudioWorklet.
