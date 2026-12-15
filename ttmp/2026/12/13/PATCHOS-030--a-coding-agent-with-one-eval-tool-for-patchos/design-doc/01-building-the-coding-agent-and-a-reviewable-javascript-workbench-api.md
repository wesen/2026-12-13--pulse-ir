---
Title: Building the Coding Agent and a reviewable JavaScript workbench API
Ticket: PATCHOS-030
Status: active
Topics:
    - patchos
    - chat
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/13/PATCHOS-030--a-coding-agent-with-one-eval-tool-for-patchos/scripts/01-isolated-worker.cjs
      Note: Opaque worker browser experiment
    - Path: repo://workbench/AgentPanel.tsx
      Note: Existing conversation and approval interface
    - Path: repo://workbench/evaluate.ts
      Note: Earlier tool worker lifecycle
    - Path: repo://workbench/workstation/apps/Studio.jsx
      Note: Project draft handoff
    - Path: repo://workbench/workstation/apps/desktop-apps.ts
      Note: Editable desktop applications
    - Path: repo://workbench/workstation/projects.ts
      Note: Source, build and preview contracts
    - Path: repo://workbench/workstation/runtime.ts
      Note: Outer builder execution and verification
ExternalSources: []
Summary: Build an editable CTK-JS Coding Agent application with a single eval tool, project-scoped JavaScript, inspectable proposals and explicit desktop review.
LastUpdated: 2026-12-13T18:09:47.62128593-05:00
WhatFor: Implement the coding application and the constrained eval worker.
WhenToUse: Read before implementing or reviewing PATCHOS-030.
---

# Building the Coding Agent and a reviewable JavaScript workbench API

Open Counter and click Increment. The displayed number increases by one. Ask the Coding Agent to change the amount to two and show exactly where the addition occurs. A useful answer should point to the updater function, show the proposed edit, compile the changed project and let the user try it in a separate window. The original Counter should continue to work throughout the experiment.

This is the design and implementation guide for PATCHOS-030. It assumes the live Slop capabilities from PATCHOS-028 and the per-owner conversation service from PATCHOS-029. The Coding Agent itself will be an editable CTK JavaScript application. The model will see exactly one tool, `eval({code})`. A small JavaScript API inside that tool will let the model compose reads, edits, builds and queries. The user will see the code before it runs and the application changes before they become live.

## 1. Locate the two programs that will run

A **PatchOS application** is a package containing a manifest and executable programs. Its React component runs under the compiler-toolkit JavaScript runtime, abbreviated CTK-JS. Host React manages the component tree and hook state. The component receives a host-supplied `os` object with `call` and `watch`. A **tool program** is a short JavaScript function body produced by the model during a conversation. The model can emit arbitrary code. It must run separately from the trusted component.

Both examples below use an object named `os`. They are intentionally different bindings. The first sends messages through the application owner's grants. The second is a restricted workbench API constructed in a disposable worker. Never copy the first object into the second environment.

```js
// In the Coding Agent component
await os.call("chat", "send", {
  key, prompt, context, attachment
})
```

```js
// In a model-written tool program
const counter = await os.apps.open("local.counter")
return counter.file("app.js").grep(/setCount/)
```

A tool invocation can perform several local operations before returning one answer to Slop. A separate tool for every file or compiler operation would require repeated model rounds to combine their results. Ordinary JavaScript already provides variables, loops, predicates and functions. There is no PatchOS expression parser to implement.

### Supported domain

- Users select an editable shipped template or an installed source project. A proposal belongs to one selected project and one conversation turn. Opening a different target requires a new selection. The first version does not modify another window's unsaved buffer.
- Tool input is a JavaScript async function body. It can use `await`, `return`, local variables, ordinary JavaScript expressions, the documented `os` API and a local log bounded by the tool result limit. Tool output is a small JSON value or text. Local bindings last for one invocation. Successful staged source edits survive subsequent calls in that turn.
- The project contains one outer builder and named text modules. Programs may inspect the selected package's source and artifacts, read approved process and request summaries, build candidates and propose previews. A person decides whether to open a draft, preview it or install it.
- The coding workflow uses the live hosted desktop. In standalone mode the rest of the desktop remains usable. The agent window explains how to open a live deployment and keeps project inspection available without sending a prompt.

