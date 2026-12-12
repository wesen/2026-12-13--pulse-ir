---
Title: From JavaScript to sound with interactive Pulse graphs
Ticket: PULSE-002
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://compiler-toolkit/packages/backend/src/wasm/structure.ts
      Note: Tree construction
    - Path: repo://compiler-toolkit/packages/workbench/src/page/views.ts
      Note: CFG renderer
    - Path: repo://ttmp/2026/12/12/PULSE-002--programmable-pulse-workbench-and-interactive-compiler-graphs/design-doc/trace.html
      Note: Interactive companion
    - Path: repo://ttmp/2026/12/12/PULSE-002--programmable-pulse-workbench-and-interactive-compiler-graphs/scripts/01-trace.mjs
      Note: Reproduction
    - Path: repo://workbench/app.tsx
      Note: Editor and dock
    - Path: repo://workbench/pulse/src/ctk.mjs
      Note: Pulse lowering
ExternalSources: []
Summary: Design a fluent audio frontend with source-linked graphs, Wasm inspection and measured profiling.
LastUpdated: 2026-12-12T12:08:13.957330571-05:00
WhatFor: ""
WhenToUse: ""
---

# From JavaScript to sound with interactive Pulse graphs

## Start with a sound and a question

A feedback comb filter plays a note and adds a delayed copy of its own output. At 48 kHz, a delay of 128 samples is only 2.67 ms. The ear hears a change in timbre. An intern opens the compiler, finds an `f32.mul` and asks, “Is this the feedback knob, the master volume, or a conversion the compiler inserted?”

The workbench should answer that question in a click. It should also answer the reverse question. If I move this knob, which computation will change, which instructions will stay the same, and am I hearing the program I am looking at?

**Design decision.** Keep one selected computation shared by the editor, graphs, proof table, Wasm listing and performance views. Start with a small neighborhood and let the reader follow links. A whole-program drawing is useful for orientation but makes a poor index for a single sample's story.

### Try the accompanying experiment now

Open `design-doc/trace.html` beside this guide in a desktop browser. It is a self-contained interactive document captured from two actual compiler runs. The reMarkable copy includes the examples and diagrams as text. The HTML stays in the ticket.

1. Start on **Comb / metal**. The blue row defines `%echo`. Its two operands are `%old` and `%feedback`. Sand-colored rows show related work in other representations. Wasm instruction 26 multiplies the two floats.
2. Click **%old**. One read turns into five mid rows and five Wasm instructions. Look for the address calculation before the load. Use **Back** and follow **%y** to the addition. The volume control is absent because the browser applies it outside the compiled kernel.
3. Switch to **Batch / 512**. Instruction 40 is also `f32.mul`. Here it divides a completed sum by 512 using a reciprocal. Open **Pulse control flow**, then click the line in `complete`. It only runs when a batch finishes.
4. Select an instruction with a dot. The experiment has no source tag for it. The UI should tell you that honestly. Inferring a match from the nearest multiply would tell the wrong story.

The experiment labels operations with synthetic locations. `step/entry:9:1` means the ninth operation in block `entry` of function `step`. It does **not** claim to know the ninth JavaScript line. The live verifier calls this same operation position `step/entry/8` because it indexes from zero.

### What exists and what you will build

At repository revision `7d76eda`, the live app has 17 presets, editable Pulse JSON, verification, CTK compilation, printed Pulse and mid, a synth phrase, file playback and a two-trace scope. The ticket adds the captured reader and reproducible experiments at `ae3a356`. All new JavaScript builder syntax, product APIs, UI changes and toolkit patches below are **proposals**. No production compiler files were changed by the experiments.

Supported design domain:

- A trusted local author using the single-file desktop Chrome workbench. User-written JavaScript runs natively at build time in a dedicated Worker. A preset is a self-contained script using the provided API and ordinary JS functions. It does not need a parser or a server.
- Existing verified Pulse/1 programs including helpers, branches, repeated calls, private state, typed block arguments and all current operations. Raw wire editing remains useful for experiments. The authoring API emits the same grammar.
- One active mono processor with the existing 128-frame audio ABI. Inputs are the built-in phrase, a local recording decoded into memory, or a generated sequence rendered into an AudioBuffer. Host sliders supply finite numeric values. Structural choices specialize the build.
- Optional agent assistance in a connected host. Compilation, browsing, documentation, profiling and listening remain usable offline.

Read the earlier PULSE-001 guide for the full language tutorial. This document walks through the parts you need to change and why.

## The route from an author to a loudspeaker

An intermediate representation (IR) is a program arranged for some particular analysis or transformation. A patch graph explains the musical routing. Pulse explains operations allowed by the service. Mid explains the compiler's implementation of them. Wasm is the executable result. One line in one representation can correspond to many lines in another.

```text
  trusted JS draft                 editable JSON
         |                              |
   author Worker                        |
    /    |      \                       |
 docs  control   wire + source sites    |
       schema        |                  |
                     +------------------+
                     v
          private compiler Worker
          decode -> verify -> Pulse -> mid
             |                  |       |
             |                  |      Wasm
             v                  v       |
          proof           snapshots     |
             \                 /        |
              page / broker <-----------+
                |            module + bytes
       selection, reports       |
       dock + editor       Load & play
                                v
  sequencer or WAV ----> worklet instance ---> gain
```

