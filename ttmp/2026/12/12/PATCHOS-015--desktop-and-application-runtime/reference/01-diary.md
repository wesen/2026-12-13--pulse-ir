---
Title: Diary
Ticket: PATCHOS-015
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/workstation/View.tsx
      Note: Implementation
    - Path: repo://workbench/workstation/apps/examples.ts
      Note: Implementation
    - Path: repo://workbench/workstation/main.tsx
      Note: Implementation
    - Path: repo://workbench/workstation/runtime.ts
      Note: Implementation
    - Path: repo://workbench/workstation/sdk.ts
      Note: Implementation
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T15:42:19.088350341-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Specify desktop and application runtime

Open the existing desktop and find `workbench/os/studio.tsx`. The current renderer looks for the word Play in a binding and mounts a React sequencer. The old UI verifier admits four method names, and `os/rack.ts` chooses a destination based on Ping. This explains why an author can change a button label but cannot create a genuinely different application.

### Prompt Context

**User prompt** (verbatim)

Ok, create 5 docmgr ticket, and for each Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable.


Then, implement them, step by step, commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill)

Make sure not to overengineer, but instead pragmatic straight simple composable elegant around a sound core, and using form-skate-workbench as a reference for things UI and aesthetics and such.

**Assistant interpretation** Install a new app using only the public SDK.

**Inferred user intent** Run multiple windows, actions and revocable service calls.

**Commit (code)** 5181e4f is the starting design revision.

### What I did

Read handbook §§2–6, 7.1, 12.9, 17.3 and compared os/kernel.ts os/ui.ts os/studio.tsx document.mjs under workbench with the requested behavior. Wrote the intern guide and staged the exit criteria.

### Why

The third desktop has a stronger objective. A developer should be able to send you a data file defining an application you have never seen. You should be able to inspect its requirements, approve an installation, and run two copies with independent state. The file contains a manifest, typed programs, model declarations and assets. A model is the state and behavior for one view. A window displays a model. An application instance owns the resources used by its windows.

### What worked

Confirmed the handbook import and ticket links. Reviewed Form Skate app/skate.css and workbench/document.mjs.

### What didn't work

No design command failed. The API examples are targets for implementation.

### What I learned

Run the counter, close the builder and increment twice. Inspect the resulting two events. Now build an inventory form with keyed rows, remove its first row while another is focused and check the selection. Run two instances. Kill one during an asynchronous request and show that the other still handles events. A useful negative fixture is a copied grant with the same fields as an authorized object. The old kernel check already demonstrates the identity distinction.

### What was tricky to build

Separating the host and package responsibility is central to Desktop and application runtime.

### What warrants a second pair of eyes

The earliest independent review should involve someone who did not implement the renderer. Ask them to import their own bundle without rebuilding. Persisting their rows belongs to the next milestone. Keep this manual evidence distinct from a developer-authored example.

### What should be done in the future

Install a new app using only the public SDK. Then run multiple windows, actions and revocable service calls.

### Code review instructions

Read design-doc and start with workbench/os/kernel.ts.

### Technical details

UI-01, UI-02 are the primary gates.
## Step 2. Implement desktop and application runtime

Built a sibling HTML entry, reusable schema and application builders, keyed View renderer, model transactions and named continuations. The desktop owns windows, grants and the taskbar. Launcher packages are built in temporary workers.

### Prompt Context

**User prompt** See PATCHOS-015 Step 1.

**Assistant interpretation** Install a new app using only the public SDK.

**Inferred user intent** Run multiple windows, actions and revocable service calls.

**Commit (code)** This entry accompanies the milestone implementation. See the next checkpoint or the parent changelog for its commit.

### What I did

- workbench/workstation/sdk.ts
- workbench/workstation/runtime.ts
- workbench/workstation/View.tsx
- workbench/workstation/main.tsx
- workbench/workstation/apps/examples.ts

### Why

Open the existing desktop and find ~workbench/os/studio.tsx~. The current renderer looks for the word Play in a binding and mounts a React sequencer. The old UI verifier admits four method names, and ~os/rack.ts~ chooses a destination based on Ping. This explains why an author can change a button label but cannot create a genuinely different application.

### What worked

Chrome 138 offline ran two counters, an inventory and App Studio. Adding Piano and accepting removal worked, and author workers returned to zero. pnpm check:workstation and typecheck passed.

### What didn't work

pnpm typecheck reported TS2339 Property result does not exist on type never because null defaults narrowed the continuation payload. Annotated the event and capture at the interpreter boundary. pnpm add --offline --save-exact markdown-it reported ERR_PNPM_NO_OFFLINE_META. Installed online for the next document service and confirmed that <x> rendered escaped.

### What I learned

The kernel already owns revocation. Its new admission helper checks per-owner queue credit before state publication. Generated JS stays in a temporary Blob worker while only data reaches the interpreter.

### What was tricky to build

Built a sibling HTML entry, reusable schema and application builders, keyed View renderer, model transactions and named continuations. The desktop owns windows, grants and the taskbar. Launcher packages are built in temporary workers.

### What warrants a second pair of eyes

Complete static Action type analysis, stream and adapter coverage and independent developer acceptance.

### What should be done in the future

Keep the remaining acceptance evidence open until it is demonstrated. Persist bytes and enforce directory rights

### Code review instructions

Run pnpm typecheck and pnpm workstation under workbench. From the repository root run node with scripts/01-browser.cjs in this ticket followed by the path to Playwright. Inspect sdk.ts first.

### Technical details

UI-01, UI-02 · Handbook sections 2–6, 7.1, 12.9, 17.3. The kernel already owns revocation. Its new admission helper checks per-owner queue credit before state publication. Generated JS stays in a temporary Blob worker while only data reaches the interpreter.

### Workstation evidence

Captured in Chrome at 1440 × 900. See the baseline report in PATCHOS-014 for the recorded interaction and its limitations.

![Desktop](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-desktop.png)

![State](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-state.png)

![Widgets](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-widgets.png)

![View](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-view.png)

![Action](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-action.png)

![Source](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-source.png)

![Studio](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-studio.png)