## 2. Read the current Counter before designing its API

Open `workbench/workstation/apps/examples.ts`. The Counter entry is an outer JavaScript string that calls `app("local.counter")`. Its React component is an inline string passed to `.react("main", ...)`. The relevant JSX includes this expression.

```jsx
onClick={() => setCount(n => n + 1)}
```

The first arrow is the event handler. It captures the setter and passes a second function to React. React invokes that updater with the previous state. Changing `n + 1` changes the updater. Examining only the call instruction for `setCount` would miss the arithmetic.

This distinction also matters for editing. There is **no `Counter.jsx` file** in the shipped example. App Studio represents the outer builder as `app.js`. In a named project such as Terminal, `Terminal.jsx` is a separate file. The API must display the project that actually exists. Inventing a file per component would require a reverse transformation to regenerate the builder and preserve quoting.

| Existing object | Where to find it | How the agent uses it |
| --- | --- | --- |
| `{code, files}` | `workbench/workstation/projects.ts`, `editable` and `validProject` | The unit of selection, editing and compilation. |
| Template names and installed entries | `builder.list` and `builder.project` in the same file | Select the exact project by catalog name. |
| `app.js` | `workbench/workstation/apps/studio-labels.js` | The editor label for `project.code`. |
| Named files | `workbench/workstation/apps/desktop-apps.ts`, `desktopFiles` | Actual paths into `project.files`. |
| CTK instruction rows | `workbench/bytecode.ts` and `workbench/workstation/apps/listings.ts` | Reuse `presentations` for a function listing. |
| Live observations | `workbench/workstation/main.tsx`, `desktop.ts` and `supervision.ts` | Window IDs, owner IDs, program names and request metadata. |

The selected catalog name and the manifest ID are separate fields. A template and an installed replacement may both identify themselves as `local.counter`. Resolve the exact choice through `builder.project({name})` and build the selected trusted source to obtain its manifest ID and base artifact. Keep the catalog name beside the copy. Inside a turn, `os.apps.open(id)` resolves only that attached copy and checks the ID. It cannot choose a different project by looking up a matching title.

## 3. Design the application around one visible change

Use the workstation's existing window chrome, typography, compact tables and subdued source palette. Put thread selection and the model controls on the left, the conversation in the center and the selected project on the right. Keep Stop in the composer while work is active. In a narrow window use selectable views for threads and project details, leaving the active approval reachable from the conversation.

```text
Coding Agent                    local.counter    [Inspector]
+------------+--------------------+-------------------------+
| New thread | Change step to 2   | Counter / app.js        |
| Counter    |                    | Source  Diff  Bytecode  |
| Rhythm     | eval  c7           |                         |
|            | [Show code]        | - setCount(n => n + 1)  |
| Model      | [Allow] [Decline]  | + setCount(n => n + 2)  |
| Effort     |                    |                         |
|            | Build verified     | [Preview] [Open Studio] |
+------------+--------------------+-------------------------+
| Included context: selected function         [Send / Stop] |
+-----------------------------------------------------------+
```

The diagram shows controls from successive phases together for orientation. Before approval the tool card shows the exact code and the selected target. During execution it shows the call ID and elapsed time. After execution it shows a compact result, diagnostics and a link to the related request. Display source and diffs as text. A model response cannot supply executable markup or an automatic approval.

Use `workbench/AgentPanel.tsx` as the interaction reference for threads, model selection and tool steps. Implement the workstation component as the proposed `workbench/workstation/apps/CodingAgent.jsx`. Import it as text and register a builder and file table in `apps/desktop-apps.ts`. The shipped application and App Studio must compile the same JSX. A native React entry in the launcher would lose the source, instruction listings and activation records we want to inspect.

