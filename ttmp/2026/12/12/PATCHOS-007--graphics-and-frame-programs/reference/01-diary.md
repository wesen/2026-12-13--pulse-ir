---
Title: Diary
Ticket: PATCHOS-007
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/os/frame.ts
      Note: Implementation
    - Path: repo://workbench/os/frame.worker.ts
      Note: Integration and verification
    - Path: repo://workbench/os/rack.ts
      Note: Integration and verification
    - Path: repo://workbench/os/surface.tsx
      Note: Integration and verification
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:50.780345678-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Graphics and Frame programs

At 48 kHz the audio callback executes 375 times per second. A display updating thirty times per second has no use for a queue of all those buffers. It needs an observation of the current signal with an explicit upper bound on computation.

### Prompt Context

**User prompt** See PATCHOS-001 diary, Step 2, for the verbatim series request.

**Assistant interpretation** Render two different programs and keep the previous display after a rejected replacement.

**Inferred user intent** What can a visualization compute from an audio signal without receiving the live voice?

**Starting revision** `748b252`. This entry and the implementation share the milestone commit.

### What I did

- `workbench/os/frame.ts`
- `workbench/os/frame.worker.ts`
- `workbench/os/surface.tsx`
- `workbench/os/rack.ts`

The host reads 256 time-domain values from the output analyser and takes every fourth value to form a 64-element vector. It computes the square root of the mean of the squared selected samples. This RMS describes the snapshot. It is independent of the offline RMS over the full render. A single transient between the selected points can be absent from this view.

### Why

Use a worker to interpret numeric expressions for each sample. Keep only the newest pending input, and draw a checked display list. A fixed waveform widget would make the visualization algorithm part of the host.

### What worked

Ran `pnpm typecheck && pnpm check:os && pnpm os` from workbench. A constant half-scale vector generated exactly 64 positions in each case. At index one the points were [10,147.5] and [10,40]. Counting expression nodes across the vector gave work estimates of 512 and 640. A name outside the Frame environment failed verification.

### What didn't work

The negative test replaced the index with an unknown binding. There was no runtime exception in the accepted examples. A coordinate computed from a large but finite expression is still subject to a runtime range check.

### What I learned

The broker checks the active voice token before dispatch. The request handler owns a private worker connection. During a slow evaluation the host skips further observations. When the result returns, the host checks the current voice again before drawing. Rejecting stale replies at that point prevents a delayed image of the old voice appearing over a replacement. The renderer receives geometry and never gives the program a Canvas context.

### What was tricky to build

A Frame program has two scalar expressions, a color and a primitive type. At point i the interpreter binds the index, sample, RMS and time. The default horizontal coordinate is ten times i. With a sample of one half, the line has height coordinate 80 + 135 × 0.5 = 147.5. The second program squares the sample and uses 145 − 420 × 0.25 = 40. The visual difference therefore comes from both the mathematical operation and the drawing primitive.

### What warrants a second pair of eyes

Taking every fourth sample is a display approximation. It can miss peaks and introduce aliasing. The demo offers a bounded visualization rather than a precision waveform editor. The inspector must label this feed separately from full-buffer measurements.

### What should be done in the future

Next milestone — Telemetry and aggregate programs.

### Code review instructions

Start with `workbench/os/frame.ts` near line 1 and follow the sequence below. The full report is in go-go-parc under `Projects/2026/12/12/PROJECT REPORT - PATCHOS-007 Graphics and Frame programs - A Technical Deep Dive.md`.

### Technical details

Analysis snapshot → Frame interpreter → primitives → canvas
