---
Title: Building the Pulse audio workbench
Ticket: PULSE-001
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PULSE-001--pulse-browser-workbench/sources/packages/pulse/browser/processor.worklet.mjs
      Note: Live audio ABI
    - Path: repo://ttmp/2026/12/12/PULSE-001--pulse-browser-workbench/sources/pulse-ctk-experiment.zip
      Note: Original source archive
    - Path: repo://ttmp/2026/12/12/PULSE-001--pulse-browser-workbench/sources/pulse-textbook.md
      Note: Language and service model
    - Path: repo://workbench/app.tsx
      Note: Compiler broker and dock
    - Path: repo://workbench/audio.ts
      Note: Source and transport
    - Path: repo://workbench/presets.ts
      Note: Processor recipes
    - Path: repo://workbench/pulse/src/ctk.mjs
      Note: Live toolkit integration
ExternalSources: []
Summary: Trace a Pulse program from editable JSON through CTK to a live browser audio loop.
LastUpdated: 2026-12-12T11:40:24.924316916-05:00
WhatFor: ""
WhenToUse: ""
---

# Building the Pulse audio workbench

## Your first session

Start with a question you can answer by ear. What happens when a note comes back 128 samples later, mixed into itself? On a 48 kHz device that is only 2.67 milliseconds. You will hear a change in tone well before you hear anything like a separate echo. In this lab you can find the exact instruction responsible, change it, compile it, and hear the change.

Pulse is a small language for sending a computation to a service that owns the resources. Here the service is in your browser. You supply an algorithm. The service supplies input, output, memory and time on an audio rendering thread. The interesting constraint is that the service must decide whether it can admit the algorithm **before the first sample arrives**.

This guide accompanies the implementation at commit `f8b534b`. Paths beginning with `workbench/` or `compiler-toolkit/` start at the repository root. Paths beginning with `sources/` or `scripts/` start in ticket PULSE-001. Read the working files when changing behavior. The imported originals capture the starting point.

### Build once, then unplug

The checked configuration uses Node 24.18.0 and pnpm 10.15.1. The Git submodule pins CTK at `3d99208`, the revision named by the experiment. Dependency installation needs the package cache or network. Listening needs only the resulting file.

```sh
git submodule update --init compiler-toolkit
cd workbench
pnpm install --frozen-lockfile
pnpm build
```

Open `workbench/dist/pulse.html` directly in Chrome. Keep the level low initially. The first compilation happens when the page opens. The browser starts audio only after you click.

1. Leave **Comb / metal** selected. Find 2,436 work units, 516 bytes of state and 195 bytes of Wasm in the header. These are three different quantities.
2. Click **Load & play**. The black trace is the input. The red trace is the clipped processor output. Click **Wet** to hear dry input and click again to return. Both traces keep running.
3. Choose **Open WAV**, select a short drum loop or voice recording, then click **Load & play** again. Sharp attacks make the feedback easier to hear. Use **Synth** to return to the built-in phrase.
4. In **Wire JSON**, find the constant named `feedback`. Change 0.72 to 0, leaving its type `f32`. Press Ctrl+Enter or Cmd+Enter. Compare the new revision in the header with the old number under the scope. You have compiled new code but are still hearing the previous instance.
5. Load again. With feedback zero, the output should follow the input for ordinary samples within the clip range. Choose **Notes → Restore preset** to recover the original draft.
6. Choose **Layout → Lowering**. Locate `p.repeat` on the left and the index increment and branch in mid. Return to **Listen** when ready.

Selecting another preset replaces the editor text. Copy edits you want to keep. The dock remembers its layout locally. The draft, audio and loaded file live for this page session.

### Scope and evidence

The target is a single-user local browser demonstration. It accepts Pulse/1 JSON through the existing decoder and verifier, the bundled phrase, and local WAV files decodable by the browser that fit in memory. Audio enters the kernel as one channel of 128 binary32 samples per call. The device determines the sample rate. The tested path is desktop Chrome 138 on Linux with WebAssembly, workers, AudioWorklet and gzip decompression. Other browser/device combinations remain unmeasured.

There is no server, remote compiler, microphone prompt or upload of audio. One processor runs at a time. The user edits data, never JavaScript, toolkit objects or Wasm. This is a trusted local page with an experimental verifier. Neither hard timing guarantees nor isolation against arbitrary scripts running in that page have been established.

## The map of the system

