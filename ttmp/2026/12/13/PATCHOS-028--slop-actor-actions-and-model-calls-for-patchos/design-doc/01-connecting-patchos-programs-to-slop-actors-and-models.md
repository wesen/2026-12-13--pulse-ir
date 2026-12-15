---
Title: Connecting PatchOS programs to Slop actors and models
Ticket: PATCHOS-028
Status: active
Topics:
    - patchos
    - backend
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/13/PATCHOS-028--slop-actor-actions-and-model-calls-for-patchos/scripts/01-deadline.mjs
      Note: Two deadline paths and revocation experiment
    - Path: repo://workbench/document.mjs
      Note: Offline and hosted artifact writer
    - Path: repo://workbench/os/kernel.ts
      Note: Waiting requests, deadline holds and cancellation
    - Path: repo://workbench/workstation/build.mjs
      Note: Workstation release targets
    - Path: repo://workbench/workstation/capture.ts
      Note: Private request projection
    - Path: repo://workbench/workstation/runtime.ts
      Note: Service exposure and process grant resolution
ExternalSources: []
Summary: Expose named Slop actor actions and one-shot model calls through the existing PatchOS grant and request machinery. Preserve offline use and the current static site.
LastUpdated: 2026-12-13T18:09:46.66828924-05:00
WhatFor: Implement permissioned actor and model calls in the workstation.
WhenToUse: Read before implementing or reviewing PATCHOS-028.
---

# Connecting PatchOS programs to Slop actors and models

A musician has written a short score in App Studio. She wants to select a passage, ask for a description of its rhythm and save the source to her account. The description is a model computation. Saving a project is an operation on durable data that must be authorized by a server. Both operations start in the same React component. We want the author of that component to use the same programming interface that already opens files and plays music.

This is the design for PATCHOS-028, the first of three tickets. It supplies two built-in services. **Actor** calls a named action on the Slop store hosting the desktop. **LLM** asks a language model a single question, optionally requesting a JSON result. PATCHOS-029 uses the same host integration for conversations. PATCHOS-030 builds a coding application on those conversations. The APIs labeled proposed below are the implementation target. The underlying broker and the Slop APIs already exist.

## 1. Start at the call site

The following proposed declarations belong in a PatchSDK builder. A builder runs at package construction time. It names what a future instance will need. It never obtains a visitor session while it is being compiled.

```js
const { app } = PatchSDK
publish(app("local.writer").title("Score Notes")
  .window("main", { title: "Score Notes" })
  .require("backend", {
    iface: "actor/1", source: "builtin:actor",
    rights: ["listProjects", "saveProject"]
  })
  .require("llm", {
    iface: "llm/1", source: "builtin:llm",
    rights: ["limits", "generate"]
  })
  .react("main", { entry: "Notes.jsx", files })
  .build())
```

Inside an event handler, `os` is the object supplied to the mounted component. Assume `selection` is the text the user has explicitly selected and `project` is an editable Studio project. These are two separate button handlers.

```js
async function describe(selection) {
  const limits = await os.call("llm", "limits")
  if (!limits.available) return "Model access unavailable"
  const answer = await os.call("llm", "generate", {
    prompt: "Describe this rhythm in one paragraph.",
    context: selection
  })
  return answer.text
}

async function save(project) {
  return os.call("backend", "saveProject", {
    name: "Morning", project
  })
}
```

Notice the two names for the actor. `backend` is a local alias chosen by the application author. `builtin:actor` selects a service registered by the desktop. A **grant** is the host record that connects a running process to a service and a set of allowed method names. The application can call `saveProject` because the method is in that set. Putting a method name inside a JSON body cannot expand the set.

### Supported inputs

This ticket covers trusted PatchOS programs running in the current workstation, an interactive Slop app view and the existing offline and static builds. Actor operations address the current store. Each published action has a fixed name and accepts and returns JSON data. The first example stores named source projects belonging to a signed-in visitor. Model calls take a nonempty text prompt, optional selected text and optional model settings. Structured generation requests JSON text using the same prompt interface. All examples use small text inputs.

Slop specifies a 262,144-byte UTF-8 text limit for a sample input and a 256 KiB limit for a stored document. Apply each to the actual encoded value at its respective boundary. The latter includes the project envelope. A PatchOS package can occupy 2 MiB, so a valid local package does not necessarily fit in a Slop document. The example sends builder source and files, never a compiled executable. The actor must enforce its own validation even if the desktop already performed the same checks.

## 2. Follow a request through the existing system

