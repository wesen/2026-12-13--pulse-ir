# Pulse — programmable audio service experiment

Pulse is a small **independently specified wire IR**, not an allow-list of `mid`. It is an experiment for [go-go-golems/compiler-toolkit](https://github.com/go-go-golems/compiler-toolkit) (`main` inspected at commit `3d992083636851c43c436425178d47c0ee950d98`). The client supplies only Pulse JSON; the service controls every resource, memory offset, compiler flag and lowering. This package can be dropped into `packages/pulse` in the monorepo. No existing CTK APIs have to be changed for this first experiment.

## Status and reproducibility

- **Tested:** strict Pulse decoder and verifier, shared unsigned interval semantics, reference interpreter, independently implemented Wasm emitter, two DSP examples, actual Wasm execution across blocks, and real worker-thread message/module transfer. `npm test` passes 20 tests in Node 22.16.0.
- **Implemented but not executed against upstream:** CTK custom IR construction, `tk.std.verifySSA` / `tk.std.depthFirst`, reusable typed-edge checking, `tk.lower(Pulse, Mid)`, `verifyMid`, `emitModule` and `encode`. The adapter was written against the inspected repository sources. `npm run test:ctk` is blocked here by the absence of the CTK workspace packages; Git cloning failed because the build container cannot resolve GitHub. No remote repository changes were made. Upstream requires Node >=22.18.
- **Browser:** compiler worker and AudioWorklet demo supplied. Chromium rejected the local test URL with `ERR_BLOCKED_BY_ADMINISTRATOR`, so actual browser rendering was not verified. The worker protocol was tested via Node worker threads. The demo defaults to the independent reference Wasm emitter, not CTK.
- Not a formally verified compiler, not a hard real-time system, and not suitable as a production sandbox without review. The work bound counts abstract Pulse operations, not physical machine instructions or microseconds. No native backend has been tested.

## Run the verified standalone path

No dependency installation is needed for these commands:

```sh
cd packages/pulse
npm test
npm run demo
```

`examples/generated/` contains both wire programs, verification reports, and actual Wasm binaries. `npm run demo -- /tmp/pulse-out` selects a different output directory.

## Run the intended CTK integration

In a normal development environment with network access:

```sh
git clone https://github.com/go-go-golems/compiler-toolkit.git
cd compiler-toolkit
# Optional: git checkout 3d992083636851c43c436425178d47c0ee950d98
# Copy the supplied packages/pulse directory into this checkout, or apply the patch.
npm install
npm test -w @go-go-golems/ctk-pulse
npm run test:ctk -w @go-go-golems/ctk-pulse
cd packages/pulse
node --conditions=ctk-source examples/build.mjs --ctk /tmp/pulse-ctk-out
```

The last command writes Pulse and lowered `mid` dumps, Wasm binaries and reports. The CTK path does not use the independent reference emitter. If upstream `TK_CHECKS` is useful, run `TK_CHECKS=1 npm run test:ctk` as well. Treat any integration test failure as a bug to investigate before enabling this backend.

## Browser demo

```sh
cd packages/pulse
python3 -m http.server 8000
# Open http://localhost:8000/browser/
# Offline rendering test: http://localhost:8000/browser/selftest.html
```

Select either DSP example, edit the JSON, then validate and compile. Only a compiled module from the trusted worker is sent to the AudioWorklet. Playback uses a quiet oscillator; no microphone access is required. The renderer uses mono 128-frame blocks and mutes unsupported block lengths, non-finite output, and trapped processors; it clips output to [-1, 1] for this demo.

To switch the UI to CTK, first make the CTK integration tests pass, then bundle the worker inside the workspace (esbuild is optional, not a package dependency):

```sh
cd packages/pulse
npx esbuild browser/compiler-ctk.worker.mjs --bundle --platform=browser \
  --conditions=ctk-source --format=esm --outfile=browser/compiler-ctk.bundle.mjs
# Serve as above; open http://localhost:8000/browser/?ctk=1
```

The CTK bundling command has not been executed in this container. The service worker's report additionally includes Pulse and `mid` dumps.

## Architecture

```text
untrusted client source (any frontend)
          |
          | pulse/1 JSON only
          v
strict decoder -> structural/type/effect verifier -> interval + budget verifier
          |                    |                           |
          |                    |                  immutable branded result
          |                    |                           |
          |                    +--- reusable analysis ----+
          |                                                |
          +--------------------- trusted compilation -------+
                                   |                 |
                             custom CTK Pulse     independent emitter
                               graph + SSA             (reference)
                                   |
                             tk.lower(Pulse, Mid)
                                   |
                             verifyMid + CTK backend
                                   |
                           WebAssembly.Module
                                   |
                       private instance per processor
```

No client-controlled `mid` module, `mid` attributes, raw pointers or raw Wasm are accepted. The trusted CTK adapter builds a fresh graph inside lowering, rather than trusting a mutable graph supplied by callers. The compiler does not run in the audio callback.

## The language

A module has exactly three fields: `version: "pulse/1"`, `state`, and `functions`. A state declaration is `{name,type,length}`; a function is `{name,params,result,blocks}`; a block is `{name,params,ops,term}`. Parameter declarations are `{id,type}`. The first block is the entry. The public entry is `process() -> unit`.

Value types: `u32` (wrapping 32-bit arithmetic), `f32` (IEEE binary32), and `bool` (0 or 1). The only memory element types are `u32` and `f32`. Signed integer and SIMD support, variable-sized blocks and dynamic repeat counts are intentionally deferred. A helper returns exactly one scalar. There is no allocation, recursion, arbitrary CFG cycle, first-class address, external call, raw memory operation, unchecked pointer cast or user-defined helper semantics.

| Operation | Operands and semantics |
|---|---|
| `const` | `{op,id,type,value}`; finite f32 literal or representable integer/bool |
| integer / float binary ops | `{op,id,args:[a,b]}`; see `model.mjs`; `uadd`, `umul`, `and`, `fadd`, `fdiv`, comparisons, etc. |
| `read` | `{op,id,region,index}`; typed indexed read |
| `write` | `{op,region,index,value}`; typed indexed store |
| `call` | `{op,id,fn,args}`; statically resolved helper |
| `repeat` | `{op,id,count,init,fn,captures}`; count is 1–1024; calls `fn(i,acc,...captures)` and returns final accumulator |
| `ret` | terminator `{op,args}` with zero or one result |
| `jump` | terminator `{op,edge:{to,args}}` |
| `br` | terminator `{op,cond,yes:{to,args},no:{to,args}}` |

All functions and blocks must be reachable. The ordinary CFG and call/reference graph must be DAGs. Values are block-local SSA, except function parameters which are visible throughout a function. Transfer across block boundaries is explicit via typed block parameters. IDs are unique within a function. This is stricter than unrestricted SSA and simplifies validation and direct emission. The CTK representation also gets the standard SSA check.

`repeat` uses host-independent bounded semantics:

```text
acc = init
for i in [0, count):
    acc = fn(i, acc, ...captures)
return acc
```

The helper may update authorized private state and output regions. The verifier analyzes the repeat helper with the accumulator at the top of its type domain (not its initial value) and the index in `[0,count-1]`. It specializes captures by the caller's abstract facts. This intentionally rejects some provably safe loops that need a stronger invariant.

### Moving average, in readable Pulse notation

The notation below is explanatory; the executable wire format is JSON, and `examples/programs.mjs` is the client builder. No text parser or C frontend is included.

```text
state history: f32[256] = zero
state cursor: u32[1] = zero
state sum: f32[1] = zero

fn process() -> unit:
    z = const.u32 0
    cursor0 = read cursor, z
    sum0 = read sum, z
    result = repeat 128, sum0, step(cursor0)
    n = const.u32 128
    mask = const.u32 255
    next = uadd cursor0, n
    wrapped = and next, mask
    write cursor, z, wrapped
    write sum, z, result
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

The host knows nothing about moving averages. `history` is simply a typed state array. The mask makes the dynamic circular buffer access statically safe. The batch example uses branches and block parameters and holds the completed 512-sample average until the next batch completes.

## Verification and execution policy

1. Strict schema and finite wire limits (128 KiB, 24 functions, 96 blocks, 2048 ops, 12 params). Decoder reconstructs canonical objects and rejects extra attributes. JSON duplicate names follow JSON.parse's last-value semantics; clients and service use the canonical decoded representation, not a second interpretation of the original text.
2. Type checking, name resolution and block-local SSA; acyclic graphs, no dead functions or blocks. Resources are service-allocated, not client pointers.
3. Effects: `input` is a fixed f32[128] read-only region, `output` is f32[128] write-only, state is private and zero-initialized. Bounds must be proved for every memory operation. The domain tracks unsigned intervals, refines unsigned branch edges, joins block inputs, and returns top on uncertain wraparound. Floating-point values are abstract top; no float-to-index conversion exists. Interprocedural analysis has a 100,000-step cap.
4. Compositional worst-path cost with saturating addition and multiplication. Each primitive op/terminator costs one; direct call costs its operation plus callee; repeat costs `2 + N*(4+bodyCost)`. Budget is 20,000 abstract work units. This is not a WCET or machine instruction bound.
5. Memory layout is service-owned: input bytes 0–511, output 512–1023, state starts at 1024 and is capped at 4096 bytes. A Wasm instance has one private page, no imports and no memory growth operations. Output is zeroed each callback. State is zeroed once at instantiation and persists. There is no shared mutable memory in the prototype.
6. Successful results are frozen and host-local branded; the runtime also checks the compiled module's local provenance. Cross-worker structured clones lose that local brand; the demo's trusted broker and worklet port must therefore be inaccessible to untrusted client code. This is not a security boundary against arbitrary JS executing in the host.

Actual verified examples (reference backend):

| Program | Persistent state | Abstract work per callback | Binary bytes |
|---|---:|---:|---:|
| Moving average 256 | 1032 | 2060 | 327 |
| Batch mean 512 | 12 | 3332 | 411 |

## Files and extension points

- `src/model.mjs` — closed Pulse schema, instruction signatures and executable operation semantics.
- `src/verify.mjs` — Pulse authority, typing, abstract interpretation and cost policy.
- `src/analysis.mjs` and `src/u32.mjs` — reusable graph DAG analysis, interval lattice/transfers, bit-vector semantics and saturating costs. No `mid` or Pulse dependency; other dialects can map their arithmetic operations onto these functions.
- `src/ctk-validation.mjs` — parameterized CTK SSA, reachable DAG and typed-edge validation, applicable to other edges-based IRs. Candidate for extraction into toolkit `std`.
- `src/ctk.mjs` — actual custom `tk.ir`, operation evals, `tk.lower` cases preserving provenance, `repeat` lowering to generated `mid` CFG, typed memory lowering, service-owned Wasm shell, CTK backend invocation.
- `src/runtime.mjs` — independent checked interpreter and Wasm host harness.
- `src/wasm.mjs` — independent, deliberately small direct Wasm compiler for tests and offline development. It does not invoke CTK.
- `test/pulse.test.mjs` — standalone positive/negative, differential and worker tests. `test/ctk.test.mjs` — upstream integration tests.

The next useful refactor is to integrate the shared validation and range components into CTK's standard library with explicit semantics for each abstract operator, then define a second service IR that uses them. Keep the Pulse wire grammar closed. Add optional optimizer passes only with differential tests and appropriate trust review. A formally verified implementation, malicious-input fuzzing, metered native execution and admission control for multiple simultaneous DSP programs are future work.
