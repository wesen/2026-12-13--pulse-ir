---
Title: Diary
Ticket: PATCHOS-014
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-014--patchos-workstation-v3/scripts/01-storage-probe.cjs
      Note: Fresh profile restart experiment
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T15:34:03.888571242-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Compare the workstation contract with the running instrument

The handbook extends the existing browser experiment into a multi-application desktop. I used the current code to separate reusable compiler, audio and packaging work from assumptions specific to one application.

### Prompt Context

**User prompt (verbatim)**

Ok, now create a third version, reusing whatever is needed, to build a real OS. See ~/Downloads/patchos-workstation.md , create a new docmgr ticket, import it into its sources, analyze it and make a plan for implementation / milestones in ticket (reasonably chunky milestones, we don't want to get swamped in small tickets), and report it concisely back to me.

**Assistant interpretation** Plan the third version in one ticket, using the handbook as the source of behavior and retaining the previous products.

**Inferred user intent** Make it possible to build real applications that the OS has never seen. Keep delivery organized around visible outcomes.

**Starting revision** baaa211. Planning and feasibility only.

### What I did

- Imported the 2,236-line source unchanged and compared it to the download with cmp.
- Checked the toolkit pin, package scripts, document builder, kernel, Rack, UI methods, project envelope and sequencer mounting rule.
- Mapped the handbook stages and acceptance IDs to five tasks. Put Browser alongside Paint so the first image can complete a cross-application journey.
- Ran the ticket storage probe under Chrome with a fresh temporary profile and a full browser restart.

### Why

The handbook was based on an earlier Pulse revision. The current tree already supports a broker, per-dialect authoring and a playable synth. It also demonstrates why a working instrument alone cannot establish that the underlying services are general.

### What worked

Chrome 138.0.7204.168 read back both protocol-specific blobs after restart. Node 24.18.0 and pnpm 10.15.1 are available. The CTK pin matches the source document.

### What didn't work

The first shell lookup used a zsh wildcard for the ticket before it existed. The shell stopped before ticket creation. Creating the ticket before resolving its path fixed the lookup. No product code changed.

### What I learned

The audio engine is reusable even though the current interaction model is specialized. Generality should be checked at the public SDK boundary before recreating an instrument on top.

### What was tricky to build

The source places independent-app acceptance before file services. The plan separates early schema, list and form work from the later persistence test, then repeats independent installation on the packaged build.

### What warrants a second pair of eyes

Check that the public contracts cover typed replies and returned capabilities without granting applications access to host objects. Verify that a failed staging install cannot destroy another instance's files or voice.

### What should be done in the future

Start milestone 1 with a baseline playback trace, a transport-independent echo service and a builder-generated counter. Have another developer exercise the frozen SDK on an inventory form.

### Code review instructions

Read source §§1.4, 12.9, 13.3 and 16.2 beside the milestone exit demonstrations. Check the React Play condition in workbench/os/studio.tsx and the Ping dispatch in workbench/os/rack.ts. Run the probe with the Playwright module path as its argument.

### Technical details

Source SHA-256 is 18ca65a896f95b513f16c85fe140d5ed30673232cdf0ca6b31add46c963f0c98. The loopback page was supplied by Playwright. Neither restart result proves durable storage in another browser or profile.

## Step 2. Record the baseline and publish the project report

Added live queries and published the illustrated baseline in go-go-parc at 6190c71.

### Prompt Context

**User prompt** “remember to take screenshots for the diary and vaultl report” · “use yaml + synta highlighting instead of json for rendering so it’s more easily readable”

**Assistant interpretation** Record the baseline and publish the project report.

**Inferred user intent** Make each ownership boundary directly observable.

**Commit (code)** 0d3c3ee guides, 353c95f desktop, 3492512 documents, 50c14bd graphics, 71dbcc3 audio, 5b55eba workflows, 6529065 CTK brushes and Frame, 9fc8e7f recovery, 57f5826 inspection.

### What I did

Tracked the program bound to each window and added Terminal ui and ui 1.

### Why

The user asked where the displayed program lives. The registry can hold a different version.

### What worked

Chrome observed count 1 then 2, widget bindings, native TypeScript and both local IRs. Published 25 PNG files alongside the 4,840-word article.

### What didn't work

Capturing two foreground tabs was unreliable until the gallery explicitly brought Paint to the front. The first live article check returned 404.

### What I learned

The baseline launches and processes UI locally. Only service effects are messages.

### What was tricky to build

Avoided an extra evaluator by collecting widget values during rendering.

### What warrants a second pair of eyes

The new service tickets must remove the implicit launch and local mutation path.

### What should be done in the future

Follow PATCHOS-020 and PATCHOS-021.

### Code review instructions

Read design-doc/02 and run PATCHOS-015 scripts/02-live.cjs.

### Technical details

Source capture is read-only. YAML aliases are disabled when compiling editable Pulse.
