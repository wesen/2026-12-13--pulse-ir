---
Title: Implementation diary
Ticket: PATCHOS-040
Status: active
Topics:
    - patchos
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Preserve explicit types before erasure and lower selected functions to typed Wasm entries. The guide is delivered. Implementation is intentionally deferred at the user’s request."
LastUpdated: 2026-12-13T23:43:33.071924034-05:00
WhatFor: ""
WhenToUse: ""
---

# Implementation diary

## Step 1: Preserve typed facts before erasure

I compared the JS frontend, tjs and the standalone typed compiler. The design confines typed semantics to explicitly checked regions and leaves JS and React interoperability at a checked call boundary.

### Prompt Context

**User prompt (verbatim):**

> ok, create a docmgr ticket for 1 and 2. and another one for the typed frontend / IR to help compile typescript down. For each ticket, Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable.
>
>
> Then, implement the ticket 1 and 2. commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill)

**Scope clarification (verbatim):** "Implement optimizations 1 and 2, design the typed frontend for later"

**Assistant interpretation:** Document a proposed frontend and IR without enabling the language.

**Inferred user intent:** Provide a concrete route to fixed representations and sealed records that an intern can implement later.

**Commit (code):** Design and probe only.

### What I did

- Wrote the guide and collected the erasure probe under `scripts/01-erasure.cjs`.
- Uploaded the PDF to `/ai/2026/12/13/PATCHOS-040` with `remarquee upload bundle`.

### Why

Choosing i32 or f32 changes observable arithmetic. A layout declaration also needs ownership and construction rules.

### What worked

Both typed inputs compiled with Sucrase. The cloud command reported `OK: uploaded PATCHOS-040 Typed TypeScript frontend and IR for hosted WebAssembly.pdf -> /ai/2026/12/13/PATCHOS-040`.

### What didn't work

`node ../<ticket>/scripts/01-erasure.cjs` showed `api: "undefined"` for the locally installed TypeScript entry and `same: true` for the transformed bodies. Type stripping alone loses the requested semantics.

### What I learned

The current tjs integer path is speculative. Retrying a typed body after a field write is unsound.

### What was tricky to build

Separating fixed layouts from JavaScript structural types requires checking at allocation and at the boundary. The worked Particle layout derives its stride from four f32 fields.

### What warrants a second pair of eyes

Check the proposed scalar overflow and rounding contracts before committing to them in the SDK.

### What should be done in the future

Start with a browser parser probe and one numeric leaf when this ticket is scheduled. Implementation was deferred by explicit instruction.

### Code review instructions

Read the worked mix, Particle and Counter examples together with the serialized probe result.

### Technical details

The typed compiler uses local variables and f32 bit patterns. The proposed hosted frontend instead extends shared tjs and mid lowering.