An intermediate representation (IR) is a program written in a form that another program can examine or transform. Pulse uses multiple representations because each answers a different question. If a value looks wrong, find the first representation where it changes.

```text
   Preset builder or editor
              |
       Pulse/1 JSON text                   page
--------------|---------------------------------
         decode + verify                 Worker
              |       +----> proof rows
       verified data ---+
              |
       CTK Pulse graph ----> Pulse IR tab
              |
        lowerToMid --------> Mid IR tab
              |
       emitModule + encode
              |
       WebAssembly.Module
--------------|---------------------------------
         revision check                    page
              |      Load & play
--------------|---------------------------------
        private instance           AudioWorklet
              |
       process() per block ----> samples
```

- **Wire JSON** is the only editable program. Its names and typed edges are the vocabulary of the service. JSON is verbose but makes the accepted grammar visible without another parser.
- **Pulse IR** is the toolkit graph built from verified data. Edges connect values to consumers. A read names a region. A repeat still names a bounded operation.
- **Mid IR** is the toolkit's shared lower-level representation. The region becomes a byte address, and a repeat becomes blocks and branches. Printed IR is for inspection only.
- **Wasm** is the binary target. The page receives a compiled module and its byte count. An instance pairs the code with fresh memory. Two loads of the same module begin with separate histories.

### What the sources contributed

The textbook `sources/pulse-textbook.md` explains the service boundary in chapters 1–2, the language in 3–4, the two averages in 5–6 and verification in 7–8. Chapter 9 defines the interpreter. Read chapter 10 for the historical direct emitter, 11 for toolkit lowering and 12 for the browser broker. Chapter 13 gives labs you can adapt. Chapter 14 is research context.

The original `sources/pulse-ctk-experiment.zip` includes generated examples and prior run logs. Its extracted `sources/packages/pulse/browser/main.mjs` has a useful sequence-number check and two examples. It plays a fixed sawtooth. Its ordinary worker uses a direct emitter, so it cannot show the toolkit's intermediate graphs. The separate CTK worker was supplied unexecuted. The live app uses that worker with the corrected adapter. We kept the direct emitter in the source archive and extracted reference only.

The design reference under `sources/formskate/app/` supplies a useful interaction model. Read `ui/app.jsx` for named layouts and the compile shortcut, `ui/dock.jsx` for moving a view between tiles, `ui/stage.jsx` for a persistent visual subject, and `kiln.css` for the white ground, dark ink, red marks and single-pixel separators. The runtime implementation uses CTK's already available Kiln dock. This avoids carrying over the skate simulation or maintaining another docking system.

## Follow one sample through Comb / metal

Start in `workbench/presets.ts` at `delay(128, 0.72)`. It calls `mapSample`, which writes the same outer loop for gain, difference, distortion and delay. The helpers from `workbench/pulse/programs.mjs` build ordinary objects. Calling `op` here records an instruction. Arithmetic happens later when the compiled function runs.

```text
state cursor : u32[1]       initially zero
state ring   : f32[128]     initially zero

process():
    repeat 128 with initial accumulator 0
        call step(i, acc)

step(i, acc):
    x    = input[i]
    k    = cursor[0] AND 127
    old  = ring[k]
    y    = x + old * 0.72
    ring[k] = y
    cursor[0] = k + 1
    output[i] = y
    return acc
```

The feedback comes from writing **y** back into the ring. Writing **x** instead would produce one delayed copy. The accumulator is unused in this recipe. The ring and cursor carry the information across callbacks. The moving average is a useful counterexample where the repeat result really matters.

Imagine a unit impulse followed by silence. At sample zero the old value is zero, so slot zero receives one. At sample 127 the cursor advances to 128. The next callback masks 128 to zero, reads one and emits approximately 0.72. Another block later it emits about 0.5184. The worklet clears output on every callback but leaves the ring alone. Clearing all memory each time would erase exactly the behavior we want to demonstrate.

### How to read the wire

A module has `version`, `state` and `functions`. The version string is `pulse/1`. State declarations have `name`, `type` and `length`. Each function has `name`, `params`, `result` and `blocks`. The first block is the entry. A block has `name`, `params`, `ops` and one `term`. Parameters use `{id,type}`. Here is an excerpt from the step body.

