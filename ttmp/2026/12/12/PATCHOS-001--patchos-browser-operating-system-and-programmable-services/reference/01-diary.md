---
Title: Diary
Ticket: PATCHOS-001
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-001--patchos-browser-operating-system-and-programmable-services/scripts/01-browser.cjs
      Note: Offline verification and figure capture
    - Path: repo://workbench/os/README.md
      Note: Build and operating instructions
    - Path: repo://workbench/os/author.ts
      Note: Authoring and tree generation
    - Path: repo://workbench/os/rack.ts
      Note: Application ownership and IPC
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:09:01.090029213-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Import the brief and identify the first runnable path

### Prompt Context

**User prompt** (verbatim)

> Ok, now let's create a new workbench, but reusing as much as code as possible, and potentially refactoring it to make the new project more streamlined elegant simple composable .
>
> It's now building a "full OS" around this concept.  Create a new docmgr ticket, and import ~/Downloads/patchos-design.md and read it, and then repeat in your own words what we want to build, concisely, and how you think you will get there.

**Assistant interpretation** Capture the handoff and summarize the intended build before changing code.

**Inferred user intent** Preserve the useful parts of Pulse and extend service-local programming to an entire desktop.

### What I did

Created PATCHOS-001, copied the supplied Markdown into sources, compared it byte for byte and reviewed the design against the current Pulse checkout.

### Why

The success criterion is an operating application after the author exits. A direct Play callback would bypass the installed event program and the authority checks.

### What worked

The source is 119,582 bytes. The current tree at 5aeed0a already includes a linked editor, graph views and performance reports beyond the brief's 5db3037 baseline.

### What didn't work

No import issue. The brief's baseline cannot describe the newer selection and session code, so I checked the diff before proposing extractions.

### What I learned

A valid score reference identifies data. Permission to install the resulting program comes from a separate grant. A service must independently validate both.

### What was tricky to build

This step involved scoping only. The main integration challenge will be separating a pending candidate from a playing voice when Stop races with compilation.

### What warrants a second pair of eyes

Check that the kernel revalidates queued requests after revocation and distinguishes revoking future control from destroying an existing voice.

### What should be done in the future

Start with an installed counter, then follow one score through a working synth and audio transaction. Avoid generalizing every service before these paths exist.

### Code review instructions

Compare sections 1, 2 and 15 of the imported handoff to the index. Inspect workbench/session.ts and workbench/pulse/compiler-ctk.worker.mjs for single-build ownership.

### Technical details

The immutable input is sources/patchos-design.md. Recheck it with cmp against the download. No workbench code changed in this step.

## Step 2. Organize the implementation series

**User prompt (verbatim)**

Ok, create the tickets, create design docs, then implement each one after the other, commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill).

After each ticket,  write a detailed project report for the obsidian vault as a deep dive technical analysis blog post using a textbook writing style (no analogies, see skill).
 Commit and push the bsidian vault when done (go-go-parc vault).

The new instruction authorizes the full series. Keep the original handoff in one place and link each design to its relevant sections. Start from e80cff2.

## Step 3. Verify the integrated application and publish the illustrated series

The integrated build brings the original ten implementation tickets together and adds two follow-ups. The user tried the instrument during development. Their questions identified an important distinction between programming a service and editing the score through controls owned by the desktop.

### Prompt Context

**User prompt** See Step 2 and the verbatim additions in PATCHOS-012 and PATCHOS-013.

> take screenshots and all for the vault report

> can i look at what you built also?

> open with xdg-open

> so the sequencer UI is "hard-coded" and UI only controls the button show?

> what does SetTone do and where is it routed?

> could I make a UI button to change the waveform already? or would that require more work? How does the Synth.SetTone register its messaging callback? that's also built in?

> ok, that's fine, continue as you did before, my questions are answered

**Assistant interpretation** Present the installed code, enable direct note edits and readable authoring, show the real desktop, and distinguish the installed programs from the host implementation.

**Inferred user intent** Make the service model observable enough that a reader can tell which changes a program can express without modifying the host.