**Two workers serve different purposes.** The author runs arbitrary JavaScript and may make a mistake such as an endless loop. A disposable author Worker keeps the page responsive and can be terminated. The compiler Worker owns verifier results and executable modules. Putting both jobs in one Worker would let authored code change the compiler's globals. Only accept the author's wire data and display metadata. Route them through the regular verifier. Do not forward an author-supplied module to the audio port. Worker separation helps with reliability here. It is not a hostile-code sandbox.

### Read these files in order

All live paths are relative to the repository root. Within the toolkit discussion, `packages/` and `apps/` start under `compiler-toolkit/` at `3d99208`.

1. `workbench/app.tsx` owns the dock, portal slots, Redux editor slice, `compile`, `select`, `boot`, `Scope` and `App`. Today the page receives text dumps. The new selection belongs next to the accepted revision.
2. `workbench/presets.ts` and `workbench/pulse/programs.mjs` build ordinary JS objects. Find `mapSample`, `delay`, `movingAverage` and `batchAverage`. The fluent frontend should call these construction primitives.
3. `workbench/pulse/src/model.mjs` defines the closed JSON grammar and `OPS` signatures. `verify.mjs` checks names, types, reachability, effects, ranges and budgets. `analysis.mjs` and `u32.mjs` supply arithmetic and graph operations.
4. `workbench/pulse/src/ctk.mjs` contains `buildPulse`, `lowerToMid`, `compileCTK` and `installCTK`. The worker in `workbench/pulse/compiler-ctk.worker.mjs` currently sends only module, printed graphs, proof rows and summary numbers. This is where usable structure is lost.
5. `workbench/audio.ts` creates the graph, including dry/wet routing. `workbench/pulse/processor.worklet.mjs` instantiates the module, copies the input, clears output, runs `process` and clips the result. `workbench/pulse/src/runtime.mjs` and `workbench/check.ts` provide the independent reference comparison.
6. `workbench/build.mjs` makes one HTML document using CTK's `singleHtml` and `packBlob`. The new author Worker and editor assets must be bundled there. Keep the existing worklet data URL path and the private compiler Worker.

## Design the authoring language around emitted operations

A slider is a real DOM control. Its symbolic value in a program represents a future number. Confusing those levels is the easiest mistake to make. The API should keep JS numbers convenient for configuration and require explicit symbolic operations for sample arithmetic.

### Begin with one expression

```js
pulse.program("Half volume")
  .doc({ summary: "Halve every input sample." })
  .process(({ input, output }) => {
    output.write(input.read().mul(0.5))
  })
```

Run this function once **to build the program**. `input.read()` emits a read for the current sample index. The numeric argument to `mul` becomes a typed constant. `output.write` emits a store. There is no JS callback per sample. The same `process` plus `step` shape already used by `mapSample` supplies the bounded repeat. At execution time Wasm runs the helper for each index from 0 through 127.

```text
JS builder          wire recipe              CTK Pulse
input.read()     -> read x input i        -> p.read
0.5              -> const k f32 0.5       -> p.const
x.mul(k)         -> fmul y [x,k]          -> p.fmul
output.write(y)  -> write output i y      -> p.write
```

Use a symbolic value handle with a type, owning builder, block, definition ID and display metadata. Record ordered operations immediately. A value expression graph alone loses writes whose results are unused. For example, removing a store into the delay ring can leave the current output unchanged while destroying tomorrow's echo.

```text
emitBinary(kind, left, right, site):
    signature = OPS[kind]
    rhs = materializeLiteralIfNeeded(right, signature)
    check operands belong to this scope
    id = allocateLegalWireId()
    append op(kind, id, left.id, rhs.id)
    record site and argument slots for this operation
    return symbolicValue(id, signature.result)
```

Use `OPS` as the signature authority. Let `verify` decide final admission. Do not write a second verifier in the editor. A Proxy over the declared parameter names can catch `params.cutof` at access and say “Unknown parameter cutof. Did you mean cutoff?” A symbolic value's primitive conversion hook can report “Use x.mul(0.5) to build a multiplication.” JS object truthiness cannot be intercepted that way. Use explicit `flow.if` for signal-dependent branches.

### A filter with two kinds of control

```js
pulse.program("Resonator")
  .param("feedback", p => p
    .slider(-0.95, 0.95).default(0.72).runtime()
    .doc("Amount of the previous output fed back."))
  .param("delay", p => p
    .choice([64, 128, 256, 512]).default(128)
    .compileTime().unit("samples")
    .doc(d => d
      .title("Delay length")
      .computed("Spacing", ({ value, sampleRate }) =>
        (sampleRate / value).toFixed(1) + " Hz")))
  .state("history", (s, { params }) => s
    .ringBuffer().f32().length(params.delay))
  .process(({ input, output, state, params }) => {
    const x = input.read()
    const old = state.history.oldest()
    const echo = old.mul(params.feedback).name("echo")
    const y = x.add(echo).name("filtered")
    state.history.push(y)
    output.write(y)
  })
```

