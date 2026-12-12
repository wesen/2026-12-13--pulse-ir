---
Title: Diary
Ticket: PATCHOS-013
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/os/Melody.tsx
      Note: Integration and verification
    - Path: repo://workbench/os/Source.tsx
      Note: Integration and verification
    - Path: repo://workbench/os/author.ts
      Note: Implementation
    - Path: repo://workbench/os/author.worker.ts
      Note: Integration and verification
    - Path: repo://workbench/os/rack.ts
      Note: Integration and verification
    - Path: repo://workbench/os/roundtrip.mjs
      Note: Integration and verification
    - Path: repo://workbench/os/score.ts
      Note: Integration and verification
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:41:11.428439681-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary
**User prompt (verbatim)**

can we have them all with a JS API to create the AST< to make them more readable? also, toggling steps in the bass does mute the step, but i can't seem to edit the bassline itself? maybe i'm missing something

## Step 1. JavaScript builders and editable melodies

A user who clicks the second step wants to hear a note. In the original bass score, the second step fails the hit test. Removing it from a mute list cannot make that predicate true. The same problem occurs when the user wants to raise a single pitch while preserving a repeating rule. The language needs to distinguish the default calculation from a deliberate exception.

### Prompt Context

**User prompt** See PATCHOS-001 diary, Step 2, for the verbatim series request.

**Assistant interpretation** Edit rests and pitches and generate the service programs with JavaScript.

**Inferred user intent** How can programs and note edits share a source of truth?

**Starting revision** `80081cd`. This entry and the implementation share the milestone commit.

### What I did

- `workbench/os/author.ts`
- `workbench/os/author.worker.ts`
- `workbench/os/Source.tsx`
- `workbench/os/Melody.tsx`
- `workbench/os/score.ts`
- `workbench/os/roundtrip.mjs`
- `workbench/os/rack.ts`

An abstract syntax tree describes the operations that a service knows how to execute. For instance, the expression `add(36, mod("i", 4))` builds `["add",36,["mod","i",4]]`. The inner call constructs an array. No remainder is calculated in JavaScript. The score verifier later compiles this array into an evaluator that receives a different index for each step. A lambda passed to pitch runs once at authoring time and can compose expression constructors. A callback passed to use can add several overrides as a reusable fragment.

### Why

Compile into the existing five languages. Directly evaluating JavaScript in the audio callback would bypass the verifier and retain user code during playback.

### What worked

Ran `pnpm typecheck && pnpm check:os && pnpm os` from workbench. The offline Chrome exercise changed step two to G2, step one to E2 and step four to a rest. It built a separate 123 BPM square wave program, verified it and applied it while playing. The first pitch read back as MIDI 60. The worker count returned to five. Structural comparisons passed for six projects times five dialects plus seventeen Pulse presets. A unit check inserted MIDI 69 into a rest and measured 440 Hz in the plan.

### What didn't work

The first browser run reported Invalid Snapshot payload. A queued frame from the previous voice failed its token check after replacement. Keep that check and report the error only while the same voice is active. Chrome also rejected new Function with an EvalError under the offline content security policy. The worker now uses the existing Blob source mechanism. Node's test harness can still compile test bodies directly. A truncated check piped into head produced EPIPE and the full rerun passed.

### What I learned

Frame and Aggregate use the same numeric constructors with different input names. UI offers widget and on methods for ordered controls and handler bodies. Pulse already has block, state, repeat and region access constructors. The printer emits calls to those existing constructors. Reading a project only formats data. Build JSON explicitly creates a Blob worker containing the body, receives the tree over a port and terminates the worker. The editor keeps custom JS locally. From JSON regenerates source when a graphical edit makes that JS stale.

### What was tricky to build

The UI stores explicit notes by zero-based index. A missing key evaluates the score expression. A key with a null value forces a rest. A number specifies the final MIDI pitch. The mute list suppresses any of those cases without erasing the override. The selected pitch is recovered from the plan using `69 + 12 log2(hz / 440)` and rounded to its originating integer. The inverse relation lets the UI display a note name without expanding the plan that crosses the audio service boundary.

### What warrants a second pair of eyes

JavaScript is trusted author code. A worker separates computation from the UI but offers no general security isolation. Only installed trees are exported. Comments, function names, fragments and custom JS bodies cannot be reconstructed from the AST. The pitch selector uses absolute semitone pitches and the transport replaces its voice on each edit.

### What should be done in the future

Explore richer note articulations once the fixed voice has a use for them.

### Code review instructions

Start with `workbench/os/author.ts` near line 19 and follow the sequence below. The full report is in go-go-parc under `Projects/2026/12/12/PROJECT REPORT - PATCHOS-013 JavaScript builders and editable melodies - A Technical Deep Dive.md`.

### Technical details

JavaScript → AST → verified program → installation