The workstation is one web page. It creates owners for running programs. An owner is a host object with a lifetime, a request queue and a set of grants. The **broker** in `workbench/os/kernel.ts` dispatches work to registered methods. PatchOS already uses this arrangement for directories, audio, projects and windows. Slop provides a different boundary. It authenticates a visitor and executes operations in the context of a particular store.

```text
Notes.jsx  (CTK JavaScript, owner 12)
   | os.call("backend", "saveProject", body)
   v
ReactSession.call       chooses the current turn
   | alias + method
   v
runtime.connect         resolves owner 12's grant
   | grant + cloned body
   v
Kernel.send             queues and dispatches the job
   |
   +-- actor.saveProject --> slop.call("saveProject", body)
   |                         --> actor.js --> store documents
   |
   +-- llm.generate ------> sample(prompt, options)
                             --> Slop model and usage policy
```

The numbers in examples are illustrative. The call into Slop occurs inside the page's host code. Only data returns through the broker. Keeping SDK objects there matters because a session contains functions, callbacks and connections that cannot be copied into a portable package.

Read the following parts of the repository in this order. Paths in all three guides are relative to the repository root. The inspected baseline is `b273e30`.

1. In `workbench/workstation/sdk.ts` find `app` and `require`. Follow the declarations into `manifest.requires`. The interface string describes the contract. The current verifier checks the source and rights against the public methods table.
2. In `workbench/workstation/runtime.ts` read `service`, `expose`, `verify` and `connect`. Registration defines an endpoint. Exposure allows manifests to request its methods. Connection creates actual grants for this owner.
3. In `workbench/workstation/ReactSession.tsx` read `call`. It finds the current asynchronous activation, inherits its turn and uses `onRequest` to associate the broker's request number with that invocation.
4. In `workbench/os/kernel.ts` follow `Kernel.send` into `schedule`. The broker checks authority, charges the request, clones input and later calls the endpoint. A cancellation or revocation can finish the job before the endpoint completes.
5. Read `workbench/agent.ts` for an existing use of `window.claude`. That file also owns Pulse-specific editor state. Reuse the integration pattern. Importing the Pulse panel would bring its own mutable session and workbench into the workstation.

A Slop visitor and a PatchOS owner have different scopes. Two windows may run under the same signed-in visitor. Revoking a window's grant is a local action. Only Slop and the actor can decide whether that visitor may write server data. CTK JavaScript currently runs in the trusted host environment. Local grants organize access through the broker and cannot secure the server against arbitrary code running in that page.

## 3. Make a live build without breaking the offline release

The present `workbench/workstation/app.json` contains a title and a page. Slop classifies that manifest as static. A static view has no injected `window.claude`. Declaring a capability or an actor makes a Slop app live and changes which host can serve it. Changing the current store in place would invalidate the existing site deployment.

There are three delivery targets. They can share one JavaScript bundle.

| Target | Files and host behavior |
| --- | --- |
| Local file | Keep `workstation/dist/patchos.html` self-contained with network connections disabled. |
| Current site | Keep `dist/workstation-slop` and its plain manifest. The existing guest URL stays usable. |
| Live application | Add `dist/workstation-live` with the hosted HTML, live manifest and `actor.js`. Use a separate store mounted on a live host. |

All output directories in this table are relative to `workbench`. Extend the hosted-output step of `workbench/document.mjs` to write a second destination from the already generated HTML. The helper already knows how to allow same-origin connections in a hosted copy via `slopRuntime`. Reuse that transformation only for the live copy. Configure the additional output from `workbench/workstation/build.mjs`. Existing Pulse and service-desktop builds keep their existing settings.

Proposed `workbench/workstation/live/app.json` for this ticket follows. PATCHOS-029 adds `"agent": {}` alongside `sample`.

```json
{
  "title": "PatchOS / Workstation",
  "page": "patchos.html",
  "actor": "actor.js",
  "capabilities": { "sample": {} }
}
```

Register the services before `loadPackages` in `workbench/workstation/main.tsx`, including offline. Manifest validation consults `publicMethods` before launch. Omitting a service offline would make a saved application fail verification before it could present its local editor. Instead resolve the page runtime lazily, after initial rendering. The offline editor can load and describe the missing remote features.

The initialization must distinguish three states. When `window.claude` is absent, show the offline message. In a Slop view, obtain `await claude.use("slop")` and ask `visitor()` whether authentication is needed. Use `signIn()` from that capability on a user gesture. After sign-in, resolve the capabilities and limits again. A signed-in member without model access can still call the actor if the action permits it.

## 4. Publish actor methods explicitly

