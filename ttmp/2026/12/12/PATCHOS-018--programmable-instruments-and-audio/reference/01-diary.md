---
Title: Diary
Ticket: PATCHOS-018
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/workstation/Scope.tsx
      Note: Implementation
    - Path: repo://workbench/workstation/View.tsx
      Note: Implementation
    - Path: repo://workbench/workstation/apps/examples.ts
      Note: Implementation
    - Path: repo://workbench/workstation/instrument.ts
      Note: Implementation
    - Path: repo://workbench/workstation/sdk.ts
      Note: Implementation
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T15:42:26.776619537-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Specify programmable instruments and audio

In the previous desktop, a host component built the grid and the UI interpreter knew four messages. A slider could send SetTone because the host had explicitly registered that method. A waveform button could not express its request. This milestone moves the decision about what the button means into the application. The underlying signal path explains why the requests have different effects.

### Prompt Context

**User prompt** See PATCHOS-015 Step 1 for the verbatim request.

**Assistant interpretation** Compose the sequencer using ordinary View and Action.

**Inferred user intent** Run Score and verified Pulse with lifecycle controls.

**Commit (code)** 5181e4f is the starting design revision.

### What I did

Read handbook §§10, 12.7 and compared os/voice.ts audio.ts pulse/src/verify.mjs os/Melody.tsx under workbench with the requested behavior. Wrote the intern guide and staged the exit criteria.

### Why

The supported inputs are bounded Score programs, finite musical parameters, permitted audio sources and Pulse/1 processors that pass the existing verifier. Use the contract table in §10.2 and the builder listings in §§10.3–4 and 12.7. Keep the initial phrase transport. Sample-accurate controller scheduling and MIDI need a different input protocol.

### What worked

Confirmed the handbook import and ticket links. Reviewed Form Skate app/skate.css and workbench/document.mjs.

### What didn't work

No design command failed. The API examples are targets for implementation.

### What I learned

In `workstation/apps/` build Synth Studio with the same SDK used for the counter. Represent the pattern as typed data. Give every step a stable key. Bind its index through a typed capture. Toggle a rest, change pitch, adjust tempo and add waveform selection entirely within the application. Implement Music Player through the same voice lifecycle with a selected audio file as source.

### What was tricky to build

Separating the host and package responsibility is central to Programmable instruments and audio.

### What warrants a second pair of eyes

Demonstrate a package-only change by adding an oscillator choice and importing the bundle into an unchanged desktop. Trace the method names and actual processor revision. Compare a control update with a new score and show where the identity changes. Inspect a nonzero scope, then rapidly alternate Play and Stop. Close one of two instruments and verify that the other remains active. Retain separate evidence for audio graph execution and physical listening.

### What should be done in the future

Compose the sequencer using ordinary View and Action. Then run score and verified pulse with lifecycle controls.

### Code review instructions

Read design-doc and start with workbench/os/voice.ts.

### Technical details

UI-03, AUDIO-01, AUDIO-02 are the primary gates.
## Step 2. Implement programmable instruments and audio

Built a regular Synth Studio package, Score note emitter, per-owner transport, shared Web Audio context, looping file player and output monitor. Reused the Pulse Player in workbench/audio.ts.

### Prompt Context

**User prompt** See PATCHOS-015 Step 1.

**Assistant interpretation** Compose the sequencer using ordinary View and Action.

**Inferred user intent** Run Score and verified Pulse with lifecycle controls.

**Commit (code)** This entry accompanies the milestone implementation. See the next checkpoint or the parent changelog for its commit.

### What I did

- workbench/workstation/instrument.ts
- workbench/workstation/Scope.tsx
- workbench/workstation/View.tsx
- workbench/workstation/sdk.ts
- workbench/workstation/apps/examples.ts
- workbench/workstation/apps/Music.tsx

### Why

In the previous desktop, a host component built the grid and the UI interpreter knew four messages. A slider could send SetTone because the host had explicitly registered that method. A waveform button could not express its request. This milestone moves the decision about what the button means into the application. The underlying signal path explains why the requests have different effects.

### What worked

Offline Chrome edited a pitch, gate and waveform, measured peak 0.342 at 48000 Hz through 180 bytes of Wasm after 24 worklet blocks, moved Tone and verified Stop during preparation returned idle.

### What didn't work

A Blob worklet failed offline. The first statistics request omitted the mandatory revision, showing zero blocks despite a nonzero scope.

### What I learned

Reused the data URL form from os/rack.ts and sent the active revision. Each started player owns its nodes and pending ready promise. A generation guard rejects superseded compiles.

### What was tricky to build

Built a regular Synth Studio package, Score note emitter, per-owner transport, shared Web Audio context, looping file player and output monitor. Reused the Pulse Player in workbench/audio.ts.

### What warrants a second pair of eyes

Add dynamic stream subscriptions, static Score index proofs and independent audio fixture comparison.

### What should be done in the future

Keep the remaining acceptance evidence open until it is demonstrated. Run inspectable typed workflows and service reports

### Code review instructions

Run pnpm typecheck and pnpm workstation under workbench. From the repository root run node with scripts/01-browser.cjs in this ticket followed by the path to Playwright. Inspect instrument.ts first.

### Technical details

UI-03, AUDIO-01, AUDIO-02 · Handbook sections 10, 12.7. Reused the data URL form from os/rack.ts and sent the active revision. Each started player owns its nodes and pending ready promise. A generation guard rejects superseded compiles.

## Step 3. Bind Frame to the live analyser

Synth Studio now supplies its own waveform geometry as Frame IR.

### Prompt Context

**User prompt** “make sure this is a slick OS, visually and implementation wise. we are breaking new ground, no quality compromise”

**Assistant interpretation** Bind Frame to the live analyser.

**Inferred user intent** Keep the workbench programmable and legible.

**Commit (code)** See the parent changelog for the implementation commit.

### What I did

Added pairs and geometry statements to the public builder and a bounded presenter.

### Why

Instrument authors can change rendering by editing package code.

### What worked

The fixture emitted 127 segments from 128 points and Chrome reported 12 blocks at 48 kHz before Stop.

### What didn't work

The pairs callback emitted into the outer block. The next run exhausted the fixture budget by charging literal containers.

### What I learned

Capture the commands written by the callback. Charge instructions, expressions and iterations for Frame.

### What was tricky to build

The callback uses its enclosing builder. The loop body has to preserve its own index.

### What warrants a second pair of eyes

Review complex geometry and background redraw costs.

### What should be done in the future

Extend general subscription handling beyond direct presentation.

### Code review instructions

Review frame.ts and Scope.tsx. Run pnpm check:workstation and the offline audio script.

### Technical details

The latest sample buffer is downsampled to 128 points without putting audio blocks in Redux.

### Workstation evidence

Captured in Chrome at 1440 × 900. See the baseline report in PATCHOS-014 for the recorded interaction and its limitations.

![Audio](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-audio.png)

![Stats](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-stats.png)

![Score](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-score.png)