```json
[
  {"op":"read","id":"old","region":"ring","index":"k"},
  {"op":"const","id":"feedback","type":"f32","value":0.72},
  {"op":"fmul","id":"echo","args":["old","feedback"]},
  {"op":"fadd","id":"y","args":["x","echo"]},
  {"op":"write","region":"ring","index":"k","value":"y"}
]
```

Single static assignment (SSA) means a value ID has one definition. A store changes memory, leaving its source values unchanged. A function parameter is visible in all its blocks. Other values stay within their defining block. To pass a value across a branch, put its ID in the edge's `args` and declare a matching typed parameter at the destination. IDs are unique within the function.

The public entry is `process() -> unit`. Helpers return one scalar. `u32` arithmetic wraps modulo 2 to the power 32. `f32` operations round to binary32. Comparisons produce `bool`. Only `u32` and `f32` occupy memory. The complete executable reference is `workbench/pulse/src/model.mjs`.

- `const` carries `id,type,value`. Binary instructions carry `id,args`. Unsigned operations are `uadd usub umul and or xor shl ushr ult ueq`. Floating operations are `fadd fsub fmul fdiv flt feq`.
- `read` produces an ID from `region,index`. `write` takes `region,index,value`. The index and stored value are IDs.
- `call` names `id,fn,args`. `repeat` names `id,count,init,fn,captures`. It calls the helper with index, accumulator and captures in order, using the returned scalar as the next accumulator.
- `ret` carries an array of result IDs. `jump` takes an `edge` with `to,args`. `br` takes a Boolean `cond` and two such edges named `yes` and `no`.

### A branch you can see

Select **Batch / 512**. The count and sum survive four 128-frame callbacks. At index 511 of the stream, the previous count is 511. The code includes the current sample in the new sum, publishes the mean, and then reads the held value. The first new output appears on that very sample.

```text
            entry: count == 511?
                /          \
         complete         continue
       store mean          save sum
       reset count         save count
                \          /
             finish(zero3)
          read last, write output
```

Inspect `batchAverage()` in `programs.mjs`. The two edges to finish pass differently named zeros. The destination sees a single parameter `zero3`. This is a concrete example of why a branch needs an argument list, even though the arithmetic itself looks simple.
## Why the verifier accepts this program

Read `workbench/pulse/src/verify.mjs` in three passes. First follow the map of regions. Then trace a value definition to its uses. Finally find the computation of `work` and follow `analyze` for a memory instruction. Each pass answers a different question about exactly the same program.

### Structure, authority and bounds

`decode(text)` reconstructs a closed object shape and freezes it. The host allocates regions and determines access modes. The call graph and each function's control-flow graph must be reachable and acyclic. An ordinary backward jump could hide unbounded execution. The dedicated repeat instruction makes iteration explicit. Structural checks also establish the types of arguments, results and memory effects.

`analysis.mjs` and `u32.mjs` supply the graph traversal and unsigned interval operations. An interval describes all values an index could take. A read of the cursor can produce any unsigned word, because the verifier does not assume the contents of private state. Masking it with 127 proves a result in the inclusive range 0 through 127. That is sufficient for a ring with 128 elements. A power-of-two length also makes masking implement the intended wrap. Bounds safety alone would not prove that the delay visits every slot.

For a repeat the analysis knows `i` ranges from zero to count minus one. It starts the accumulator with the entire domain of its type because subsequent iterations need not resemble the first one. It propagates capture facts, can refine facts on unsigned branches, and combines incoming ranges at joins. When the proof needs information it cannot establish, the verifier may conservatively reject a mathematically safe program.

**Try a rejection.** In Comb / metal change the repeat count from 128 to 129. Compile. In `verify.mjs` the first input read now reports `bounds: step/entry: read input[0..128] outside [0,128)`. Index 128 would address the first element beyond the input. Change the count back. This experiment explains why the Proof tab lists both an inclusive range and a length.

### Accounting for work and memory

`PROFILE` in `model.mjs` owns the limits. The browser is displaying this experimental service policy. The model admits 131,072 wire bytes, 24 functions, 96 blocks and 2,048 operations overall, up to 12 parameters per list and literal repeats from 1 through 1,024. Persistent state has a 4,096-byte allowance. Analysis itself has a 100,000-step ceiling. The accepted per-callback work bound is 20,000 abstract units. These inherited values are policy inputs, not timings measured on the user's computer.