A Slop **actor** is server JavaScript belonging to the hosting application. It receives an action name, the caller's arguments and a server-supplied context. The same actor serves every PatchOS program in that store. Its `defineActor` registration belongs in the proposed `workbench/workstation/live/actor.js`.

Start with three actions. They demonstrate both useful directions of data transfer and leave the interface open to arbitrary named operations defined by the application owner.

| Proposed actor method | Input | Reply |
| --- | --- | --- |
| `listProjects` | `{}` | An array of the visitor's project names and revisions. |
| `saveProject` | `{name, project}` | `{name, revision}` after storing editable source. |
| `loadProject` | `{name}` | `{name, revision, project}` for that visitor. |

Use a visitor-scoped collection and one document per project. A project is `{code, files}` as defined by `validProject` in `workbench/workstation/projects.ts`. A name must be a single supported Slop document segment. Validate the name and file map on the server, derive the visitor scope from `ctx.visitor`, and reject attempts to supply another person's identity. Keep the revision in the same record and increment it in the actor transaction. These examples replace the named copy on explicit Save. Collaborative merging is outside this ticket.

```text
actor action saveProject, requires interact
    check ctx.visitor.id and require !ctx.visitor.guest
    validate name, source map and encoded document size
    locate the document under this visitor's collection
    revision = previous revision plus one, starting at one
    write {name, revision, project}
    return {name, revision}
```

Register these as `defineActor({actions: {saveProject: {requires: "interact", run}, ...}})`. In the implementation, obtain `const db = use("db")` when the actor script loads. Use `db.doc(path).get()` and `set(record)` inside the handler. Keep the project name as the final document segment under the visitor’s project collection. The read actions require `view` plus the same identity and scope checks. The actor has its own database access. The page needs no direct database capability for these actions. Inspecting a Slop action through the CLI must still enforce the same checks. The server cannot use a claimed PatchOS PID as proof of identity.

On the page, publish one broker method per action. Maintain one explicit list of client-visible names in the proposed `workbench/workstation/slop.ts`. The method name comes from the host closure. This is the whole forwarding mechanism in pseudocode.

```text
for name in [listProjects, saveProject, loadProject]
    methods[name] = function(body, context)
        return awaitRemote(context, async function()
            api = await runtime.use("slop")
            return await api.call(name, body))
service("actor", methods)
expose("actor")
```

Adding a new actor action requires the server handler, its public name and the requesting program's declared right. A single `actor.call({action,...})` would grant every action behind that method to any program allowed to use it. Matching the broker method to the action keeps the existing permission UI meaningful. The browser sends no raw HTTP URL, credentials or target store name.

## 5. Map one model call to one broker request

Proposed `llm/1` has three methods. Each is an independent manifest right.

- `limits({})` returns a serializable view of model availability, remaining budget, allowed models and tiers. Return `{available:false}` when there is no usable runtime or capability. Render the document and local commands independently.
- `generate({prompt, context?, model?, modelTier?, effort?})` returns the text, truncation flag and applied settings from `sample`. Join the prompt and optional selected text with an explicit delimiter. Count UTF-8 bytes after joining. Never include the entire workspace implicitly.
- `json` accepts the same fields and calls `sample.json`. State the expected JSON structure in the prompt. Validate the returned fields before using them. The API parses JSON but cannot know which structure a PatchOS application expects.

For example, an application can request a list of musical tags with a JSON array example in the prompt. It must still verify that every returned value is a string before rendering a filter list. This is a useful reason to expose the existing Slop JSON operation rather than add another parser.

Resolve `await window.claude.use("sample")` and check `sample.limits()` before spending. A non-null capability alone cannot establish that the visitor has remaining budget. Offer Lunaroute entries from the reported models. A requested model can fall back to a tier. Display applied settings from the result when available. Leave the desktop open to guests and configure model spending for authorized signed-in members. Slop enforces the audience cell called `sample` and the viewer's LLM policy. An unavailable service should tell the user whether to open the live app, sign in or check model access.

### Why an ordinary promise can span a slow model call

The broker normally allows 5,000 ms per request. Simply returning `sample(...)` from a handler risks rejecting the request while the model is still working. A second job registry with polling would duplicate the broker's pending jobs, identities and teardown. We measured the alternative already present in `Kernel.send`.

```text
awaitRemote(ctx, operation)
    release = ctx.holdDeadline()
    try
        check ctx.signal before starting expensive work
        result = await raceWithAbort(operation(ctx.signal), ctx.signal)
        check ctx.signal before publishing the result
        return a plain data copy of result
    finally
        release()
```