A positive feedback coefficient smaller than one gives progressively smaller returns. The proposed slider leaves room below unity on both sides. The choices are powers of two because the current recipe wraps with `index AND (length - 1)`. At 512 entries the ring consumes 2,048 bytes, leaving room under the 4,096-byte state policy for the cursor and control. These are preset choices. Other legal Pulse memory shapes remain available.

At build time the delay is a JS integer. The ring helper expands to a region, cursor, mask, reads and ordered writes. At runtime feedback is a symbolic `f32` read. Changing it changes the samples without changing the number of ring slots. The earlier captured Comb preset embeds 0.72 as a constant, so its byte count and instruction ordinal are evidence about that preset only.

### Components, fragments and explicit blocks

```js
const stage = pulse.component("smooth")
  .input("x", "f32")
  .param("a", p => p.f32().default(0.2))
  .state("last", s => s.f32())
  .output("y", "f32")
  .process(({ input, params, state }) => {
    const old = state.last.read()
    const y = old.add(input.x.sub(old).mul(params.a))
    state.last.write(y)
    return { y }
  })

pulse.program("Two poles")
  .use("first", stage)
  .use("second", stage)
  .process(({ input, components, output }) => {
    const a = components.first({ x: input.read() })
    const b = components.second({ x: a.y })
    output.write(b.y)
  })
```

Expand a component into the current builder scope at its call site. Allocate state per named instance. Two calls to the same definition can share a source line but must point to different histories. Keep the display path `first.last` separate from the wire ID. The decoder restricts identifiers to letters, digits and underscores with a valid first character and at most 40 characters. Use short generated IDs and a side table for rich names.

```js
const math = pulse.fragment("math")
  .method("f32", "square", m => m
    .signature("() => f32")
    .doc({ summary: "Multiply the value by itself." })
    .implement(function () { return this.mul(this) }))

pulse.program("Square")
  .with(math)
  .process(({ input, output }) => {
    output.write(input.read().square())
  })
```

The fragment expands into existing operations. It needs no new opcode. Keep extensions on the selected program's method table so one preset cannot change another's language. Use the same declaration for method lookup, completion text and hover examples.

For work that is naturally block-oriented, expose `.block(callback)` in place of the per-sample template. Provide the existing primitive shapes for all functions, blocks, typed arguments, reads, writes, literals, binary operations, direct calls, repeat captures and terminators. Let `flow.if(cond).then(f).else(g).result(type)` build two branches and a join with a typed parameter. Let `repeat(n).initial(value).body(fn)` construct a helper taking the index, accumulator and captures. Translate `each` to a repeat with an unused accumulator as in `mapSample`. Passing an outer value into another block requires explicit edge arguments. Both branch callbacks run during graph construction. Only the selected path executes on a sample.

### Keep source generation separate from processing

```js
pulse.source("Pulse train")
  .sequence(s => s.division("1/8")
    .notes(["C2", "G2", null, "C3"]))
  .voice(({ note, synth }) =>
    synth.sine(note.hz).mul(synth.decay()))
```

Reuse the sample-indexed scheduling in `audio.ts:phrase`. A source declaration builds events and voice recipes. Render the phrase off the audio thread into a buffer at the session sample rate, then use the same looping buffer player as a WAV. A timer-driven sequencer would add scheduling jitter. A source node in the patch graph represents a host producer. It has no Pulse instruction unless the author also runs a processor on it.

### Reference for authoring and docs

- `program(name)` registers a root. `param`, `state`, `use` and `with` declare configuration. `build(ctx => …)` allows ordinary JS loops over specialization choices. `process` or `block` defines the body.
- `component(name)` declares named input and output ports, parameters and state. A fluent `through` call is sugar for connecting a single input and output. `project` collects sources, processors and a patch. Compile the processor chain as one Pulse program so the verifier accounts for the whole kernel.
- `doc(string)`, `doc(object)` and `doc(d => …)` attach documentation to programs, methods, components, parameters, ports and named expressions. Support title, summary, Markdown, equation, examples, related symbols and computed fields. Give every symbol a stable key shared by hover, search and completion.
- `name` supplies a readable label. `watch` marks a requested observation. Listing a symbolic value is free of runtime probes. Showing its samples requires a separate instrumented offline build.
- `source`, `sequence` and `voice` describe the input buffer. Playback, bypass, volume and loading remain imperative host actions. The agent uses these actions through an explicit workbench API.

Run documentation builders once in the author Worker. Keep dynamic callbacks there and request updated computed strings with the current parameter values and sample rate. Return plain structured data. Functions cannot be sent as the report. Render text and approved Markdown with escaping. A dynamic title should update without recompiling DSP.
## How to trace a click

There are four separate questions hiding in “where did this come from?” Give the user named actions instead of a single ambiguous arrow.

