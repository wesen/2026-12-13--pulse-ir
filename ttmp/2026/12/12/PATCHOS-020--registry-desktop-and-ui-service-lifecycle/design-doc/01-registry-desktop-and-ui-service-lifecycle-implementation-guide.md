---
Title: Registry desktop and UI service lifecycle implementation guide
Ticket: PATCHOS-020
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-014--patchos-workstation-v3/sources/patchos-workstation.md
      Note: Original design and acceptance
    - Path: repo://workbench/os/kernel.ts
      Note: Request lifecycle
    - Path: repo://workbench/workstation/main.tsx
      Note: Desktop and live queries
    - Path: repo://workbench/workstation/runtime.ts
      Note: SDK runtime
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T16:37:23.934561159-05:00
WhatFor: ""
WhenToUse: ""
---

# Registry, desktop and UI service lifecycle

## 1. Follow a launch in the existing tree

This guide starts at commit 2348ad7. Build the portable desktop with `cd workbench && pnpm workstation` and open `workstation/dist/patchos.html` in desktop Chromium. Open System Inspector and Counter. Increment changes a number even when no application service request appears. Live UI shows the latest commit because React published one after rendering. The problem is that a system component cannot initiate, examine and end that interaction through the same contract as the user interface.

An owner is the kernel account that pays for requests and loses its grants on termination. A grant names a destination and the methods that one owner can invoke. A package is data returned by a trusted authoring script. The registry holds the installed package. An instance is a particular launch of it. A window is a presentation resource of that instance. Two independent launches of Counter must hold different state even when they use identical source.

The supported domain consists of the native catalog in `workstation/catalog.ts`, the full shipped SDK package set, and installed `patchos.app/1` packages accepted by the existing verifier. Include packages with multiple declared windows, authorized file roots and service continuations. Use stable string app identifiers, integer window identifiers, and the existing View and Action vocabulary. The service interface must work in the offline HTML build. Native rendering remains in React. The API distinguishes those windows from declarative roots.

## 2. Split responsibility along actual data ownership

Read `workstation/main.tsx` from `function open` through the Redux action. Today it creates a client, binds its imports and file scope, creates React context objects, and dispatches window state. Then read `View.tsx`. The component constructs an interpreter and invokes its handlers directly. Merely recording these function calls in the trace would leave authority unchanged. Instead, route the operations through the existing kernel and remove the direct entry points.

```text
launch gesture → registry.launch(appId, input, approved folder)
                  │ resolve installed identity and allocate owner
                  └── desktop.openWindow(owner, declared name)
                         ├── ui.mount(window, bound program)
                         └── Redux window description → React presenter

widget input → ui.event(window, event)
                  ├── candidate state → committed revision → presenter
                  └── requests under instance grants
                           └── reply or error → next turn
```

Use the same `Kernel.send` implementation as files and audio. A new event bus would duplicate queue scheduling, cancellation and root accounting. A separate OS process for every logical endpoint would force us to copy DOM references. The logical services can run on the page while ownership moves out of components. In the next milestone the evaluator moves to a worker. Make the exchange data-only now so the renderer has no dependency on its location.

### Registry contract

- `registry.list({})` returns descriptors. Native descriptors identify a catalog entry. Package descriptors identify a manifest. Neither exposes a component function or grant.
- `registry.launch({appId,input,directory})` resolves a registered application. The shell asks for consent before launch. An application cannot select a more permissive root by putting a path in its input.
- Installation verifies before registration. Capture the exact package object at launch. An already open window continues to use its own programs after replacement.
- Open-with and internal file navigation must reach the same launch path as the desktop menu. For native applications pass identifiers and structured-cloneable input. Keep functions and component constructors in the catalog.

### Desktop and UI contracts

The desktop service owns the window table and its synchronization with Redux. Treat Redux as a display projection. A move during a drag can be visual feedback until the gesture ends. Focus, minimize, maximize and close should have explicit, inspectable calls. Closing one window removes its UI session. Destroy the application account after its last window closes. Preserve the editor’s confirmation for an unsaved draft.

The UI service mounts a model, checks that events belong to its bound window and publishes committed state. Use the existing `instance` evaluator from `runtime.ts`. Its `turn` prepares a candidate before sending effects. A renderer needs a resolved tree, widget keys and event bindings. It need not own the handler table. Preserve the prior Live UI query APIs, `ui.list` and `ui.inspect`. Include the installed View and Action data, current state, last transition and resolved values.

```text
on event(window, widget, kind, payload):
    session = lookup(window)
    check caller owns session
    binding = session.resolve(widget, kind)
    prepare handler arguments from the bound expression and payload
    run handler using existing state and work limits
    commit the new revision
    present the model and send declared effects
```

The service must distinguish an event from an arbitrary request to run a named continuation. A mount handler and a reply handler are internal transitions. External clicks are admitted by the event binding. Prefer a stable list identity over an array position. A row can move while a previous request is outstanding. The React key and event binding must continue to refer to the same row. Keep editing usable when dispatch becomes asynchronous by preserving the active input value and selection until its acknowledgement.

## 3. Four package paths and the native desktop

The examples in `workstation/apps/examples.ts` supply deliberately different cases. None belongs in a branch in the broker.

| Package | Input | Evidence |
|---|---|---|
| Counter | Increment in two separate windows | One revision advances, the other's state is unchanged |
| Inventory | Add a row, save it, load it, delete it after confirmation | A typed form event, directory permission, file response and continuation |
| Synth Studio | Change the first pitch and press Play, adjust Tone, Stop | UI dispatch, Score input, compiler child request, nonzero analyser data and teardown |
| Art Tools | Launch, then open Paint and Terminal | The installed Brush and Pipe programs are discoverable by their dialect and usable in other applications |

Open Files and Markdown as a separate control. They do not use View programs. They still require the same registry resolution, window operations and owner cleanup. The system inspector must show their renderer accurately. Keep its read authority private to trusted tools. User packages should never receive a way to read another window’s input by declaring a service alias.

## 4. Implementation order and review

1. Extract or redirect the launch path in `main.tsx`. Register registry and desktop endpoints with `runtime.service`. Use a shell account for control operations. Use the existing per-launch account for application effects. Nested sends within an account carry the original context so that Trace root remains meaningful.
2. Move instance creation and mount out of React. Bind each model to its service session. Use a committed snapshot for the observer. The simplest alternative, mounting another interpreter for inspection, would cause duplicate effects.
3. Route UI events, preserve list keys, and display diagnostics from rejected turns. Route lifecycle controls through the same ownership checks. End timers and continuations when a model detaches.
4. Compare the new trace to the baseline screenshots in PATCHOS-014. A successful demonstration includes real dispatch and reply phases, rather than a log synthesized by the view.
5. Run `pnpm typecheck`, `pnpm check:workstation` and `pnpm workstation`. Use one browser journey across the four packages and native windows. Store screenshots and a replay script in this ticket. Count live owners and outstanding calls at the end.

The handbook references are PATCHOS-014 `sources/patchos-workstation.md` §§2.2, 4–6, 7.1, 12 and 16.2. Existing queue limits and timeouts come from `workbench/os/kernel.ts`. Preserve them when moving through services. Avoid charging pointer samples as window launches or audio blocks as IPC. Requests must carry meaningful operations.

## Later

- PATCHOS-021 moves application execution out of the browser UI realm and adds resource ownership to the remaining host facilities.
- Native boot, drivers and OS-level process isolation are outside the browser workstation target.