**Commit (code)** Initial designs 0bf64c6. Shared shell eee6584, kernel e714add, UI ac6d146, voice 82065f8, score 748b252, frame 4594831, telemetry beb8a24, desktop 3554e52, lifecycle e4754d8, Slop integration 9753992, revision capture ba895f0, Applications 80081cd and authoring 7ca2b6a.

### What I did

- Ran the offline integration script in Chrome 138. It played the instrument, set Tone to 0.44, changed Frame, inspected service traffic, saved an export and requested fresh grants.
- Reopened the export without sound, started a new voice, applied a score, destroyed the installation and reset it. The hosted fixture then offered exactly one eval tool and exercised the review flow.
- Extended the prototype through PATCHOS-012 and PATCHOS-013 with six application examples, read-only inspection, builders for all five languages, and direct pitch and rest controls.
- Ran xdg-open on workbench/dist/patchos.html, including the new build after authoring changes. The command exited successfully.
- Added 14 figures to the 13 reports in go-go-parc. The illustrated report commit is e5d57c2. Merged upstream CTK-JS reports without rewriting their history and pushed main at 30cd151. Clarified the host controls in d1727dc and verified main matched origin/main. Left unrelated untracked research files alone.

### Why

One real click through the installed handler and an independent audio service demonstrates the architectural claim. Separate source previews let readers study another program without replacing the running voice. Direct note overrides let the user alter the phrase without losing the rest of the formula.

### What worked

From workbench, pnpm typecheck, pnpm check:os, pnpm check, pnpm os and pnpm build succeeded. The outputs measured 1,085,736 bytes for PatchOS and 1,052,953 bytes for Pulse. The final integrated browser rerun reached five workers after Reset. The simulated member changed tempo to 120 and measured 1,500 blocks. The separate authoring exercise installed 123 BPM and MIDI 60, with five service workers after the author exited. The 47 tree comparisons and note check passed.

### What didn't work

- Chrome refused new Function in an offline worker under the document policy. Reused the Blob suffix technique from evaluate.ts and kept the existing policy.
- During live replacement the inspector displayed Invalid Snapshot payload from an obsolete voice. Retain the token check and only report failures for the same active voice.
- A reply originally read the latest revision at completion. A tiny handler that advances a revision exposed the attribution issue. Save the identity at dispatch and reuse it for replies.
- The vault acquired five upstream commits while the reports were being written. A normal merge preserved the commit IDs cited by the ticket histories.

### What I learned

UI programs bind typed events to a closed set of effects. A Tone turn updates its local value, then sends SetTone to Synth via the UI grant. Synth stores the coefficient and forwards Tone to Audio when a voice is active. The worklet writes the slot before processing a block. A score change instead starts a new voice. The control method table is installed by trusted host code.

### What was tricky to build

Installation, playback, draft text and source preview each have different lifetimes. A read-only source view should allocate no service workers. The worker for building a candidate must terminate even when it fails. A delayed frame from a previous installation cannot update the replacement display.

### What warrants a second pair of eyes

The project is a mono, single-owner desktop with fixed connections. The grid and mixer are React controls. The compact UI language cannot introduce a new waveform method. A project file carries data only. Execute trusted JS only. The hosted flow used a simulated member session. No live PatchOS deployment, physical listening test or exhaustive adversarial suite was performed.

### What should be done in the future

Consider exposing additional typed UI effects only when an application needs them. The user accepted the current distinction between built-in and programmable parts. Historical inspection currently retains metadata and current artifacts.

### Code review instructions

Begin with workbench/os/README.md. Follow Rack.init through synth.ts, voice.ts and pulse/processor.worklet.mjs. Compare the Tone route with the score edit in studio.tsx and Melody.tsx. Read the workbench/os/roundtrip.mjs checks beside author.ts. In the vault start with PROJECT REPORT - PATCHOS-001 A programmable audio desktop - A Technical Deep Dive under Projects/2026/12/12.

### Technical details

From the repository root, run node followed by this ticket's scripts/01-browser.cjs and the local path to the Playwright module. The script uses the installed Chrome channel, a 1440 by 900 viewport and offline mode. PATCHOS-012 and PATCHOS-013 contain the additional browser exercises. The agent fixture is injected only by the test script. The offline artifact does not contain a simulated provider.
