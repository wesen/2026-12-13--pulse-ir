---
Title: Diary
Ticket: PATCHOS-006
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/os/compiler.worker.ts
      Note: Integration and verification
    - Path: repo://workbench/os/rack.ts
      Note: Integration and verification
    - Path: repo://workbench/os/score.ts
      Note: Implementation
    - Path: repo://workbench/os/synth.ts
      Note: Integration and verification
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:50.383764211-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Synth score compiler and transport

The first audible application begins with a predicate over integers. At step i it sounds a note when the remainder of five times i divided by sixteen is less than five. Evaluating that program gives a predictable test of the complete service path.

### Prompt Context

**User prompt** See PATCHOS-001 diary, Step 2, for the verbatim series request.

**Assistant interpretation** Play the sixteen-step bass line, vary Tone in place and stop through the broker.

**Inferred user intent** How does a score produce a real program and a loop of notes?

**Starting revision** `82065f8`. This entry and the implementation share the milestone commit.

### What I did

- `workbench/os/score.ts`
- `workbench/os/synth.ts`
- `workbench/os/rack.ts`
- `workbench/os/compiler.worker.ts`

The remainder sequence begins 0, 5, 10, 15, 4. Since five and sixteen have no common divisor larger than one, multiplication visits every residue exactly once. Exactly five residues pass the condition. The pitch rule adds three semitones for each increment of i modulo four to MIDI note 36. A step without a hit occupies time in the plan even though it produces no samples. A tempo of 110 gives an eighth note lasting 30/110 seconds.

### Why

Evaluate score expressions into a phrase plan and construct a Pulse filter with the existing builder. Ask Audio to verify and activate it. A list of recorded notes alone could not express a rhythm algorithm.

### What worked

Ran `pnpm typecheck && pnpm check:os && pnpm os` from workbench. The arithmetic produced hits at indices 0, 4, 7, 10 and 13. CTK emitted 180 bytes. The broker delivered Play, Prepare, Activate, SetTone and Tone. An offline Chrome run of scripts/01-browser.cjs reached Playing, accepted 0.44 and returned to Stopped. No author worker participated.

### What didn't work

The first Chrome check timed out at Prepare. Extending the observation through the request deadline showed Request timeout. All three workers had handlers. Removing the Wasm module from the MessageChannel result and returning the encoded bytes restored delivery. The trusted host now compiles those bytes asynchronously. This isolates the failing payload change without establishing a browser-wide cloning rule.

### What I learned

The score revision chooses an immutable text snapshot from trusted project state. The desired generation belongs to the running synth session. Two Play requests for the same text still need separate generations. An older reply cannot safely activate merely because the editor text is unchanged. Audio issues a candidate token for the same reason. The worker that created the score never receives the control grant.

### What was tricky to build

The score worker returns two distinct products. It emits a plan for the existing phrase renderer and uses the Pulse wire builder to construct a one-pole filter. For input x and previous output p the update is p + a(x − p). A small positive a retains a large part of the preceding value. The processor writes the result to the output and the last-value region. Tone changes a separate scalar region so no filter history is erased. The compiler identifies the tone slot only after the normal region checks.

### What warrants a second pair of eyes

The recompilation at the trusted boundary costs an extra compile operation. Recheck browser playback in the integrated desktop. This milestone supports a looped mono phrase and a fixed one-pole generator, leaving custom Pulse replacement to IR Studio.

### What should be done in the future

Next milestone — Graphics and Frame programs.

### Code review instructions

Start with `workbench/os/score.ts` near line 1 and follow the sequence below. The full report is in go-go-parc under `Projects/2026/12/12/PROJECT REPORT - PATCHOS-006 Synth score compiler and transport - A Technical Deep Dive.md`.

### Technical details

Play → Score → plan and Pulse → prepare → activate → status
