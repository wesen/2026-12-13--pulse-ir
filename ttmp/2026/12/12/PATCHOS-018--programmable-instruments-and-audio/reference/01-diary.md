---
Title: Diary
Ticket: PATCHOS-018
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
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