### Proposed grants for the application

Use ordinary `.require` declarations on `app("local.coder")`. The alias is the name passed to `os.call`. The source and method determine the authority granted by the desktop. The interface names for existing services should follow their current declarations.

| Alias | Source | Rights and purpose |
| --- | --- | --- |
| `chat` | `builtin:agent` | `limits, list, open, watch, send, decide, stop, close` for the conversation. |
| `builder` | `builtin:builder` | `list, project, build, preview` for source selection, compilation and reviewed preview. |
| `launcher` | `builtin:launcher` | `tool` to open an explicit project copy in App Studio. |
| `process` | `builtin:process` | `list` for identifying running owners. |
| `ui` | `builtin:ui` | `list, inspect` to correlate a selected window with running code. |
| `telemetry` | `builtin:telemetry` | Proposed `requests` method returning a projection of broker event metadata. |

The code profile receives the attachment through `agent.send` and executes `run({code}, {callId, signal, ctx, attachment})` after approval. Validate the grant destinations for delegated aliases in the host. A cooperating package could otherwise supply an unrelated endpoint under the name `builder`. Use the owner's real grants through `delegate(ctx)`. Only the human-facing component calls `builder.preview` and `launcher.tool`. Neither operation is a worker message.

The current telemetry watch contains packages, debug views, grants and captured bodies. A coding query about calls made by Counter needs only request metadata. Add `telemetry.requests` beside the existing watch in `supervision.ts` and reuse its event filtering. Resolve the selected window and owner in trusted code. Return a bounded projection from the existing kernel event history for that owner. Do not give the agent process-control, grant-revocation, installation or general actor rights.

Shipped desktop tools currently receive one-click launch by object identity in `main.tsx`. The Coding Agent should show the project and data-sharing selection before the first send even for that exact bundle. A rebuilt copy follows normal desktop permission review. The existing trusted application model means that users must review code before installing an edited copy of the agent itself.

## 4. Compose the single tool from ordinary JavaScript

Register the following descriptor through the trusted coding profile of ticket 029. It is the only entry in the array given to Slop. The host supplies `execute`. The JSON input contains no process IDs, grant IDs or function objects.

```js
const toolDescriptor = {
  name: "eval",
  description: manual,
  inputSchema: {
    type: "object",
    properties: { code: { type: "string" } },
    required: ["code"],
    additionalProperties: false
  }
}
```

A useful manual states the scope of the selected project, the expected return type, the effects of each operation and a short example. The worker can expose the same operation descriptions to `os.help()`. Reuse the current workbench's `draft.edit`, `draft.map` and query conventions from `workbench/eval.worker.ts`. Extract the pure text and row functions when both Pulse and this worker need them. Keep Pulse's player state and draft side effects in its current host.

### Read, then edit a unique expression

First find the actual file and the lines containing the setter.

```js
const p = await os.apps.open("local.counter")
return {
  files: p.files(),
  handlers: p.file("app.js").grep(/setCount/)
}
```

A second invocation can make the requested change without relying on line numbers.

```js
const p = await os.apps.open("local.counter")
p.file("app.js")
  .edit("setCount(n => n + 1)", "setCount(n => n + 2)")
  .doc({summary: "Increment by two"})

const build = await p.build()
if (!build.ok) return build.diagnostic
return build.preview()
```

`edit` requires a single occurrence. An ambiguous match means the tool should read more context and make the selection precise. `preview()` records a request on the candidate and returns a compact description for the model. The desktop opens a preview only after the user chooses Preview and completes normal permission review.

### Use a lambda to transform a named module

In a different turn, select App Studio. It has a real module called `labels.js`. The following example changes its heading and computes a documentation note from the result.

