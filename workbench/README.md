# Pulse audio workbench

From the repository root, use Node 24 and pnpm 10.

```sh
git submodule update --init compiler-toolkit
cd workbench
pnpm install --frozen-lockfile
pnpm build
```

Open **dist/pulse.html** directly in Chrome. Choose **Load & play** to run the synth or **Open WAV** then **Load & play** for a local loop. Toggle **Wet** to hear dry input. Presets replace the draft. Editing leaves the playing revision alone until the next load. Use Ctrl/Cmd+Enter to compile and **Layout → Lowering** to compare the graphs.

`pnpm check` compares CTK with the interpreter across the preset bank. The [intern guide](../ttmp/2026/12/12/PULSE-001--pulse-browser-workbench/design-doc/01-building-the-pulse-audio-workbench.md) explains the compiler and audio graph.