| Action | Relation | Example for echo |
|---|---|---|
| Inputs | Definition of each operand | old, feedback |
| Users | Consumers of this result | filtered sample |
| Origin | Earlier representation or author site | p.fmul and the JS call |
| Why | Rule, proof or control condition | Feedback scales the delayed signal |

A compiler transformation can have several origins. A use of a value can occur twice in one instruction. The two operand slots of `x.square()` matter even though they name the same value. A state read has a further distinction. Its address operands are visible, but deciding which earlier write supplied a particular sample requires execution history. Label static edges to the region “may read” or “may write”. Never invent a definite last writer from display order.

### Build the correspondence at construction time

Keep the source text immutable per accepted revision. Give the author Worker a bundled builder prefix and a draft with an identifiable source name. Capture a stack only while constructing instructions, using a fresh Error at the builder boundary. Discard framework frames and subtract the known prefix line count. Record the author frame and its enclosing helpers. A code editor can resolve the reported position to a call expression with its existing syntax tree. A line-only fallback is useful when no span is available.

In `scripts/04-builder.cjs` a Blob Worker inside the existing file page ran ordinary JavaScript and returned `pulse-draft.js:1:18` at the caller of `x.mul(0.72)` in Chrome 138. The experiment used a sourceURL and a short example. Stack formats vary. It did not establish full ranges, a portable stack parser or exact positions after arbitrary rewrites. Keep original draft lines intact. Preserve an explicit component instance stack for repeated helpers, even when the engine omits a frame.

A separate JS parser and interpreter would duplicate browser evaluation and still need to model closure behavior. The editor's syntax tree is for navigation only. If there is no trustworthy author frame, link the wire site and show “No JavaScript position recorded.”

```text
author span + instance path
          |
          | emits one or several operations
          v
wire site (function, block, operation index)
          |
          | graph builder records object identity
          v
Pulse value -------> mid values -------> Wasm rows
          |
          +--------> verifier access row
```

Keep all correspondence outside the closed wire schema. In `buildPulse` iterate over entries with indices. Call `b.loc(where,text)` before constructing each operation, and clear it with `b.loc(null)` before an unrelated operation or generated terminator. Index the emitted object even for `p.write`, where the current code ignores the builder return. Include a separate key for each terminator, block argument and function parameter. They do not all have wire operation indices.

For JSON editing use the editor's JSON syntax tree and the known object path `functions[f].blocks[b].ops[j]`. A pretty-printed copy cannot supply offsets into the user's draft. When converting a JS program to editable JSON, open a new wire draft and clearly change source mode. Do not claim that an arbitrary JSON edit can reconstruct the author's closures.

### Snapshot and selection contracts

These proposed TypeScript types complement `IRLine` and `IRSnapshot` from `packages/workbench/src/adapter.ts`. Use dense local IDs from one capture. Treat printed refs as labels. Both functions in a program may contain `%zero`, and both IRs may contain `%echo`.

```ts
type Key = { revision: number, id: number }
type Span = {
  file: string, from: number, to: number
}
type Site = {
  fn: string, block: string, op: number
}
type Item = {
  id: number
  stage: "patch" | "wire" | "pulse" | "mid" | "wasm"
  fn?: string
  block?: string
  ref?: string
  site?: Site
  frames: Span[]
  instance?: string
  inputs: number[]
  origins: number[]
  rule?: string
}
type Selection = {
  focus: Key
  reason: "click" | "input" | "user" | "origin"
}
```

Use UTF-16 offsets into the exact editor string, with an exclusive end, to match editor positions. Translate stack line and column at one boundary, checking the captured line against the actual source. Store the snapshot row index separately from the text. Give a Wasm instruction a function identity plus an instruction ordinal. Ordinal 26 does not mean binary byte 26.

```text
capture(module):
    assign IDs to functions, blocks, parameters and values
    for each value:
        inputs = IDs of v.args in operand order
        origins = IDs from v.origin() in prior captures
        record v.history(), v.loc, ref and printed line
    add CFG edges from b.succs
    reverse edges into users and derived indexes
    index spans, instance paths, sites and row positions
```

Allocate IDs before resolving edges. This handles loop back edges and forward references. Keep CTK objects in the Worker and send only cloneable snapshots, arrays and strings. Within the worker a Map keyed by actual values preserves identity. For clones walk origins with a visited set to the nearest retained stage. `v.trace().rows` is good explanatory text. Recovering identity by parsing those strings is fragile. Keep distinct inputs and origins even if they happen to display the same text.

### The UI transaction

1. A pointer or keyboard event supplies a position or row key. Find all containing spans, preferring the smallest enclosing call. If the same helper emitted two instances show both instance paths. A blank line with no associated span has no selection.
2. Dispatch one Redux selection action. Save the previous key for **Back**. Compute the direct neighbors, contributing sites and derived rows with memoized selectors. Follow transitive paths only on request, marking visited IDs so loops terminate.
3. Highlight the focus in blue and related rows in sand. Reveal the first match per visible view. If a tab is hidden, add a count badge. Do not switch every tab automatically. Programmatic scrolling and decoration updates never dispatch selection events.
4. The explanation pane shows the expression, input types, component path, lowering rule, associated proof rows and links to consumers. Provide **Go to source**, **Previous origin**, **Next use**, **Back** and **Pin**. Keyboard activation should have the same behavior as a mouse click.
5. Keep the revision on each result. Discard replies for earlier drafts. When editing invalidates positions, freeze the old inspector under its revision or clear it. Never decorate new text with old offsets. Keep “playing” and “inspecting” labels separate.