The verifier works backward through the graph. A primitive instruction or terminator costs one. A call costs one plus its callee. An ordinary branch adds the more expensive continuation. Saturating arithmetic caps the calculation just beyond the budget, since any larger number gives the same admission decision.

```text
step = input read + 12 recipe ops + output write + ret
     = 15
repeat = 2 + 128 * (4 + step)
process = const + repeat + ret
        = 1 + 2 + 128 * 19 + 1 = 2436
state = (1 cursor + 128 ring values) * 4 = 516 bytes
```

This explains two numbers in the header. The third, 195 bytes, comes from encoding the executable. A small binary can contain a loop that performs substantial work. At 48 kHz each callback covers 128/48000 seconds. Measuring CPU time would require a separate timing experiment.

### The memory contract

```text
Byte range        Region            Pulse authority
0 .. 511          input f32[128]     read
512 .. 1023       output f32[128]    write
1024 .. 1027      cursor u32[1]      read/write
1028 .. 1539      ring f32[128]      read/write
1540 .. 65535     unused here        no region
```

The last three lines describe this preset. All processors have the same input and output positions. `verify` assigns each state declaration the next free byte range in order. Every element occupies four bytes. The one-page memory belongs to the instance. A program never supplies a base address.

## How CTK turns the proof into sound

Use `workbench/pulse/src/ctk.mjs` as the reading spine. The toolkit is the generic graph and pass machinery. Pulse supplies the language, resource policy and lowering. The compiler makes a fresh graph from the verified result so an editable display graph cannot intervene between checking and code generation.

### API reference for the compiler

All paths in this list are under `workbench/pulse/src/`. These are actual functions you can locate by name.

- `verify.mjs` exposes `verify(text)`. The frozen result contains `program`, `regions`, `stateBytes`, `memoryBytes`, `work`, `analysisSteps`, `accesses` and `orders`. `requireVerified(v)` checks membership in a private WeakSet.
- `ctk.mjs` exposes `buildPulse(v)`. It declares functions, blocks and block parameters, maps scoped IDs to toolkit values and checks the result with `acyclicTypedSSA` from `ctk-validation.mjs`. That pass combines toolkit SSA checks with depth-first traversal and typed edge checks.
- `lowerToMid(v)` returns `{ir,shell,source}`. The source is the Pulse graph, the IR is mid, and the shell describes Wasm types, memory and exports. The lowering runs `tk.std.verifySSA` and `verifyMid`.
- `compileCTK(v)` returns `{bytes,module,source,mid,emitted}`. It gives a clone of mid to `emitModule`, encodes the module, builds a WebAssembly.Module and records its local provenance. `installCTK(wire)` combines verification and compilation and also returns `verified`.
- `runtime.mjs` offers `interpret(v)` and `instantiate(v,module)`. Both return objects with `process(samples)` and `snapshot()`. Each process call receives one block and returns a copy. A snapshot exposes the persistent state bytes for debugging. `compiled.mjs` ties the locally compiled module to its particular verified object.

The matching toolkit sources are `compiler-toolkit/packages/toolkit/src/index.ts`, `packages/mid/src/index.ts` and `packages/backend/src/wasm/index.ts` under the same submodule. Use the package exports in application code. The linked packages and `ctk-source` condition in the build let you work against the pinned TypeScript without copying toolkit internals.

### From a named region to an address

For the ring read, the verifier has already proved the range. The compiler substitutes the trusted region base, multiplies the unsigned index by four, adds and loads. In a simplified printout the transformation looks like this.

```text
Pulse   old = p.read k, region="ring", ty="f32"

mid     byteIndex = i32.mul k, 4
        address   = i32.add 1028, byteIndex
        old       = f32.load address
```

At the largest permitted index, 127, the load starts at 1536 and ends at 1539. Compare that with the memory diagram. The compiler carries `u32` and `bool` as i32 values and chooses unsigned instructions where needed. The `bits` helper preserves the single-precision representation of float constants for the mid builder.

### From bounded repetition to a loop

```text
 entry
   | (0, init)
   v
 head(i, acc) <------------------+
   next = call step(i, acc, ...) |
   i1   = i + 1                  |
   if i1 < count: (i1, next) ----+
   else: (next)
   v
 exit(result)
   ...rest of the original block
```

There is a cycle here. The wire graph was required to be acyclic. Both facts are consistent because only the trusted lowerer introduces this cycle, with its counter and limit. The loop calls the helper before comparing the incremented index. That ordering relies on the lower bound of one for repeat counts.