Here `raceWithAbort` denotes a promise race with the abort event. It must handle an already-aborted signal and remove its event listener on settlement. This keeps a late network response from extending a parent hold after the owner has gone away. Use this helper in the trusted host for the remote wait only. No package field controls the deadline. For a sample call, pass the signal through to Slop and check it again after capability resolution. Recheck the signal just before invoking the SDK in every operation. For actions, `slop.call` does not advertise the same cancellation option. End local waiting on abort, release the hold and ignore late results. The action may already have committed. After an interrupted save, read the stored revision before deciding whether to repeat it.

The existing mechanism counts holds and recursively holds waiting parent deadlines. It leaves the job pending and preserves its grant, request number and root budget. This can leave a caller waiting for the remote service. Keep the existing owner limits and provide a user-visible way to close the requesting process. PATCHOS-029 adds explicit Stop for interactive runs. Do not exempt arbitrary program execution, raise the global timeout or hold it during local validation.

### Evidence from the current kernel

From the repository root run the ticket's `scripts/01-deadline.mjs` with Node 24. The script imports the real kernel and starts two identical synthetic operations. Each waits for the configured timeout plus 100 ms so completion is unambiguously on the far side of the timer. Only one invocation uses the hold. The script revokes a third invocation after dispatch.

```text
timeout 5000 [ 'Request timeout', 'reply' ]
Revoked aborted true outstanding 0
```

The first two requests dispatched before the first timed out. A waiting promise does not occupy the scheduler. The third request's signal was aborted and the pending set became empty. This measures broker behavior only. It does not establish a Slop response time or server cancellation guarantee.

## 6. Protect the data that crosses the boundary

Request capture in `workbench/workstation/capture.ts` can retain application arguments and replies. Add a method-level decision before constructing a preview. For the actor, model and forthcoming agent operations retain request metadata, phase, elapsed time and sizes. Omit private bodies, including source, answers and tool results. Nested work needs the same treatment. Add a host-only private flag to the broker context and copy it to descendant contexts and event metadata. Mark the three remote endpoints private on admission. Let `capture.ts` use that flag so a child build cannot expose a parent’s private source. Use the same metadata-only policy for project-bearing builder and launcher calls that originate directly in the editor. The broker also writes a short failure detail into its event log. Translate SDK exceptions into brief messages at the host boundary before rejection. Never put raw generated text from an invalid JSON reply into that message.

A useful inspector row reads `local.writer -> llm.generate` with a request ID and elapsed time. The content that the user explicitly shares with Slop belongs in the requesting application. Inspectors should be able to explain why a request is pending without gaining a duplicate transcript.

## 7. Implementation sequence and acceptance

1. **Build the live output.** Factor the existing hosted write in `document.mjs`. Add the proposed manifest and actor, and connect both to `workstation/build.mjs`. Keep the offline and static outputs unchanged. Compare the three generated directories and their connection policies.
2. **Connect the services.** Add `slop.ts`, call its registration before package loading and add capture redaction. Use `service` and `expose`. Keep the declarations in the first example as the smallest consumer. Check that a manifest requesting only `listProjects` cannot dispatch `saveProject`.
3. **Exercise the server.** In a development Slop app use two signed-in visitors. Have each save a different source string under the same name. Each must load its own string. Verify a guest can still use local tools. Exercise a text result and a JSON result with the fake model backend before spending real tokens.
4. **Verify delivery.** From `workbench` run `pnpm typecheck`, `pnpm check:workstation` and `pnpm workstation` at the integration checkpoint. Inspect an allowed request, a denied request and the privacy of the captured rows. Close a window while generation waits. Reopen the standalone file offline and compile Counter.

For the deployment engineer, the following is a command template for a dedicated development store on a configured server. Substitute the live host and store. Use the app name associated with that store for policy. A push replaces a store's file tree, so do not point it at the static workstation.

```sh
slop push dist/workstation-live --store STORE
slop app status STORE
slop mount set LIVE_HOST /patchos STORE
slop policy ls APP
slop policy set APP sample @member on
```

The installed CLI supplies the API references. Read `slop help app-manifest` for host classification, `slop help page-runtime` for injection, `slop help capability-slop` for calls and confirmations, `slop help actors` for server transactions, and `slop help capability-sample` for limits, signals and JSON results. No deployment or policy change is part of this design delivery.

## Later

- Large project transfers need blob storage when an encoded project exceeds Slop's document limit.
- Cross-store requests require separate authorization and are unnecessary for a desktop calling its own actor.
- Image prompts require explicit image policy and are independent of the text workflows here.
