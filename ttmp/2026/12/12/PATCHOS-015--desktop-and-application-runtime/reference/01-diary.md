---
Title: Diary
Ticket: PATCHOS-015
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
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