Generate explanations from facts. For `read ring[k]`, the verifier supplies the interval, region length and access. The layout supplies base 1028 for the original Comb / metal. The mask establishes 0 through 127, so the greatest accessed byte is `1028 + 4 * 127 + 3 = 1539`. The region ends there. A useful explanation reads “The mask keeps k inside the ring. Mid multiplies k by four because each float occupies four bytes.” No language model is needed for this statement.

## Which graph belongs on screen?

### Patch view for routing

```text
[Phrase or WAV] ----+----------------------> [Dry]
                    |                          |
                    v                          v
                 [Comb] -> [Drive] -> [Wet] -> Mix
                    ^                          |
               feedback knob                Master
```

Use a node per named source, component instance, parameter group and sink. Ports carry names and signal types. Dragging a component to a new screen position changes layout only. Selecting a port filters the graph to that signal's neighborhood. A loop through a stateful delay crosses time. Draw a labeled dashed edge rather than presenting an instantaneous cycle as a valid pure expression.

### Value view for arithmetic

```text
cursor --> AND 127 --> ring[k] ----+
                                   v
feedback ----------------------> multiply
                                   |
input[i] -----------------------> add --> output[i]
                                   |
                                   +----> ring[k] write
```

Start with the selected value in the middle column, definitions on the left and consumers on the right. Order operands by argument slot and consumers by block order. Show an expandable boundary for a call, state region or merge. This layout needs only the reverse index and SVG connectors between real buttons. A general force simulation makes neighboring nodes move when the reader expands one. For a whole-function view, group nodes by block and collapse repeated components first. Keep text search available for every value, including hidden nodes.

### Control flow for branches and loops

```text
Batch step (Pulse)          process (mid)

       entry                   entry
      /     \                    |
 complete  continue          repeat <---+
      \     /                    |      |
       finish                    +------+
                                 |
                                end
```

A control-flow graph (CFG) answers which block may execute next. A data-flow edge answers which definition supplies a value. Keep separate view switches. In Pulse the verifier requires acyclic ordinary control flow. The trusted mid lowerer introduces the loop for `repeat`. Its back edge is a reason to inspect lowering, not a failed Pulse check.

Reuse `cfgSvg(snapshot, selectedRef)` from `@go-go-golems/ctk-workbench/page`. It consumes the function name, IR, lines and blocks. Each block stores its first line and successor names. The renderer provides `data-ref` hooks for visible values. In the batch mid helper our experiment counted 71 values and 54 clickable SVG rows. The current renderer limits each block preview to 14 lines. Keep the compact overview and provide “Open full block” from every block header, including a collapsed tail. Add an accessible block identifier and activation callback in the shared renderer for both Pulse and CTK's existing CFG tab.

The C workbench already builds the right snapshot in `apps/workbench/src/ctk.ts:printFunction`. Move this generic printer to the workbench package and export it through a compiler-side entry with type-only toolkit imports. Have both apps use it. Avoid pulling the C compiler into Pulse. For the proof of concept, the ticket script duplicates just the small lines-and-blocks projection because the function currently lives inside the C app.

### Arrange the views

```text
+---------------------------------------------------+
| Preset   Compile   Load   Stop   A/B   revision   |
+-----------------+------------------+--------------+
| JS | Wire | Doc | Scope | Patch    | Controls     |
|                 |                  | Why | Agent  |
| clickable code  | selected signal  | operands     |
|                 |                  | proof / uses |
+-----------------+------------------+--------------+
| Pulse | Mid | Wasm | Values | CFG | Profile       |
| function / block / selected instruction    Back   |
+---------------------------------------------------+
```

Reuse the existing `Dock`, React portals, `R`, `C` and `T`. Add **Trace** to Listen and Lowering. A narrow display needs a selection breadcrumb on the active tab so a source jump remains reversible. The current `titles` and `slots` arrays are positional. Change them to stable view IDs before adding tabs to avoid connecting a panel to the wrong slot.

For static listings reuse CTK `highlight(code, "ir")` and `highlight(code, "wat")` in `packages/workbench/src/page/md.ts`. It emits token classes but no semantic IDs. Keep clickable row identity on the enclosing element. For editable JS and JSON, bundle CodeMirror 6 with its JS and JSON languages, view, state and autocomplete packages via pnpm. Implement a completion source over the declaration registry and decorations over unmodified document positions. A textarea and colored overlay would duplicate cursor, selection and scrolling work. This editor integration is proposed and has not been installed in the ticket.