**An integration detail worth remembering.** The original registration failed immediately with `op p.call: attr 'fn' would hide the value member 'fn'`. CTK values already expose their containing function as `fn`. The live adapter uses `callee` for the target of both `p.call` and `p.repeat`. Look for all four places where that choice matters, namely declaration, evaluation, graph building and lowering. Wire JSON still uses `fn`. There was no reason to change the toolkit or add a compatibility layer.

### What the Worker actually sends

`workbench/pulse/compiler-ctk.worker.mjs` is the compiler entry point. The request named `install` means “verify and compile in the service”. It does not start sound. The page explicitly decides when to instantiate.

```text
page -> worker
  { type: "install", id, wire: string }

worker -> page
  { type: "installed", id, module, report }
  { type: "rejected", id, error }

report
  work, stateBytes, analysisSteps, wasmBytes, backend
  pulse: printed source graph
  mid: printed lowered graph
  accesses: [{ at, op, region, lo, hi, length }]
```

The graph strings are the actual compiler dumps. The proof row `step/entry/0` identifies function, block and zero-based operation position. A row can summarize more than one abstract visit. It describes possible indices, not a sample of observed audio activity.

The page takes the module only from its private Worker. A structured clone does not carry the private WeakSet or WeakMap membership used in the Node harness. The worklet consequently relies on the broker and checks the module's shape. A matching export list alone cannot establish where code came from. Never add a file picker for arbitrary executable modules to this path.
## The workbench as an instrument

The default arrangement gives the editor a tall column. Listening and inspection share the other column. This mirrors the useful part of Form Skate's “code beside the stage” layout. Keep the result in sight while changing the program.

```text
+--------------------------------------------------+
| PULSE / preset   Compile   Load & play   Stop     |
| CTK / revision   work   state   bytes             |
+-------------------+------------------------------+
| Wire JSON | Notes | Monitor                      |
|                   | Synth / WAV    Wet   Level   |
|                   | 01 input                     |
| editable program  | 02 processed                 |
|                   | playing revision + rate      |
|                   +------------------------------+
|                   | Pulse IR | Mid IR | Proof    |
|                   | graph text or table          |
+-------------------+------------------------------+
```

Drag a tab to another strip to move it, or to an edge to split. Drag a gutter to resize. Maximize a tile for long graphs. Use the plus menu to recover a closed view. On a narrow screen CTK combines views into one tab strip. **Lowering** instead puts the two graphs side by side with a smaller monitor and inspector.

### How a tile stays alive

Find `Dock`, `R`, `C` and `T` in `compiler-toolkit/packages/workbench/src/page/dock.ts`. A row or column contains children. A tile owns an ordered list of view names and an active view. The toolkit calls `render(el)` when a view becomes visible. The React app in `workbench/app.tsx` creates one stable element per title. The dock attaches that element to its current body. React renders into it with `createPortal`. That distinction matters when the dock rebuilds the tree during a drag.

A fixed CSS grid would have required less integration but lost rearrangement and saved layouts. The full CTK `startWorkbench` assumes projects, compiler stages and runners. Direct use of the exported Dock fits a page where the primary result is a running audio graph. `workbench/pulse.css` extends the toolkit stylesheet for the transport, editor, grid and traces. The text dumps render as text, including strings that look like markup.

### Three lifetimes to keep separate

The editor, compiled module and playing instance change at different moments. Treating them as a single “current program” leads to a convincing but wrong display as soon as the user edits while listening.

```text
edit(text):
    advance id, invalidate draft report and module
    leave the active Player running

compile():
    advance id, post {id, wire} to Worker

reply(message):
    if message.id differs from draft id: ignore
    if accepted: keep module and show report
    otherwise: display compiler diagnostic

load():
    capture accepted module and revision
    stop previous player
    create Player inside user gesture
    wait for processor readiness, then start loop
    publish playing label only for current Player
```

The Redux Toolkit slice stores text, preset index, revision, status and report. Browser objects stay outside Redux. A module has an identity, a File can be large, and an AudioContext owns resources that require closing. RTK Query has no server resource to fetch here. A single numeric generation check handles late replies. The active Player reference handles late completion of an older audio load. Revision numbers therefore count state changes and compile requests, not just successful builds.

## The audio path

