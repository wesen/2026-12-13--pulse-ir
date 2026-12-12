---
Title: Diary
Ticket: PATCHOS-011
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/AgentPanel.tsx
      Note: Integration and verification
    - Path: repo://workbench/agent.ts
      Note: Integration and verification
    - Path: repo://workbench/eval.worker.ts
      Note: Integration and verification
    - Path: repo://workbench/evaluate.ts
      Note: Integration and verification
    - Path: repo://workbench/os/assistant.ts
      Note: Implementation
    - Path: repo://workbench/os/studio.tsx
      Note: Integration and verification
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:52.386244323-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Coding agent and Slop integration

The Pulse agent could already propose an edit to a processor. A desktop poses an additional question. Which program is being edited, and should that edit affect the application immediately? In PatchOS the answer is determined by the selected dialect, an immutable draft snapshot and a separate installation decision.

### Prompt Context

**User prompt** See PATCHOS-001 diary, Step 2, for the verbatim series request.

**Assistant interpretation** Exercise one simulated session, a reviewed draft and a standalone build with no network.

**Inferred user intent** How can a model investigate and propose changes without holding kernel authority?

**Starting revision** `e4754d8`. This entry and the implementation share the milestone commit.

### What I did

- `workbench/os/assistant.ts`
- `workbench/agent.ts`
- `workbench/AgentPanel.tsx`
- `workbench/evaluate.ts`
- `workbench/eval.worker.ts`
- `workbench/os/studio.tsx`

The host shares the Slop conversation component and asynchronous evaluator with Pulse. It supplies a distinct session namespace, a manual for the current API, checks for draft validity and an implementation of compile and profile. A request for the recent Play records can be expressed as `return lab.os.events.filter(e => e.method === 'Play').slice(-4)`. The object contains cloned records, program texts, revision numbers and descriptive grant labels. Copying a label cannot create a grant.

### Why

Reuse the existing session, approval and evaluation UI. Add a PatchOS-specific workbench API over snapshots and reviewed proposals. Giving a model direct access to ports would bypass normal installation.

### What worked

Ran `pnpm typecheck && pnpm build && pnpm os` from workbench. The offline fixture opened the actual hosted document and injected a simulated signed-in session. It asserted exactly one tool named eval, approved the code and measured 1,500 complete blocks at 120 BPM. Sixteen eighth notes last four seconds at this tempo. At 48 kHz dividing 192,000 frames by 128 predicts 1,500. The captured request count was zero before installation. After review the score advanced to revision two with playback stopped. The Pulse fixture still compiled its Gain example to 144 bytes.

### What didn't work

No failure was observed in the two fixture runs. The fixture bypasses authentication, backend routing and provider selection. A successful preview cannot establish that a real model will select a valid edit.

### What I learned

The request captures an editor identity. Changing dialect, source or installed revision invalidates it. A worker returning after a project has closed cannot acquire the replacement project merely because the next editor happens to show the same program name. The host keeps direct parameter changes and navigation disabled in this environment. A single tool can express many computations, so the approval control matters more than the number of tool schemas.

### What was tricky to build

Suppose a person asks to increase tempo to 120. The agent maps the draft string through JSON.parse, changes bpm and serializes the result. The test host invokes the Score verifier, obtains a new plan, and renders that plan through the Pulse worker. The output reports what the candidate would do. The installed instrument still has the earlier tempo. The user can inspect the changed lines, compile the proposal separately and apply it to the editor. The ordinary Verify and Apply controls then decide installation.

### What warrants a second pair of eyes

The worker is appropriate for trusted local experiments. It is not a security boundary for hostile JavaScript. The signed-in service can receive the current source and tool results. No model credentials are present in the build. The standalone page remains independent of Slop and displays the API documentation offline.

### What should be done in the future

Verify a live model separately from the deterministic fixture.

### Code review instructions

Start with `workbench/os/assistant.ts` near line 18 and follow the sequence below. The full report is in go-go-parc under `Projects/2026/12/12/PROJECT REPORT - PATCHOS-011 Coding agent and Slop integration - A Technical Deep Dive.md`.

### Technical details

Slop session → approved eval → detached snapshot → reviewed changes → verifier