Use an off-white ground `#FCFCFA`, ink `#252729`, muted blue opcodes `#355F79`, plum SSA refs `#664F76`, brown literals `#9B593D` and green strings `#386145`. Reserve red for errors and the small brand mark. Pair the focus fill with an inset rule, linked values with underlines, and generated instructions with a labeled marker. Maintain a separate dark palette against the dock's existing dark surface.
## From mid to actual Wasm

The current compiler already returns `bytes`, `module`, `source`, `mid` and `emitted`. Displaying the real instructions requires retaining results currently thrown away. Use `emitted.funcs[].body` with `instrText(ins)` from `@go-go-golems/ctk-backend/wasm`. Read the listing code in `apps/workbench/src/ctk.ts` for structured indentation and function signatures.

Give the Wasm panel an **Instructions** view, a **Bytes** view and **Download .wasm**. Show function names, signatures, local declarations, exports, memory limits and the ordinal beside each instruction. Derive the hex grid and download from the actual encoded Uint8Array. Use a Blob for download and release the URL after use. Label the readable view “instruction listing”. A display listing with omitted module syntax is not necessarily round-trippable WAT.

### Where provenance stops today

In `packages/backend/src/wasm/structure.ts`, the compiler maps SSA values to tree nodes. An SSA operand can be nested directly into an expression or materialized in a local. A constant may be emitted at each use. Structured loops and branches can introduce instructions with no direct source expression.

`emit.ts:emitTree` already returns parallel `body` and `locs` arrays and its `locOf` follows an origin path. But the ordinary instruction construction in `structure.ts` does not attach the contributing mid position, and `pipeline.ts:emitFunction` extracts only `body`. Merely sending the existing `emitted` object would not restore line tracing.

The experiment temporarily marked ordinary instruction nodes and rematerialized constants using the first located ancestor. It used `keepTree` and invoked `emitTree` on the retained tree to observe the otherwise discarded locations. Here is the measured result for the same wire labels before and after that change.

| Function | Original locations | Tagged tree |
|---|---:|---:|
| Comb process | 0 / 18 | 7 / 18 |
| Comb step | 0 / 47 | 39 / 47 |
| Batch process | 0 / 18 | 7 / 18 |
| Batch step | 0 / 88 | 64 / 88 |

These are counts of instructions with a recorded **wire site**. They measure coverage on two programs. They do not prove unique provenance or mapping accuracy for every optimization. Both programs include structural instructions that should remain distinguishable from authored arithmetic.

### The small shared change to land

1. In `structure.ts`, build operands first, then associate the parent tree node with its own contributing mid value. Preserve origin identity through the existing builder origin API. Scope and clear it so nested operands and the next unrelated instruction cannot inherit it. Apply the same rule to rematerialized constants. Where a move has several contributors retain that set.
2. In `emit.ts`, retain the contributing tree node or origin IDs beside the existing locations for inspection builds. When `local.set` and `local.get` combine into `local.tee`, combine their contributors too. Structural instructions may have none. The chosen location is only a display hint.
3. In `pipeline.ts`, expose the aligned arrays on `EmittedWasm` from the same emission that generated the executable. Do not repeat the probe's second emit in the product. Resolve clones back to captured mid IDs before serializing. Keep ambiguous links visible.
4. If byte-level selection is desired, add an optional instruction range collector to `encode.ts`. Record start and end as the encoder writes each instruction and translate body-relative positions after size prefixes are known. Never derive offsets from the printed mnemonic length. This supports both Pulse and CTK's C output view.
5. Exercise the shared change with a multiplied value, a materialized constant and one synthetic branch. Confirm code still executes correctly and every mapping indexes its emitted body. Follow the toolkit's own contribution and testing instructions when landing the changes, then advance the submodule pin.

An opcode search would be simpler but cannot tell which of two identical multiplications a selected source line produced. The backend knows exactly when it makes each instruction. That is the right place to keep the association.

## Live sliders without resetting the sound

Today the host owns input at byte 0 and output at byte 512. Private state starts at byte 1024. The verifier lays it out in declaration order. No live parameter region exists. Compiling every slider motion would rebuild the kernel and erase the delay history precisely when the musician wants to hear a continuous change.

For the prototype, reserve ordinary one-element `f32` state declarations for runtime controls in the generated program. Bind a knob to a generated declaration, never to a user-supplied byte address. The Pulse grammar and the one-page worklet ABI remain intact. A later service with read-only parameter authority would need an explicit region. In this design a control slot is writable private state and the host overwrites it at block entry.

```text
build:
    generate a uniquely named state slot per live control
    read slot in process, pass value as a repeat capture
    verify the finished wire program
    resolve each slot against verified.regions
    emit control binding with name, type, base, default

load:
    initialize control values before the first block
    create typed views once, from verified layout
    associate the new audio port with its build revision

on slider input:
    update the display and the accepted control vector
    send revision, control ID and numeric value to player

on audio block:
    copy pending values into the private control slots
    run the ordinary verified process function
```

The compiler checks that each generated binding names a distinct scalar region of the expected type and lies entirely in the verified state allocation. The broker and processor use only the accepted binding table. Reject unknown or non-finite updates at the port and enforce declared ranges. Keep file inputs and raw wire programs free of guessed slider bindings. A forged document label must not select an address.

