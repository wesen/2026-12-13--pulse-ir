# PatchOS and Pulse

PatchOS is a programmable desktop that runs in a browser. You can open a synthesizer, edit its application code, inspect the instructions a window is running, and trace a request from that window to an audio service. The desktop, compiler workers and audio processor fit in one offline HTML file.

[Roadmap](ROADMAP.md) · [Application examples](workbench/workstation/apps/examples.ts) · [How JSX reaches the UI server](ttmp/2026/12/12/PATCHOS-022--executable-ctk-javascript-windows-for-patchos/design-doc/01-compiling-and-mounting-react-applications-through-ctk.md) · [Pulse audio guide](workbench/README.md)

![Synth Studio running in the PatchOS workstation](ttmp/2026/12/12/PATCHOS-022--executable-ctk-javascript-windows-for-patchos/sources/screenshots/022-studio.png)

## Run the workstation

Use Node 24, pnpm 10 and Git. Start at the repository root. The submodule supplies the compiler sources used by the build.

```sh
git submodule update --init compiler-toolkit
cd workbench
pnpm install --frozen-lockfile
pnpm workstation
```

Open `workbench/workstation/dist/patchos.html` in Chrome. The installed page runs locally. Choose **Play** inside Synth Studio to start audio. Use only trusted application code. JavaScript components execute in the desktop's React environment and can use host objects.

There are three builds. Commands below run in `workbench/`. The two desktop files have the same name in different directories.

| Build | Command | Output |
| --- | --- | --- |
| Current PatchOS workstation | `pnpm workstation` | `workstation/dist/patchos.html` |
| Pulse audio compiler and workbench | `pnpm build` | `dist/pulse.html` |
| Earlier PatchOS service desktop | `pnpm os` | `dist/patchos.html` |

## Follow one program

1. Launch **Counter** twice. Increment one window and check the other. Each mount has its own component state.
2. Choose **View source and IR** in the first window's title bar. In **Bytecode**, expand an instruction to find the JSX line. In **Calls**, choose a function to inspect its `ign` intermediate representation (IR). The call count records invocations.
3. Open **System Inspector** and enable **Capture bodies** before launching **Inventory**. Save the inventory, load it again and inspect the storage requests. Body capture can reveal application data.
4. Open **App Studio**, select **Counter**, edit the button text and choose **Build & verify**. Compare **Package IR** with the source. **Install** registers the result. The separate **Counter · View IR** example shows the declarative UI path.

## Who does the work?

```text
PatchSDK builder -> package with JSX and requested services
      compiler worker -> CTK bytecode and source positions
          ui.mount -> ign -> React component and handlers
                               |
                            os.call
                               |
                         service broker
                        /              \
                 file service       audio service
                                         |
                            Pulse -> Mid -> Wasm
                                         |
                                    AudioWorklet
```

The outer `publish` in [Counter](workbench/workstation/apps/examples.ts) returns a package to the author worker. The inner `publish(Counter)` registers a component when the UI server starts its executable. The [compiler worker](workbench/workstation/jsx.ts) transforms JSX, then the [program encoder](workbench/bytecode.ts) preserves the instructions and positions. The [React session](workbench/workstation/ReactSession.tsx) runs those instructions through the compiler toolkit's JavaScript host runtime. React owns rendering and hooks.

The [broker](workbench/os/kernel.ts) checks service permissions and records requests. [Pulse](workbench/pulse/src/ctk.mjs) compiles the signal processing code into WebAssembly. Changing a React control and executing the audio processor are separate operations. The standalone Pulse workbench exposes the audio graph, source origins, generated Wasm and profiling tools.

## Working on the project

- Start with [the roadmap](ROADMAP.md) for current capabilities, missing JavaScript features and the next application milestones.
- Read [the desktop service](workbench/workstation/desktop.ts) for launch and mounting, [package handling](workbench/workstation/runtime.ts) for compilation and verification, and [the live inspector](workbench/workstation/apps/Live.tsx) for the running program.
- From `workbench/` run `pnpm check:workstation` for the package and runtime examples. Use `pnpm check:os` for the earlier desktop and `pnpm check` for Pulse.