Read `workbench/audio.ts` and `workbench/pulse/processor.worklet.mjs` together. The page manages sources, routing, visualization and transport. The processor owns the deadline-sensitive part. Neither React rendering nor compilation runs in the callback.

```text
phrase(ctx,bpm)        file.arrayBuffer()
     |                        |
     |                 decodeAudioData
     +-----------+------------+
                 v
         looping buffer source
                 |
          input analyser (mono)
            /              \
       dry gain        Pulse worklet
            |                |
            |          output analyser
            |                |
            |             wet gain
             \              /
                 master
                   |
              destination
```

### Two producers, one transport

`phrase(ctx,bpm)` creates a mono buffer. An eighth note lasts 30 divided by beats per minute seconds. At 120 BPM and 48 kHz, a step spans 12,000 samples and the sixteen-note phrase lasts four seconds. Each MIDI note becomes a frequency via `440 * 2 ** ((midi - 69) / 12)`. The fundamental, second and fifth harmonics share a short attack and decaying envelope. Harmonics make the change from a low-pass filter easier to hear than it would be with a single sine.

A repeating timer could trigger one note at a time, but busy page code would affect note scheduling. Rendering the phrase once gives sample-indexed onsets. It also gives the synth and WAV the same transport. A local File goes through `arrayBuffer()` and `ctx.decodeAudioData`. The explicit single-channel input analyser downmixes the source before the graph splits, so bypass compares the same input. Decoding the whole recording is a deliberate short-loop tradeoff.

`Player.start` resumes the context, registers the worklet, prepares the source and constructs an `AudioWorkletNode` named `pulse`. The compiled module travels in `processorOptions.module`. The node replies `ready` after instantiation. Only then does the buffer source start. It loops across block boundaries without resetting private state. Changing the file, synth source or tempo stops playback. Reloading creates a new context and restarts at sample zero.

`Player.bypass` ramps the two gains in opposite directions over one render block. Bypass leaves the filter running so its history is current when you return. Level controls the master after both taps. A lower level changes loudness without shrinking the plotted signal. The two analysers feed `Scope` via `getFloatTimeDomainData` on animation frames. They are recent windows for visual comparison. Use the interpreter check for sample-aligned numerical comparisons.

### Inside the worklet

The constructor checks for an import-free module, creates an instance and locates `memory` and `process`. It expects exactly one 65,536-byte page. The input and output typed array views are created once. The callback receives arrays of ports and channels. The first channel of the first port is the signal.

```text
on each render quantum:
    choose first input and first destination
    if kernel missing or quantum unsupported: mute
    copy input, or fill zeros when source absent
    clear output only
    call instance.exports.process()
    for every output value:
        send zero for a nonfinite value
        otherwise clamp to [-1, 1]
    on trap: retire kernel, mute, notify page
```

The output clipper protects the demonstrator's output range. It cannot repair an unstable feedback recurrence inside private memory. For a decaying feedback comb use a coefficient with absolute value less than one, because each successive return is multiplied by that coefficient. The analyzer sees the clipped signal. A flat-topped wave can therefore indicate clipping even when the master level is low.

## Packaging and practical debugging

`workbench/build.mjs` bundles three entries using esbuild with the toolkit's `ctk-source` condition. The React application becomes an inline script. CTK's `packBlob` compresses the worker and processor scripts. Its `singleHtml` embeds them as inert data, hashes the page script and inlines CSS. See `compiler-toolkit/packages/workbench/src/build/index.ts` and `src/blob.ts` within the workbench package.

At startup `boot` decompresses the code using `unpackText`. The compiler uses a Blob URL. In the tested Chrome file page the Blob-based worklet failed with “Unable to load a worklet's module.” A percent-encoded JavaScript data URL and a matching `data:` allowance in `script-src` worked. Removing that allowance reproduced the failure. The page keeps `connect-src 'none'`. Only the bundled processor goes into this URL. The local policy substitution depends on the pinned toolkit's template. Check it if upgrading CTK.

Serving separate modules over localhost is simpler during development and worked for the original offline-render test. It leaves the recipient with a directory and server to operate. The extra packaging step buys a single distributable file. The measured build was 471,797 bytes. Rebuild after source changes, then reopen the generated file. Git tracks source and the lockfile.

### A short debugging ladder