```js
const p = await os.apps.open("local.builder")
const labels = p.file("labels.js")
labels
  .map(text => text.replace("Project files", "Workspace files"))
  .doc(({path, source}) => ({
    summary: "Rename the file panel in " + path,
    lines: source.split("\n").length
  }))
return p.diff()
```

The lambda runs inside the worker while computing the edit. Store only its returned data. A documentation note belongs to the proposal and can be shown beside changed lines. It never introduces a function into the saved project format.

### Inspect the program the model just built

```js
const p = await os.apps.open("local.counter")
const build = await p.build()
if (!build.ok) return build.diagnostic
const rows = await p.bytecode()
return rows.where(r => r.text.includes("AddSmi")).list()
```

Show the function identity and instruction offset with each matching row. The exact instruction name can change when the compiler changes. An empty list is a reason to inspect the surrounding function and its source. In the present example the addition is in the updater closure. A row in a newly built artifact is evidence about that candidate, even while the running window still has the old implementation.

### Inspect a running owner

```js
const processes = await os.processes.list()
const calls = await os.inspector.requests()
return {
  windows: processes.windows,
  events: calls.from("local.counter")
               .where(r => r.phase === "dispatch")
               .list()
}
```

A pure React state update may produce no service calls. A desktop-originated `ui.mount` is sent by the window manager. It does not demonstrate that Counter itself called a service. For a positive test, select Terminal and run `pictures`. The initial call belongs to Terminal and the nested directory call belongs to Picture Summary. Keep parent request and root numbers in the projection so the reader can examine the relationship in System Inspector.

### Proposed API reference

| Expression | Behavior |
| --- | --- |
| `await os.apps.open(id)` | Obtain the one attached project. `files()` enumerates the builder and named module labels. |
| `p.file(path)` | Select a listed file. `read()` returns its text. `lines(first,last)` uses inclusive one-based lines. `grep(pattern)` returns numbered matches. |
| `file.write(text)`, `edit(old,next)`, `map(fn)` | Change the local draft and invalidate its previous build. Each returns the file for chaining. |
| `file.doc(valueOrFn)` | Attach a JSON annotation computed from the selected path and source or supplied directly. |
| `p.diff()` | Summarize changed paths and edits. The trusted UI computes the review diff independently. |
| `await p.build()` | Compile the current proposal through the owner's builder grant. Return a diagnostic or a build summary and local preview method. |
| `await p.bytecode()` | Query the most recent successful build of the current text through existing listing printers. |
| `await os.processes.list()` | Return approved window and background summaries with stable owner IDs. |
| `await os.inspector.requests()` | Return a query over approved event metadata. `from` filters by application identity and `where` accepts a local predicate. |
| `os.help()` | Return the compact operation reference also used for the tool description. |

The worker constructs direct JavaScript objects. A file method closes over its path and draft. A query closes over an array. Predicates run in the worker. Only operations requiring trusted data or a compiler cross the message channel. This is sufficient for the examples without serializing lambdas or inventing an intermediate language for edits.

## 5. Execute model code outside the application

The Pulse workbench already constructs a worker from a bundled script and an appended asynchronous function body. `workbench/evaluate.ts` terminates it on cancellation, checks the active revision and handles requests for compilation. A worker prevents an infinite loop from occupying the desktop's UI thread. A worker created directly by a live page can still share the origin's storage and connection policy. A function that hides a variable called `claude` would leave those other paths intact.

Use a disposable worker launched by a small, trusted frame with an opaque origin. The frame permits scripts and omits `allow-same-origin`. Give it its own restrictive content security policy. A single private `MessageChannel` links the parent to the bootstrap. Only the fixed bootstrap runs in the frame. The model body runs in its worker. The host treats every worker message as untrusted, including messages that bypass the fluent API.

```text
Slop session         agent service          CodingAgent.jsx
    | eval(code) -------->|--- exact code -------->|
    |                     |<-- decide(turn, id) ---|
    |                     |
    |                trusted tool runner
    |                     |  private port
    |                opaque frame
    |                     |  disposable worker
    |                model JS + draft
    |                     |
    |          allowed build request back to host
    |                     |--- delegate(ctx) --> builder
    |<--- small result ---|<-- diagnostic or summary
    |                     |--- staged proposal --->|
```

