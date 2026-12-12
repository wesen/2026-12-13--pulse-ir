---
Title: Intern guide to programmable instruments and audio
Ticket: PATCHOS-018
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-014--patchos-workstation-v3/sources/patchos-workstation.md
      Note: Normative handbook
    - Path: repo://workbench/audio.ts
      Note: Current implementation reference
    - Path: repo://workbench/os/Melody.tsx
      Note: Current implementation reference
    - Path: repo://workbench/os/voice.ts
      Note: Current implementation reference
    - Path: repo://workbench/pulse/src/verify.mjs
      Note: Current implementation reference
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T15:42:26.299538212-05:00
WhatFor: ""
WhenToUse: ""
---

# Intern guide to programmable instruments and audio

This is the implementation guide for milestone 4 of PatchOS Workstation. The design baseline is commit 5181e4f. New paths below are proposed under workbench/workstation. Existing paths are relative to workbench unless otherwise indicated. For the complete schemas consult the imported patchos-workstation.md in PATCHOS-014, sections 10, 12.7. The walkthroughs describe acceptance targets. Measured outcomes belong in the implementation diary.

## Why the waveform and filter have different update paths

In the previous desktop, a host component built the grid and the UI interpreter knew four messages. A slider could send SetTone because the host had explicitly registered that method. A waveform button could not express its request. This milestone moves the decision about what the button means into the application. The underlying signal path explains why the requests have different effects.

The supported inputs are bounded Score programs, finite musical parameters, permitted audio sources and Pulse/1 processors that pass the existing verifier. Use the contract table in §10.2 and the builder listings in §§10.3–4 and 12.7. Keep the initial phrase transport. Sample-accurate controller scheduling and MIDI need a different input protocol.

```text
grid button -> Action updates pattern -> instrument.play
                                            |
       Score parameters -> note plan -> phrase samples
                                            |
       Pulse wire -> verifier -> CTK -> Wasm worklet
                                            |
                        status and scope <- voice
```

The phrase buffer already contains samples of an oscillator. Changing a saw to a triangle requires new samples. The filter instead reads a control cell once per audio block. Writing a validated coefficient there preserves the preceding sample. Distinguish a score edit, a live control update and a processor replacement in the package model. The generic renderer only sees buttons, selects, sliders and surfaces.

## Reading the audio code

Start with `workbench/audio.ts`. The existing phrase renderer computes a mono buffer for a bounded list of events. At 120 beats per minute an eighth note lasts a quarter second. At 48 kHz it occupies 12,000 samples. Sixteen steps therefore occupy 192,000 samples, or 1,500 blocks of 128. The display timer should read audio time. Depending on it to schedule notes would couple playback to the window's repaint rate.

The older `workbench/os/score.ts` builds a one-pole filter. It loads previous output p and current input x, computes `p + a × (x - p)`, and saves the result. At a coefficient of one the output follows the input. A small coefficient reduces the size of each change. The state cell survives block boundaries. An update that silently replaces the processor would lose that history.

`pulse/src/verify.mjs` validates permitted accesses and computes a worst-path work bound before `pulse/src/ctk.mjs` lowers a typed graph into Mid and Wasm. The compiled module exposes memory and process. The worklet in `pulse/processor.worklet.mjs` copies input, installs current slots, calls process and reads the output. Reuse that path unchanged wherever possible. A Score program returns inert data and cannot establish the validity of a processor.

## Public API and resource ownership

- `audio.enable` needs a trusted user gesture. A click processed later by an asynchronous worker is not proof that the browser unlocked audio.
- `synth.create({name})` provisions an instrument. `instrument.play` accepts a Score program, parameters, effect and controls. Resolve a successful status only after Audio acknowledges readiness.
- `instrument.setParam` checks a control name, value and active revision. Route the call to the matching voice, with bounds derived from control metadata.
- `instrument.stop` supersedes pending starts. `instrument.watch` and `instrument.scope` supply scoped status and bounded waveform streams. UI subscribers can be slow without blocking audio.
- `audio.install` and `audio.createVoice` are service operations. Keep one context where possible and close voice-owned nodes independently. Inspect the current `Player.stop` before sharing it. Closing its context would otherwise silence other apps.

## Implementing replacement

In `workstation/audio.ts` adapt the ownership logic in `os/voice.ts`. Use a generation to identify a pending request and an active voice identity to identify updates. Preparing B while A plays requires both at once.

```text
request play:
    capture the next desired generation
    build bounded events and verify the effect
    prepare a silent voice and await readiness
    if superseded or revoked, dispose of the candidate
    apply the latest permitted controls
    promote the candidate and release the old voice
request stop:
    invalidate the desired generation
    cancel staged work and release active resources
```

A compile promise may resolve after Stop. Testing cancellation only before compilation misses this case. A second race occurs when Tone changes between preparing B and activating it. Store the latest desired controls and reconcile them against B's declared slots at promotion. Keep A audible if a new program fails verification.

In `workstation/apps/` build Synth Studio with the same SDK used for the counter. Represent the pattern as typed data. Give every step a stable key. Bind its index through a typed capture. Toggle a rest, change pitch, adjust tempo and add waveform selection entirely within the application. Implement Music Player through the same voice lifecycle with a selected audio file as source.

## Evidence for review

Demonstrate a package-only change by adding an oscillator choice and importing the bundle into an unchanged desktop. Trace the method names and actual processor revision. Compare a control update with a new score and show where the identity changes. Inspect a nonzero scope, then rapidly alternate Play and Stop. Close one of two instruments and verify that the other remains active. Retain separate evidence for audio graph execution and physical listening.

## Build and handoff

Initialize the compiler-toolkit submodule, run `pnpm install --frozen-lockfile` from workbench, then use `pnpm typecheck` and the planned `pnpm workstation` target. Open workstation/dist/patchos.html in Chromium. Keep a small browser exercise under this ticket's scripts directory. Record the observed result, program revision and limitations against UI-03, AUDIO-01, AUDIO-02 in the diary. Refer to PATCHOS-014 for dependencies across the five milestones.