- **No graph.** Read the status line first. For invalid JSON, start with `model.mjs:decode`. For a type or bounds message, find the function and block in `verify.mjs`. If no preset boots, inspect worker initialization and package resolution.
- **Graph looks wrong.** Compare `programs.mjs` or `presets.ts` to the wire, then the Pulse dump to mid. Region bases and new loop blocks should first appear during lowering.
- **Graph looks right, sound seems unchanged.** Check the playing revision, dry switch, selected source and level. A fresh compile alone leaves the playing instance alone. Try Difference on a drum attack.
- **Input moves but output stays flat.** Compare Gain / 1 and Batch / 512. An average over positive and negative waves can be close to zero. Check the monitor for a processor error before changing the compiler.
- **WAV plays with different pitch coloration on another device.** Delay is in samples. Divide its length by the displayed sample rate to get seconds. The same ring has different resonances at different rates.

## Build your first extension

The bank contains seventeen choices. The family is more important than the count. Each teaches a distinct way for computation to carry information.

| Family | Choices | Inspect while listening |
|---|---|---|
| Comb | metal, hollow, spring | Sign of feedback and ring length |
| Difference | previous sample subtraction | Transients and a single persistent scalar |
| Nonlinear | cubic drive, square | Extra harmonics and DC from squaring |
| Average | 4, 16, 64, 128, 256, 512 | Rolling sum and history mask |
| Batch | 512 | Four-block cadence and branch edges |
| Gain | 1, 0.5, -1, 2 | Identity, amplitude, polarity and clipping |

### Add a two-sample smoother

Make a new entry inside `presets` in `workbench/presets.ts`. Think of the processor as an equation first. The output is half of the current sample plus half of the previous input. A single private float suffices. A ring would add an index and mask without improving this case.

```ts
{
  name: 'Pair mean',
  note: 'Average neighbors. Listen to the attack.',
  program: mapSample([
    c('z', 'u32', 0),
    read('old', 'prev', 'z'),
    op('fadd', 'sum', 'x', 'old'),
    c('half', 'f32', 0.5),
    op('fmul', 'y', 'sum', 'half'),
    write('prev', 'z', 'x'),
  ], [state('prev', 'f32')]),
},
```

`mapSample` supplies `x`, writes `y` and returns the unused accumulator. You supply the intervening operations. The `z` in step is independent of the `z` in process. Store the original input after reading the old one. Storing the mean would create a recursive filter. An impulse should produce one half, one half, then zeros. Put the impulse at the end of a block to see why the previous input belongs in state.

1. Run `pnpm check` in `workbench/`. It walks the preset array, so your entry participates automatically.
2. Run `pnpm build` and open the result. Find Pair mean. Proof should show a single valid index for prev and four bytes of state.
3. Compare it against Difference on the same loop. Pair mean softens alternating samples. Difference emphasizes them.
4. If a new recipe needs a branch, read `batchAverage` and build the blocks directly. Extending `mapSample` into another general IR builder would duplicate the existing one.

### What was actually checked

The imported `browser/selftest.html` passed in Chrome 138 over localhost using the portable emitter. It compared 1,024 rendered samples with the expected rising moving average. This supplied a baseline independent of the CTK changes.

`workbench/check.ts` compiled each shipped preset through CTK. For each it ran one interpreter and one Wasm instance over five consecutive blocks of the same sine input. Four blocks fill the longest 512-sample ring. The fifth reads after wrap. All 10,880 output samples matched exactly. This is a comparison on a particular input, not a general proof of compiler correctness.

The ticket's `scripts/01-listen.cjs` opens the actual HTML via a file URL. Run it from the repository root with the installed Playwright package directory as its argument. It requires local Chrome. It plays the synth, switches bypass, constructs a one-second 44.1 kHz PCM WAV in memory and selects it using the file input. Chrome ran the graph at 48 kHz. An observed window showed positive peaks of 0.30513 at input and 0.45339 after Comb / metal. This exercises the file decoder and audible path digitally. No physical speaker or subjective listening check was performed.

### Later

- Add draft saving and named user presets when edits need to survive reloads. The current session keeps only the layout.
- Add a crossfade between two instances if uninterrupted processor changes become important. Fresh loads currently make state reset easy to explain.
- Add stereo or streaming sources when longer recordings demand them. Both require a deliberate channel and memory policy.
- Give CTK's HTML packager an explicit worklet policy option when a second worklet application needs it. The current substitution is local to this build.
- Investigate additional browsers, hardware deadlines and hostile-input hardening before treating the experiment as a deployable audio service.
