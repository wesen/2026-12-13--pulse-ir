---
Title: Compiling and mounting React applications through CTK
Ticket: PATCHOS-022
Status: complete
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://compiler-toolkit/apps/js/src/front/generate.ts
      Note: Source compiler
    - Path: repo://compiler-toolkit/apps/js/src/runtime.ts
      Note: Host execution
    - Path: repo://workbench/bytecode.ts
      Note: CTK transport and source positions
    - Path: repo://workbench/workstation/ReactSession.tsx
      Note: React host and scope lifetime
    - Path: repo://workbench/workstation/apps/examples.ts
      Note: Three complete JSX applications
    - Path: repo://workbench/workstation/desktop.ts
      Note: Mount boundary
    - Path: repo://workbench/workstation/jsx.ts
      Note: Component compiler
ExternalSources: []
Summary: How a JSX string becomes CTK bytecode, crosses ui.mount, calls real services and renders through React.
LastUpdated: 2026-12-12T18:45:23.397046863-05:00
WhatFor: ""
WhenToUse: ""
---

# Compiling and mounting React applications through CTK

## What changes at the window boundary

A PatchOS package has an identity, a list of requested capabilities, windows and named programs. In the original Counter the desktop's `ui.mount` input has a window number and the string `@main/view`. The service uses the window's bound package to find a widget tree. A model worker interprets its handlers, evaluates expressions and sends a snapshot to `View.tsx`. The CTK graph in `analysis.ts` verifies dependencies. React has no access to the author's component because there is no component in that package.

In this ticket the unit of execution is a JavaScript function compiled by CTK. A new package can contain a React component with closures, hooks and event handlers. A mount message carries its executable program. The UI service translates that program to CTK's ign intermediate representation and invokes it with a small set of host bindings. React creates the DOM and manages reconciliation. Files, the synthesizer and the compiler remain services. The existing declarative program still runs in its worker and provides the lower-trust option for data-only applications.

## Supported input and contract

The author is trusted to run JavaScript on this computer. The outer document is a PatchSDK builder script. Each `.react(window, jsx)` argument is a self-contained script string in CTK's synchronous JavaScript subset with JSX. It defines function components and calls `publish(Component)` once. It can capture local variables in that script. It cannot close over the outer builder. Pass package resources by name. The component receives `{os, input}`. React, JSON and ordinary selected built-ins come from the host. Use Promise continuations for OS calls.

```js
const { app } = PatchSDK
publish(app("local.counter").title("Counter")
  .window("main", { title: "Counter" })
  .react("main", `
    function Counter() {
      const [count, setCount] = React.useState(0)
      return <button onClick={() => setCount(n => n + 1)}>{count}</button>
    }
    publish(Counter)
  `).build())
```

The first publish in execution order returns package data from the author worker. The inner publish runs only at mount and supplies a React component to that window. These are separate scopes. Passing a JavaScript function as a message would lose its lexical environment and fail structured cloning. Sending source and evaluating it on the desktop would bypass CTK and the instruction inspector. Use bytecode as the transport and translate it at the receiving end.

```text
App Studio / shipped examples
   |  builder JS                     author worker
   +-------------------------------> PatchSDK.app(...).react(...).build()
                                            | JSX text
                                    browser compiler worker
                                     Sucrase -> Acorn -> CTK compileSource
                                            | ctk-js/1
registry.launch -> desktop.openWindow -> ui.mount(id, program, executable)
                                            |
                                      translate -> ign
                                            |
                                      HostRuntime.main
                                            | publish
                                React component + props.os
                                   |                 |
                           hooks and events      broker grants
                                                     |
                                       files / dialogs / synth -> compiler
```

## Build and transport

The code in `compiler-toolkit/apps/js/src/front/generate.ts` accepts plain JavaScript. Lower JSX with Sucrase's classic React transform in production mode. Preserve normal JavaScript so unsupported constructs receive CTK diagnostics. Sucrase worked in an esbuild browser bundle and kept a three-line JSX probe on three lines. A Node build alone cannot support editing offline. The transform and Acorn must be present inside the packed page. CTK's synchronous function key uses Node's SHA-256. Supply the same digest with a browser library in the existing toolkit build integration. Web Crypto is asynchronous and would require changing the synchronous compiler interface.

The initial React experiment in PATCHOS-021 measured 33,224 bytes for a verbose serialization of seven functions. A subsequent twelve-function Inventory probe occupied 72,574 bytes. Repeated instruction metadata would consume the kernel's existing 131,072-byte program budget quickly. Carry each function once, use its address to identify it, serialize positions as entries and factor the bytecode table out of each instruction. Keep the constants, handlers, implicit operands derived from CTK's opcode table, symbol annotations, register counts and function identity needed to reconstruct the Program. Measure the real programs after the change. Use CTK's function verifier, translation results and instruction printer. Do not silently omit a refused nested callback.