Reading a parameter once per block and passing it as a capture reduces repeated memory reads. Each capture uses a helper parameter. The existing limit is 12 parameters including index and accumulator. When a helper's signature is full, emit ordinary state reads at the use site instead of silently dropping controls. Let verification charge their actual work. Include generated slots in the 4,096-byte state bar.

For `smooth({milliseconds})`, generate a previous-value slot and a one-pole update inside the sample loop. Compute the coefficient from the actual sample rate and requested time constant in the host. After one time constant the remaining step error should be about 37 percent. This gives the knob a musical meaning across devices. An unsmoothed slider applies at the next block boundary.

Compile-time choices such as delay length can change the layout and proof. Mark them **Rebuild**. Keep existing playback running until the user loads the new revision. Live updates target only the matching loaded revision. Maintain the knob values separately from the module ID so performance results and agent suggestions can record the exact listening state.

## Protocol and ownership

Extend the existing install request. Keep a single compiler entry for wire input, whether it came from the editor or a builder. The following names describe proposed messages.

```text
author -> page
  built { id, wire, sites, controls, docs, patch }

page -> compiler
  install { id, wire, sites, controls }

compiler -> page
  installed { id, module, report, bindings, summary }
  rejected  { id, error }

page -> compiler
  inspect { id, fn, stage }
  benchmark { id, source, sampleRate, controls }
  profile { id, source, sampleRate, controls }

compiler -> page
  snapshot { id, fn, stage, lines, blocks, items }
  measured { id, configuration, results }

page -> active processor port
  setParameter { id, control, value }
```

Keep the latest accepted compiler objects in the Worker. Return a small summary immediately and serialize function details when requested. Cache snapshots in Redux by revision, stage and function. Store modules, audio nodes, large sample buffers and Workers outside Redux, as the current `kernel` and Player already do. No network query layer is needed for these messages. Use structured cloning for the module and transfer a copy of bytes if the Worker still needs its original.

The site table, docs and patch diagram are descriptive inputs. Resolve their references against the verified program before using them. A mismatch can make a display link unavailable but must not alter emitted arithmetic or proof facts. Cap source and metadata payloads before accepting them into the UI. Use the existing wire cap for wire text and derive independent display limits from the largest bundled preset and a measured editor memory budget before enabling external project imports.

## Profiling without misleading the listener

Three numbers answer three different questions. Displaying them in a single “CPU” gauge would conflate a static bound, a throughput measurement and real-time scheduling.

- **Admission** is the verifier's worst-path work and allocated state. Comb / metal uses 2,436 abstract units and 516 bytes. The 195-byte executable size tells us how much code was emitted.
- **Bench** estimates the cost of running a particular executable on a particular input in an offline Worker. Report the sample rate, input, control values, backend, revision, number of blocks, elapsed time and what the timer includes.
- **Live** shows the actual context rate, block duration, processed blocks, traps, clipped samples and non-finite samples. The current processor already branches on these conditions. Aggregate counters locally and send a snapshot on request. If no measured browser render load is available say “Unavailable”. Do not substitute a guessed CPU percentage.

### An offline benchmark you can defend

Use a fresh instance of the accepted module. Make a copy of a decoded loop or the synth buffer before passing it to the Worker so playback retains its buffer. For each block, write samples and control slots, clear output, execute `process`, and consume the result. A checksum outside the timed section helps detect accidental silence. Name the metric “block processing including copies” if copies are timed. Keep verification, compilation and instantiation timings separate.

```text
audioSeconds = blocks * frames / sampleRate
blockBudget = frames / sampleRate
meanSeconds = elapsedSeconds / blocks
realtimeFactor = audioSeconds / elapsedSeconds
offlineBudgetPercent = 100 * meanSeconds / blockBudget
```

At 48 kHz the budget is roughly 2.667 ms per block. For timing, measure clock resolution first. Accumulate blocks until one tick contributes less relative uncertainty than the digits shown. For example, if each endpoint can be off by one tick, a sample covering more than 200 ticks bounds that rounding contribution below one percent. A percentile of batch means is not a percentile of individual callbacks. Only offer per-block percentiles when clock resolution supports those observations. Report warm-up separately and use an identical input window for algorithm comparisons. No speed result is claimed by the ticket.

### Which blocks ran?

Use the existing `profileMid` and `readProfile` exports from `@go-go-golems/ctk-mid`. Read `packages/mid/src/instrument/profile.ts` and `read.ts`. This request needs a dedicated **offline instrumented artifact**. The profile pass adds counter memory and its timed mode adds a clock import. The live worklet expects one page and no imports.

```text
{ir, shell} = lowerToMid(verified)
layout = profileMid(ir, shell, {mode: "blocks"})
binary = encode(emitModule(shell, ir).module)
instance = instantiate offline with its own memory
run the selected blocks
region = bytes(memory, layout.base, layout.bytes)
profile = readProfile(layout, region)
```

