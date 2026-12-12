---
Title: Intern guide to desktop and application runtime
Ticket: PATCHOS-015
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-014--patchos-workstation-v3/sources/patchos-workstation.md
      Note: Normative handbook
    - Path: repo://workbench/document.mjs
      Note: Current implementation reference
    - Path: repo://workbench/os/kernel.ts
      Note: Current implementation reference
    - Path: repo://workbench/os/studio.tsx
      Note: Current implementation reference
    - Path: repo://workbench/os/ui.ts
      Note: Current implementation reference
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T15:42:18.563424375-05:00
WhatFor: ""
WhenToUse: ""
---

# Intern guide to desktop and application runtime

This is the implementation guide for milestone 1 of PatchOS Workstation. The design baseline is commit 5181e4f. New paths below are proposed under workbench/workstation. Existing paths are relative to workbench unless otherwise indicated. For the complete schemas consult the imported patchos-workstation.md in PATCHOS-014, sections 2–6, 7.1, 12.9, 17.3. The walkthroughs describe acceptance targets. Measured outcomes belong in the implementation diary.

## Where does a button get its behavior?

Open the existing desktop and find `workbench/os/studio.tsx`. The current renderer looks for the word Play in a binding and mounts a React sequencer. The old UI verifier admits four method names, and `os/rack.ts` chooses a destination based on Ping. This explains why an author can change a button label but cannot create a genuinely different application.

The third desktop has a stronger objective. A developer should be able to send you a data file defining an application you have never seen. You should be able to inspect its requirements, approve an installation, and run two copies with independent state. The file contains a manifest, typed programs, model declarations and assets. A model is the state and behavior for one view. A window displays a model. An application instance owns the resources used by its windows.

## The supported contract

Target Chromium and the bounded `patchos.app/1` package in handbook §4.3. Local trusted authors can run a single JavaScript body with `PatchSDK` and `publish`. A JavaScript builder is an ordinary object whose methods accumulate a tree. Its callbacks run when the author builds. The resulting View describes what to display and the Action declares what to do at runtime. Imported bundles are JSON. They contain neither executable callbacks nor valid grants. Trusted built-ins may call the same services from TypeScript.

```js
const {app, ui, act, t} = PatchSDK
const m = ui.model("main")
  .state({count:t.u32}, {count:0})
  .on("up", act.event(t.unit).run(b => {
    b.set("count", b.get("count").add(1))
  }))
  .view(v => v.column("root", {}, [
    v.text("number",v.get("count").formatInt()),
    v.button("plus","Increment").on("click","up")
  ]))
publish(app("local.counter").title("Counter")
  .version("1.0.0").window("main",{title:"Counter"})
  .ui("main",m).build())
```

The expression `b.get("count")` denotes a future read. At installation the loader can check that count exists and is numeric. At the first click the interpreter reads zero and publishes one. A second window has a separate model. Saving a shared JavaScript closure would couple its lifetime to the worker and permit arbitrary logic on every click. The data representation makes it possible to terminate the worker.

## Authority and execution order

```text
author script -> worker -> bundle -> validator -> instance
                                                      |
click -> keyed React element -> event -> tentative state
                                      -> effects -> broker
                                         ^            |
                                         +--- reply --+
```

A capability is a specific permission held in a broker table. An application asks for a symbolic import such as files. The loader binds it to a grant for this instance after consent. An argument that happens to contain the name files has no authority. Keep schema decoding, method rights and result checking beside the method registry. The existing kernel already tracks requests, causal roots, cancellation and grants. Reuse it and bind calls through a host-owned connection. Authenticate child handles before dispatch and restrict returned resources to the receiving owner.

```text
receive event from a mounted keyed node
start from current model and an empty list of effects
interpret bounded statements into tentative state
validate state, grants, argument schemas and queue space
publish state and submit reserved effects
when a reply arrives:
    check instance, revision and latest request key
    enqueue a named continuation or release stale resources
```

An effect is a request for work outside the model. A local transaction can establish that it is legal to send a request. Only a reply can establish that the file was saved. Never hold a model transaction across an asynchronous call. This lets a user cancel a scan while its first page is pending.

## Reading and implementing the code

- Start with `workbench/document.mjs` and `os/build.mjs`. Parameterize the body and destination for a third single HTML output. Keep the toolkit resolver and bundled-worker CSP.
- In `workstation/sdk.ts` implement the public type constructors, app linker, symbolic expression nodes and handlers. Refer to §§5.3 and 6.2 for keys, input schemas, structured branches, bounded each, subscriptions and timers. A list item needs its data identity as key so typing into one row survives another row being inserted.
- In `workstation/runtime.ts` bind named imports, stage installation, account for pending work and release all resources on kill. Register the same echo contract on a worker transport and locally. Compare arguments and results.
- In `workstation/main.tsx` implement stacking, focus, minimize, taskbar, launcher and keyboard operations. Keep adapters for editors and canvases generic. Reuse the thin rules, ink, restrained red selection, grid and code typography in Form Skate's `app/skate.css`. A single dock would make simultaneous documents hard to move independently.
- In `workstation/apps/` keep packages dependent only on public constructors. Check resolved imports. A widget named after an application violates the extension requirement.

## Walkthrough for review

Run the counter, close the builder and increment twice. Inspect the resulting two events. Now build an inventory form with keyed rows, remove its first row while another is focused and check the selection. Run two instances. Kill one during an asynchronous request and show that the other still handles events. A useful negative fixture is a copied grant with the same fields as an authorized object. The old kernel check already demonstrates the identity distinction.

The earliest independent review should involve someone who did not implement the renderer. Ask them to import their own bundle without rebuilding. Persisting their rows belongs to the next milestone. Keep this manual evidence distinct from a developer-authored example.

## Build and handoff

Initialize the compiler-toolkit submodule, run `pnpm install --frozen-lockfile` from workbench, then use `pnpm typecheck` and the planned `pnpm workstation` target. Open workstation/dist/patchos.html in Chromium. Keep a small browser exercise under this ticket's scripts directory. Record the observed result, program revision and limitations against UI-01, UI-02 in the diary. Refer to PATCHOS-014 for dependencies across the five milestones.