The accompanying `scripts/01-isolated-worker.cjs` loads the current HTML's connection policy, applies the proposed live change and adds `frame-src data:` to a synthetic test document. It loads a data document with `sandbox="allow-scripts"`, `connect-src 'none'` and `worker-src blob:`. The worker computes a result, attempts to open IndexedDB and attempts a fetch to the test origin. Chrome 138.0.7204.168 produced the following measurements.

```text
origin  null             runtime  undefined
db      SecurityError    network  TypeError
value   42
```

The value proves the worker executed. Storage and the test fetch failed in this configuration. The synthetic document had no Slop runtime. The probe does not establish containment on the real host or against every browser API. Repeat the check inside the live Slop frame with its actual inherited policies. If that frame cannot start the isolated worker, disable tool execution and explain the failure. Do not silently evaluate the body in the page.

### What the trusted runner must check

The proposed `workbench/workstation/coding.ts` receives the active turn from the agent profile. It owns the canonical project copy, job identities and the permitted operations. The model worker receives only approved source and data. It has no generic message that accepts a service name and method.

1. Bind the port to the particular turn and call ID before sending code. Check the current record and abort signals on every incoming request and again when awaited work completes.
2. Decode a short list of operations such as build, listing and request summaries. Validate the operation's arguments, project shape and size. Resolve targets from the selected attachment. Use `delegate(sendContext)` so the host charges the sending owner's actual grant and preserves request ancestry.
3. Recompute the changed files from the returned source. A worker-supplied description can be inaccurate. Retain the complete local diff in the page and return only the requested small result to the model. A result beyond Slop's 16,000-character tool limit needs narrower queries.
4. On a declined step, termination, timeout or aborted turn, close the port, terminate the worker and remove the frame. Preserve the previously accepted draft. Reuse Pulse's existing 25-second local evaluation ceiling for runaway code and the shorter remaining tool lifetime when applicable. Begin the local evaluation timer after approval. The Slop tool deadline already runs while awaiting the decision.

One additional execution point deserves special attention. `runtime.author` executes `project.code` inside the builder worker. An edit to `app.js` changes that executable builder. Isolating the eval worker alone would let the same model submit its code to a same-origin worker through `p.build()`.

Use the same isolated worker launcher for the workstation's outer builder in `runtime.author`. This is the second concrete user of the transport. Keep `author.worker.ts`, `PatchSDK` and the compiler path. Pass the builder's existing request port through the trusted frame to the worker and propagate cancellation. Extend the worker creation helper at `workbench/os/host.ts` with an explicit isolated launch operation. Keep `call` and its one-reply protocol for authoring. Scope the frame policy change in the document builder to workstation output that runs this launcher, including local builds. The static and local parent pages still prohibit network connections.

For reproducibility, run `pnpm workstation` in `workbench` to provide the HTML used by the probe. From the repository root invoke Node with the ticket's `scripts/01-isolated-worker.cjs` followed by the absolute path to an installed Playwright module. The script uses its Chrome channel and intercepts a synthetic document. No Slop login or running development server is required.

## 6. Stage, verify and hand off the project

At Send the user selects a program and sees the files the tool may read. The component supplies a local attachment containing the catalog name, manifest ID, base project and editor revision. `context` contains only the excerpt and diagnostic the user chose to share. A model can subsequently request more source through a visible eval. Show the result disclosure in the approval card. A local attachment is not a promise that its contents can never be sent by an approved tool.

Keep the base project immutable. Each invocation starts from the last successful staged text. A build refers to an exact revision of that text. If the tool performs another edit, discard the link to the old artifact. A failed compilation should produce a useful file and line diagnostic so the next call can repair the proposal.