In the ticket experiment, four consecutive zero-input blocks cover exactly one 512-sample batch. The instrumented memory was 131,072 bytes. The counters showed four `process` calls and 512 `step` calls. The branch took `continue` 511 times and `complete` once. The `finish` block ran 512 times. These are measured counts from the instrumented artifact. They establish why the multiply in `complete` contributes much less frequently than the comb multiply.

Show counts beside CFG blocks and as editor gutter annotations. Keep operation counts, elapsed time and estimated work distinct. A block count multiplied by its number of values is a work proxy. It is not an instruction-level clock. Record instrumented runs separately because the counting instructions add overhead.

## An optional coding agent

The design reference is PULSE-001's `sources/formskate/app/ui/agent.jsx`, especially `runEval`, `instructions`, `context` and `AgentView`. The useful interaction is a conversation beside the editor with inspectable actions. Pulse already has a structured selection and measurement model. Give the agent those same tools so “explain this” resolves the exact selected object.

```js
const view = await lab.inspect(selection)
const proof = await lab.proof(view.site)
const edit = await lab.proposeEdit({
  baseRevision: view.revision,
  changes: [{ from, to, insert }]
})
const preview = await lab.compilePreview(edit)
await lab.compare(current, preview, {
  source: "phrase", metric: "clippedSamples"
})
```

Present the diff, intended control change, compile diagnostics and comparison configuration together. A draft changed since the proposal needs a fresh preview. Apply text only after review. Compiling authored JavaScript executes code, so show the generated script before running an agent's new draft. Leave audio installation under the user's Load button.

The offline file currently has `connect-src 'none'`. Keep that default. For a connected deployment add an optional host bridge to an authenticated service that owns provider credentials and streams responses. Expose a restricted set of project tools, with the current selection and requested excerpts as context. Avoid sending a local WAV when counts or a spectrum suffice. A simple local “Explain” panel using rules, docs and proof rows works without an agent or a credential.

## Implementation sequence for the intern

### 1. Deliver one vertical trace before adding syntax

Start with the existing Comb / metal wire preset. Add `workbench/inspection.ts` for snapshot indexing and `workbench/TracePanel.tsx` for the selection UI. Extend `compiler-ctk.worker.mjs` to retain the current artifact. Show Pulse, mid, inputs, uses and the proof row for `old`. Confirm that changing presets cannot select a stale row. The ticket reader gives you a concrete target.

### 2. Make the graph navigable

Add `workbench/GraphPanel.tsx` for patch, value and CFG modes. Share the snapshot printer and expose full-block navigation in CTK. Reuse the existing dock layout machinery. Start on Batch / 512 and follow the join from both incoming branches. Ensure the keyboard path can reach a row omitted by the condensed drawing.

### 3. Add JavaScript, docs and runtime controls

Add `workbench/builder.ts`, `author.worker.ts` and `Editor.tsx`. Bundle the author worker with the existing build. Start with Gain, convert Comb, then add two instances of a reusable smoother. Keep the remaining presets accessible as wire programs during conversion. Teach the generated state layout to `audio.ts`, `processor.worklet.mjs` and the offline harness together. Compare the unchanged filter history during a feedback drag with the deliberately reset history after a delay change.

### 4. Close the Wasm gap and expose performance

Land the shared backend changes and update the submodule. Add `WasmPanel.tsx`, `bench.ts` and `PerformancePanel.tsx` under `workbench/`. Show the real multiply, mixed-origin operations and generated rows. Run a plain benchmark and a separate block profile. The batch count experiment is a short acceptance check tied to the algorithm's period.

### 5. Finish the input and assistant experience

Add source recipes to the existing buffer producer. Connect the agent panel through the optional host only after a human can inspect a selection, preview a change, compare a render and load it manually. This keeps reasoning and playback behavior identical whether an edit came from the user or the assistant.

### Reproduce the investigation

With the pinned submodule and Node 24 available, run from the repository root. The short pattern below selects the ticket created on December 12.

```sh
git submodule update --init compiler-toolkit
pnpm --dir workbench install --frozen-lockfile
pnpm --dir workbench build
T=$(echo ttmp/2026/12/12/PULSE-002--*)
node "$T/scripts/01-trace.mjs"
```

The script bundles `02-measure.ts` twice, varying the in-memory tree construction, and writes `design-doc/trace.html` using `03-reader.html`. It leaves both checkouts untouched apart from regenerating that ticket artifact. If the pinned source changes, inspect the string replacements before interpreting results. The separate `04-builder.cjs` takes an absolute path to an installed Playwright package and uses local Chrome to check a native JS stack frame.

### Later

- Full WAT round-tripping needs a dedicated text writer or bundled converter. The instruction listing and bytes cover inspection first.
- Exact dynamic last-writer traces require a bounded memory-event recorder. Ordinary provenance cannot answer which historical sample wrote a slot.
- A whole-program optimizer timeline can use `tk.instruments.trace` when Pulse has optional optimization stages worth comparing.
- Per-instruction CPU attribution needs engine-level measurement. Block counts and offline throughput answer the initial performance questions.
- A general plugin marketplace and hostile-code isolation need a separate trust design. Local authoring and optional reviewed agent changes are the intended prototype.
