---
Title: Diary
Ticket: PATCHOS-005
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/audio.ts
      Note: Integration and verification
    - Path: repo://workbench/os/check.ts
      Note: Integration and verification
    - Path: repo://workbench/os/compiler.worker.ts
      Note: Integration and verification
    - Path: repo://workbench/os/voice.ts
      Note: Implementation
    - Path: repo://workbench/pulse/processor.worklet.mjs
      Note: Integration and verification
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:49.952676091-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Audio service and voice lifecycle

Preparing an instrument involves at least two asynchronous operations. The compiler must finish, then Web Audio must load the processor and acknowledge initialization. A click on Stop may arrive during either operation. The observable question is whether the old job can start sound after that click.

### Prompt Context

**User prompt** See PATCHOS-001 diary, Step 2, for the verbatim series request.

**Assistant interpretation** Run Gain and moving average, reject unsafe Pulse and stop a pending replacement.

**Inferred user intent** When is a new audio processor safe to hear?

**Starting revision** `ac6d146`. This entry and the implementation share the milestone commit.

### What I did

- `workbench/os/voice.ts`
- `workbench/os/compiler.worker.ts`
- `workbench/audio.ts`
- `workbench/pulse/processor.worklet.mjs`
- `workbench/os/check.ts`

At preparation the service validates the plan, invalidates previous preparation and remembers a serial. It compiles the inert Pulse text in a dedicated worker. The worker constructs the module from its own verifier and obtains the control layout from verified regions. The client supplies a desired value and never supplies its memory address.

### Why

Use installCTK and inspect in the compiler worker. Reserve a candidate, then confirm activation against the current generation. A single mutable module would let late compilation replace a newer voice.

### What worked

Ran `pnpm typecheck && pnpm check:os && pnpm os` from workbench. A controlled promise held compilation open until after the broker delivered Stop. Resolving the promise left both live and staged empty. Two independent Wasm instances executed process, with 128 bytes for Gain and 241 bytes for Average / 4. The packaged page with compiler and processor reached 941,905 bytes.

### What didn't work

The delayed compiler returned an artifact after Stop by construction. The preparation rejected that obsolete result. A malformed empty Pulse document also failed installation. The test does not require speakers or timing assumptions.

### What I learned

Stopping a computation releases resources. Invalidating its right to publish a result is a different operation. A worker can finish after a cancellation request. A serial comparison handles that late response even if the compiler could not interrupt its current synchronous pass. A control message checks the active token so a delayed change cannot alter a replacement program.

### What was tricky to build

Activation creates a player with a muted master gain. A successful readiness message is one condition for activation. The service must still own the same candidate and pending player, and the request must remain live. Only then does it retire the previous player and raise the new master gain. An aborted request closes its pending player. The candidate deadline covers a client that prepares successfully but never returns to activate.

### What warrants a second pair of eyes

The unit check covers the compilation race. An AudioContext can still be suspended by browser policy. Test actual readiness and output on a mounted page before drawing conclusions about sound. The service is scoped to one installed project and one live voice.

### What should be done in the future

Next milestone — Synth score compiler and transport.

### Code review instructions

Start with `workbench/os/voice.ts` near line 42 and follow the sequence below. The full report is in go-go-parc under `Projects/2026/12/12/PROJECT REPORT - PATCHOS-005 Audio service and voice lifecycle - A Technical Deep Dive.md`.

### Technical details

Prepare → verified candidate → activation → worklet ready → live controls