```text
build(package)
    for each executable component
        js = transform(component.jsx)
        result = compileSource(js)
        report any refused function at build
        package.programs[name] = encode(result.program, component.jsx)
    check existing package and per-program limits
    return package

mount(request)
    resolve window and check selected program against its bound package
    reconstruct CTK Program from request.executable
    translate all functions and check skipped functions
    run root with one HostRuntime for this window
    publish exactly one component
    render with window-owned service functions
```

Compiled instructions contain positions in transformed JS. Keep the author's JSX visible and show the corresponding source line where available. A bytecode offset identifies an instruction within a function. An ign value may share an origin with other values because one bytecode instruction can require several IR operations. Use CTK's own textual IR. Never present these listings as machine instructions.

## Execution and authority

A React component and its handlers must use the desktop's React instance to share the active hooks dispatcher. Moving components to a worker would require an additional renderer and an event protocol. This prototype uses the host thread. **Treat executable windows as trusted local code.** The globals supplied to HostRuntime are a convenience, not sandboxing. Grants restrict calls through PatchOS. They cannot contain arbitrary code that reaches browser objects. Prevent automatic execution of restored or imported programs without consent. Bind approval to the actual package being opened. Compile or check incoming code as data before mounting it. Model-worker apps keep their present trust model.

Use the existing `policy.work` budget for CTK interpreter fuel per invocation. This limits interpreter loops. It cannot interrupt a blocking host call or guarantee an overall render deadline. Keep authoring and compilation in terminable workers under `os/host.ts`. Rely on the existing pending, rate and program budgets. Never put grant objects, DOM handles, closures or runtime instances in Redux, messages or exported packages.

| Component API | Behavior |
| --- | --- |
| `os.call(alias, method, input)` | Promise backed by the owner's declared grant. Record the package and program as sender and handler. |
| `os.watch(alias, method, notify)` | Subscribe through a granted service. Return an effect cleanup function. Close even when the grant reply arrives after unmount. |
| `os.program(name)` | Resolve a resource in this window's package. Use Score and Frame without capturing the builder. |
| `os.Scope` | Host canvas component scoped to the process. Use Frame to draw synth samples. |

The host owns the session lifetime. Stop streams and abort outstanding requests when a window closes. A second window can share the same owner, so releasing a single session cannot depend on the final process exit. React handles effect cleanup. Retain the existing audio teardown and grant revocation paths. Changing focus must preserve hook state.

## How to trace a program

1. In `workbench/workstation/sdk.ts` and `runtime.ts` follow the builder into the installed package. Compare `models[].view` with `programs[].name`. The dialect selects execution.
2. In `desktop.ts` follow registry launch, creation and mount. The broker clones the input. Confirm that the executable itself appears in the recorded input, even after the window closes if capture was enabled.
3. In `main.tsx` locate the mounted session and the React window content. The host keeps the live function outside Redux. Inspect through `ui.inspect`, which returns only serializable data.
4. In `apps/Live.tsx` and `apps/listings.ts` use the existing Listing / YAML renderer. Show source, bytecode, ign, per-function call counts and assets. Keep the full package in Programs. No hook internals are required.
5. In `instrument.ts` follow the Score and current notes into the synth. Pulse compilation and audio worklet execution stay independent of the CTK JS interpreter.

## Integration cases

- **Counter** checks that a hook closure survives two clicks and separate launches have independent state.
- **Inventory** exercises controlled inputs, keyed lists, confirmation, a file watch, save and load with content revisions. The permission dialog selects the directory. Test a real round trip in the offline desktop.
- **Synth Studio** keeps the sixteen-step Score, waveform display, gate and pitch edits, tempo, wave and tone. Play sends the selected notes and Score. Inspect the captured request and the child compiler invocation.
- **Art Tools** exercises the existing declarative runtime. A migration of every native desktop tool would obscure the executable window boundary.

## Milestones and review

Commit the design, compiler and transport, service and renderer, then applications and Inspector evidence. Run type checking, the packed build and focused workstation checks from `workbench`. Exercise the single HTML file in offline Chromium. Preserve screenshots and actual results in the diary. The design is complete when a component edited in App Studio runs through the same path as the three shipped applications.

## Later

- Native async functions and generators need resumable CTK execution. The selected programs use promises.
- A hostile-code sandbox needs isolation beyond the shared React host.
- General npm imports and class components are outside the self-contained component grammar.
- A Wasm backend for JS would require a host object interface. Audio retains its existing Wasm compilation.

## Implementation notes and measured results

### Read the running program