```text
on approved invocation
    copy the staged project into the isolated worker
    for each build request
        validate project and save its exact input
        compile through builder.build
        associate the result with that input
    when the worker finishes
        check turn, call and selection are still current
        validate the returned project and recompute its diff
        keep a successful artifact only for equal input
        replace staged text and publish the proposal

on user review
    if the target changed, display the new base before applying
    if Preview was selected, submit the verified candidate
    if Open Studio was selected, launch an independent copy
```

A valid edit with a syntax error can remain staged for repair. A worker that did not complete has no new staged result. Recheck the base by reloading the selected project through `builder.project` before the final handoff. Compare its `code`, file names and file contents to the starting copy. This catches an installed replacement under the same catalog name. Do not infer source identity from a title or a matching manifest version.

Two existing methods perform the user-visible handoff. The following pseudocode runs in the trusted component after a click. The proposal record is host-produced and associated with the displayed revision.

```js
// Preview asks the desktop to review the temporary package.
await os.call("builder", "preview", {bundle: verifiedBundle})

// Open Studio starts a new editor without changing an old draft.
await os.call("launcher", "tool", {
  title: "App Studio",
  input: {draft: {
    key: "project/" + crypto.randomUUID(),
    project: reviewedProject
  }}
})
```

The application can build the reviewed project again on Preview to obtain `verifiedBundle`. Keep executable objects out of the streaming snapshot. A source-only proposal plus the user-visible diagnostic is sufficient. Use the same version check on this last build as on the original proposal. In the current service, `builder.preview` returns a review acknowledgement. It does not establish that the user accepted the launch.

`workbench/workstation/navigation.ts` already permits `launcher.tool` to open App Studio. `apps/Studio.jsx` accepts `input.draft` and loads it as a recovered edit. If the user wants to keep the change, Studio can build, request installation and let the desktop show permissions. A successful build proves the package conforms to compiler checks. It cannot establish that the program is appropriate to run. Inspect changes to imports, service declarations, window entries and the outer builder before granting execution.

## 7. Implementation order and practical checks

1. **Start with an application that talks.** Register `CodingAgent.jsx` and its grants. Use ticket 029's plain profile to open two threads, select models, display usage, stream answers and stop a turn. Reuse `patchos/ui` components for listings and package data. Verify the new window itself appears under `ui.mount`.
2. **Implement the isolated launcher.** Adapt the companion browser probe to the actual hosted document. Move outer builder execution onto the same isolation mechanism and verify both Counter and the multi-file App Studio still build offline. Validate a stopped synchronous loop releases its worker.
3. **Add the code profile.** Bundle a proposed `workstation/coding.worker.ts` in `workstation/build.mjs`. Register one `eval` descriptor, its manual and the trusted runner. Use ticket 029's `decide` operation. Confirm declining an edit leaves the draft unchanged and that the next approval cannot authorize the previous call.
4. **Connect the compiler and inspector.** Reuse `builder.build` and `presentations`, expose the filtered metadata query, and propagate the original send context through delegation. Locate one request in the agent and System Inspector using its broker number. Verify that private tool inputs and source are excluded from capture, including delegated build requests.
5. **Complete the review path.** Change Counter by two, open a preview, then open a new Studio draft and inspect its builder. Leave the original window running. Repeat with a change in `labels.js` to demonstrate a named dependency. Change the target during a build and verify the old result cannot become the new proposal.

Run the workstation checks once at integration. The acceptance evidence should include a conversation with one tool name, a visible approval, an applied diff, a compiler diagnostic repaired on the next call and a working preview. The most informative final comparison is behavioral. Starting from zero, the original Counter should display one after one click. Its preview should display two.

## Later

- Editing another Studio window's unsaved buffer would require a shared revision and an explicit agreement between editors.
- Direct model-initiated actor mutations require a separate action policy and Slop's `{via:"agent"}` attribution on forwarded calls.
- A retained audit trail for tool output needs explicit storage, disclosure and deletion rules because it can contain source code.
