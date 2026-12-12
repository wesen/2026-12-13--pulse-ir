---
Title: Diary
Ticket: PATCHOS-004
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/os/check.ts
      Note: Integration and verification
    - Path: repo://workbench/os/language.ts
      Note: Integration and verification
    - Path: repo://workbench/os/ui.ts
      Note: Implementation
    - Path: repo://workbench/os/ui.worker.ts
      Note: Integration and verification
    - Path: repo://workbench/os/view.tsx
      Note: Integration and verification
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:49.57389823-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Programmable View and Event service

Consider a counter that increments a field and notifies another service. The renderer knows that a pointer activated a button. It need not know which field to increment, which arithmetic to use or whether the operation should send a message. Those decisions are data in the installed program.

### Prompt Context

**User prompt** See PATCHOS-001 diary, Step 2, for the verbatim series request.

**Assistant interpretation** Run an installed counter, reject invalid handlers and demonstrate denied delivery.

**Inferred user intent** Can a button change state and issue a checked request after the author exits?

**Starting revision** `e714add`. This entry and the implementation share the milestone commit.

### What I did

- `workbench/os/ui.ts`
- `workbench/os/ui.worker.ts`
- `workbench/os/language.ts`
- `workbench/os/view.tsx`
- `workbench/os/check.ts`

A UI document contains a View and an Event table. Each interactive tuple declares its widget kind, label and handler name. The verifier collects the names and requires the table to have exactly those keys. A passive label instead refers to a field. This distinction prevents a misspelled field from becoming an invocation at run time.

### Why

Verify references and effects before installation. Interpret a turn against copied state and publish the outbox only on success. Rendering an ordinary React callback per action would hide the operation from inspection.

### What worked

Ran `pnpm check:os && pnpm os` from workbench. The first Count turn returned tone 0.18, count one and exactly one Ping with a null payload. The kernel delivered the outbox entry and recorded a reply. Replacing Ping with Install failed verification. Packing the UI worker increased the initial document from 816,419 to 818,666 bytes.

### What didn't work

The negative case fails at the send vocabulary check. It does not require a live broker to reject an operation outside the language. The integration exercise then checks delivery with an actual grant.

### What I learned

The numeric compiler returns closures over constants, known field names and arithmetic selected from a closed table. It never compiles source text supplied by an imported document. The recursion depth and node count bound the cost of evaluation because the grammar has no unbounded loops. The same expression form can compute a pitch or a plotted height with a different set of allowed names. Event operations remain specific to UI. The renderer uses ordinary React text nodes and typed inputs.

### What was tricky to build

Count starts at zero. Its first step assigns the sum of count and one. The next appends a Ping effect. The interpreter runs these steps against a private record. Arithmetic checks finiteness, and the only numeric control sent to Synth is constrained to the Tone interval. State becomes visible after evaluation. The returned outbox then passes to the trusted caller. Local success and downstream authorization are separate events. A revoked destination may reject a Ping after the counter has advanced.

### What warrants a second pair of eyes

This first View is a flat ordered group of widgets with a fixed state schema. The trusted host supplies the transport status. General nested layouts and arbitrary user-defined state are outside this first grammar. Inspect a failed turn for accidental writes before extending it.

### What should be done in the future

Next milestone — Audio service and voice lifecycle.

### Code review instructions

Start with `workbench/os/ui.ts` near line 24 and follow the sequence below. The full report is in go-go-parc under `Projects/2026/12/12/PROJECT REPORT - PATCHOS-004 Programmable View and Event service - A Technical Deep Dive.md`.

### Technical details

DOM event → Event program → state and effects → renderer and broker