Refresh the [local workstation](http://127.0.0.1:8173/patchos.html) or open `workbench/workstation/dist/patchos.html`. Launch Counter. Click Increment twice. Use the `</>` button in its title bar. The Inspector selects the live application instance. You can distinguish two otherwise identical counters by the window number and process ID.

- **JSX** is the component source as received by the compiler. **Package** is the outer builder script. For example, the Synth Studio builder interpolates the initial notes before compiling the component. The JSX therefore contains the concrete initial values.
- **Calls** shows the invocation count of each interpreted function. Select a name to inspect that function in **ign IR**. Expand a row with an origin to read the bytecode instruction and its offset within that function. Some compiler-generated operations have no bytecode source.
- **Bytecode** groups instructions by function. Expand a row marked `L` to read the corresponding JSX line. The mapping uses CTK positions in Sucrase's output and relies on preserved line breaks. It does not recover original columns. YAML shows the full serialized value even when a section is selected.
- **Assets** appears when a window's package also supplies programs for services. In Synth Studio, compare the Score under Assets with the Score sent on Play. The latter travels with the current pitch, gate and waveform arguments.

![Opening an instruction at its JSX source](../sources/screenshots/022-bytecode.png)

For request history, start **Capture bodies** before launching a new window. Select `desktop → ui.mount` and inspect Input. Under `$.executable` the request contains a complete `ctk-js/1` object. The accompanying program name remains the reference into the bound bundle. A closed window cannot answer `ui.inspect`. Previously recorded requests remain readable until eviction or clearing. Stop capture when finished. Captures can include application text and file contents.

### Exact representation at the service boundary

The diagram below abbreviates the first function. Instruction symbols refer to operands whose names CTK preserves, such as a runtime operation. Both the instructions and the position records are arrays in the wire format.

```text
ui.mount
  id                  window number
  program             "@main/react"
  executable
    name              "@main/react"
    dialect           "ctk-js/1"
    wire
      jsx             inner script
      root            address of main
      strict          CTK strictness flag
      functions[]
        id, name, address, key
        parameterCount, registerCount
        constants, handlers
        positions[]   [bytecode offset, transformed JS offset, JSX line]
        code[]        [offset, size, opcode, scale, operands, symbols]
```

The browser compiler is pinned to the JS frontend in the CTK submodule. `workbench/toolkit.mjs` rewrites only the synchronous hashing dependency during browser bundling. A toolkit upgrade should review this hook and the bytecode table together. Rebuild installed executable packages if their bytecode differs. The checked version deliberately refuses to execute a stored artifact that no longer matches the compiler output for its JSX. Startup leaves an incompatible registration out of the launcher and reports the diagnostic to the console.

The registry assigns each registration a generation. The desktop passes that number on launch, and the registry compares it with the resolved package. This prevents an old consent dialog from approving an intervening replacement with the same ID. Shipped examples without permissions can run immediately. Other executable packages require approval even with an empty service list. The stored outer source is available for editing. Building it is a separate trusted action.

### Code tour

| Path under workbench | Entry point | Review question |
| --- | --- | --- |
| `workstation/sdk.ts` | `app().react` | Which window names the program? |
| `workstation/runtime.ts` | `author`, `checkPackage`, `compileWindows` | Is the input an author script or a serialized package? |
| `workstation/jsx.ts` | `compileComponent` | Were any nested functions refused? |
| `bytecode.ts` | `encode`, `decode`, `bytecodeListing` | How does the pinned opcode table recover instruction types? |
| `workstation/desktop.ts` | `registry.launch`, `desktop.openWindow`, `ui.mount` | Does the cloned executable match the selected window? |
| `workstation/ReactSession.tsx` | `startReact` | What can a component call, and what closes with its window? |
| `workstation/main.tsx` | `windows`, `allocate`, `release` | Where is the stable element stored? |
| `workstation/apps/Live.tsx` | `ComponentProgram` | Which values are snapshots and which change with execution? |
| `workstation/apps/Data.tsx` | `packageLanguage`, `Code` | How do template strings and IR listings share the viewer? |
| `workstation/apps/examples.ts` | `examples` | How do the three components express user interactions? |
| `workstation/apps/views.ts` | `viewExamples`, `instrumentPrograms` | Which Score and Frame resources are shared with the declarative demos? |

### Reproduce the measurements

Run the following commands from the repository root with the submodule checked out and pnpm dependencies installed. The browser script takes a local Playwright module directory and starts Chrome in an offline, disposable context.

```sh
cd workbench
pnpm typecheck
pnpm workstation
pnpm check:workstation
pnpm check:os
cd ..
node ttmp/2026/12/12/PATCHOS-022--*/scripts/01-components.cjs /path/to/playwright
```

The final packed file measured 2,037,568 bytes, up 562,104 bytes from the pre-ticket page. The table measures UTF-8 JSON for the executable wire alone. It excludes the outer manifest, capture metadata and any additional Score or Frame resource.

| Application | Translated functions | Wire bytes |
| --- | ---: | ---: |
| Counter | 5 | 7,359 |
| Inventory | 24 | 53,142 |
| Synth Studio | 22 | 49,988 |

The measured programs fit the original program budget without changing kernel limits. The browser exercised the actual React dispatcher, IndexedDB file services, synth compiler and AudioWorklet. The Calls table counts interpreter entries. It does not establish a CPU percentage or a per-function execution time. See the [diary](../reference/01-diary.md) for the screenshot sequence and failure notes.
