---
Title: Managing conversations and tool calls across the PatchOS broker
Ticket: PATCHOS-029
Status: active
Topics:
    - patchos
    - chat
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/13/PATCHOS-029--persistent-agent-sessions-and-streaming-turns/scripts/01-owner-stream.cjs
      Note: Bound stream experiment
    - Path: repo://workbench/agent.ts
      Note: Existing Pulse session ownership and Slop calls
    - Path: repo://workbench/workstation/ReactSession.tsx
      Note: Application calls and subscriptions
    - Path: repo://workbench/workstation/debug.ts
      Note: Disposal and grant revocation example
    - Path: repo://workbench/workstation/runtime.ts
      Note: Stream registration, delivery and delegation
ExternalSources: []
Summary: Connect a PatchOS owner to a persistent Slop conversation. Stream a recoverable view of the active turn, route page tools and release resources on stop, revocation and closure.
LastUpdated: 2026-12-13T18:09:47.057939097-05:00
WhatFor: Implement server-backed threads and page tool execution with process ownership.
WhenToUse: Read before implementing or reviewing PATCHOS-029.
---

# Managing conversations and tool calls across the PatchOS broker

Send a message in a chat window, watch the answer arrive and close the window. When you open the same conversation tomorrow, the messages should still exist. The old window's event subscriptions and ability to execute JavaScript should have ended when the window closed. Implementing these two behaviors requires identifying the objects whose lifetimes differ.

This guide proposes PATCHOS-029. Slop keeps a person's conversation in the hosting store. A PatchOS service holds an open connection for one running owner. A compiled application receives plain data and can start, observe and stop turns. A **turn** here means one submitted message, including the model rounds and tool calls required to answer it. The host keeps the broker context associated with that message while it runs.

The prerequisite is PATCHOS-028, which adds the live workstation build, host capability lookup, private request handling and a helper for waiting on external work. PATCHOS-030 will supply the Coding Agent's user interface and implementation of one tool. This ticket should be demonstrable with a plain chat application and a deterministic tool fixture before that editor exists.

## 1. Distinguish the things a user calls a chat

Imagine two windows of the same application. In the first, a user asks how a button works. In the second, the user opens another conversation to discuss the synthesizer. A single module-level variable named `current` cannot identify both messages. Sharing it could send a proposed synthesizer edit to the first window.

| Object | Example | Created and released by |
| --- | --- | --- |
| Store and viewer | A member using the live workstation | Slop selects these from the authenticated app view. |
| Thread | “Counter events” | A durable key in this person's store, listed by `agent.list()`. |
| Owner | PID 28 | PatchOS creates the owner at launch and destroys it when its process ends. |
| Session object | The open connection to “Counter events” | The page obtains it from `agent.open` and calls `close` when switching or leaving. |
| Turn | The pending send at broker request 54 | The owner service creates a record on Send and finishes it on settlement or cancellation. |
| Tool invocation | Call `c7` of turn 54 | Slop requests it. The sending page answers it once or aborts it. |

A session can survive a series of turns. A conversation can survive a series of sessions. A view that subscribes midway through a turn may have missed the beginning of the answer. These facts determine the storage layout, event format and cleanup rules.

### Supported inputs and outputs

The first implementation supports text conversations in a live PatchOS app, multiple named threads, one selected thread per owner and one active send per session as required by Slop. Users can select a permitted Lunaroute model, tier and effort when creating a thread. The supported profiles are plain chat and the coding profile supplied by PATCHOS-030. A profile is trusted host code that supplies instructions and optionally the single page tool. Programs pass profile names and plain data.

The API returns text history, final answers, availability and a live view of the current turn. Tool approval prompts and the local workspace attachment are transient. A process that opens an existing thread gets the history Slop supplies. It must not reconstruct executable tool requests from historical text.

## 2. Understand the underlying page API

Read the installed `slop help capability-agent` alongside `workbench/agent.ts`. The existing Pulse panel already performs the essential sequence. It checks the visitor, chooses a model, opens a session and sends a prompt with context. Its `activeKey`, `session` and `current` variables are shared by one page. The workstation can run several independent programs, so move those responsibilities into records indexed by owner. Keep Pulse's existing consumer separate.

Slop exposes `agent` in the page. The actor cannot obtain a persistent session via `use("agent")`. Add `"agent": {}` beside `"sample": {}` in the proposed live manifest from PATCHOS-028. Both spend through the same Slop policy cell named `sample`. Check the viewer and `agent.limits()`. Keep guests able to open the desktop, and enable sending for signed-in members with access and budget. Read the model list from the service.

| Slop API | Relevant contract |
| --- | --- |
| `await claude.use("agent")` | May resolve to null. A static page may have no `claude` object at all. |
| `await agent.list()` | Lists this viewer's sessions in this store with key, title, timestamps, running state and usage. |
| `await agent.open(key, options)` | Creates or resumes a server session. Creation fixes the system instructions and model settings. Supply the page's tools on every open. |
| `await session.history()` | Returns role and text rows. Project user, assistant and error entries into the UI. |
| `session.send(prompt, options)` | Streams with `onText` and resolves to `{text, truncated}`. Each session permits one active message, including across tabs. |
| `session.on(handler)` | Returns an unsubscribe function. Use lifecycle events to notice another tab finishing work. |
| `session.stop()` | Requests cancellation of the current server run. Its scope is the session. |
| `session.close()` | Releases the page's connection. A server run may continue. |

Do not add a second transcripts table for this feature. Slop already associates history with the viewer and the store. Duplicating it in IndexedDB would add another retention policy and a reconciliation problem when a user opens a second browser. The workstation needs only a projection of the selected conversation and any changes the local user is currently reviewing.

## 3. Proposed application contract

Register `service("agent", methods)` and expose its public methods through `workbench/workstation/runtime.ts`. The proposed `workbench/workstation/agent.ts` owns those methods. The component imports an alias and uses ordinary PatchOS messages.

```js
.require("chat", {
  iface: "agent/1", source: "builtin:agent",
  rights: ["limits", "list", "open", "watch",
           "send", "stop", "close"]
})
```

A client with the coding profile additionally requests `decide`. The host verifies that the initiating grant contains the required method set for the profile. Keep one agent import per client for this contract. Require the same grant for operations on the open session. The host obtains owner and grant identifiers from the broker context.

| Method | Request | Result or effect |
| --- | --- | --- |
| `limits` | `{}` | Availability and permitted model settings, using the visitor rules from ticket 028. |
| `list` | `{}` | Thread summaries filtered to the caller's application namespace. |
| `open` | `{create:{title,profile,model?,modelTier?,effort?}}` or `{key}` | Select a new or existing thread and return its key, title, profile, effective settings, running flag and display history. |
| `watch` | Called with `os.watch` | Subscribe to the current owner's latest turn snapshot. Returns local unsubscribe immediately. |
| `send` | `{key,prompt,context?,attachment?}` | Resolve with `{text,truncated}` when the complete turn finishes. |
| `decide` | `{turn,callId,allow}` | Resolve the current matching tool approval. |
| `stop` | `{turn}` | Signal cancellation of the matching local send. |
| `close` | `{key}` | Release this owner's open connection and local selection. |

The key on Send prevents an old composer from sending to a newly selected thread. Changing selection while a local send is active requires stopping it or waiting for completion. Prompt delivery to Slop must include the turn controller’s signal. Connect the broker context’s abort signal to that controller and remove this connection when the turn ends. A user can still read a conversation running elsewhere. If another tab began the run, show its status and refresh history on completion. Do not offer this window's local Stop control for that run.

### Creating a key that can be reopened

Use the application ID held by the bound package in the host and a newly generated unique thread ID. Include the host profile name so resumption can reconstruct its tools. For example, `patchos:local.coder:code:UUID` represents a fresh coding session. Use an unambiguous encoded application component, split the key into exact fields and respect Slop's limit of 200 characters. In `workbench/workstation/main.tsx`, `allocate` already calls `connect(m.id, m.requires)` before dispatching to either a background task or a window. For these connections `ctx.owner.label` is the manifest ID. Reuse that value. A window title or a client-supplied ID is insufficient.

The namespace is an organizational filter inside one viewer's store. It provides no isolation from arbitrary trusted code sharing the page. A new thread receives a new key, even if the title and settings match. A model change creates a new thread. The UI can offer to include selected earlier text as context after showing the user what it will send. Reopening a key with different settings leaves the existing model and system instructions in effect.

## 4. Send one message and observe it

The ordinary chat component can be small. This proposed sketch omits the form markup and error display. The initial subscription returns an unsubscribe function suitable for the cleanup of a React effect.

```js
const [live, setLive] = React.useState(null)

React.useEffect(() => {
  return os.watch("chat", "watch", setLive)
}, [os])

async function ask(key, prompt) {
  const result = await os.call("chat", "send", {key, prompt})
  return result.text
}
```

The Send handler remains asynchronous while the subscription receives updates. The broker can continue dispatching other requests, including Stop and Decide. The proposed service wraps each remote wait with `awaitRemote` from ticket 028. The send remains one observable broker job. The subscription is the existing stream mechanism, separate from the final reply.

```text
Component           agent service            Slop page session
   | watch ------------>|                           |
   |<-- idle snapshot --|                           |
   | open {key} ------->|-- open, history --------->|
   |<-- header + rows --|<--------------------------|
   | send ------------->|-- send(prompt) --------->|
   |                    |<-- onText("Use") --------|
   |<-- text "Use" -----|                           |
   |                    |<-- onText("Use X") ------|
   |<-- text "Use X" ---|                           |
   |                    |<-- {text, truncated} ----|
   |<-- final snapshot -|                           |
   |<-- send reply -----|                           |
```

Slop supplies `{text, delta}` on each text update. Assign `text` to the current assistant row. Appending the two complete strings in this diagram would produce `UseUse X`. Use one screen row for the pending answer, replace it at settlement and reconcile it with history on reopening. The final broker reply must not create a second assistant row.

### A snapshot that survives resubscription

The current `ReactSession.watch(alias, method, notify)` makes a call without a subscription payload. `runtime.stream` returns a handle containing the real grant ID and method. `listen` checks the owner, the grant and the method, then passes the owner and callback to the producer. This suggests a single stream per owner. There is no need to add a thread-ID parameter to every PatchOS subscription.

Store the latest small state and issue a plain copied value immediately when a listener attaches. When no message is active the snapshot identifies the selection and idle status. During a message the shape can look like this.

```yaml
key: "patchos:local.coder:code:example"
turn: 54
phase: awaitingApproval
text: "I found the increment handler."
pending:
  callId: "c7"
  name: eval
  code: "return os.apps.open('local.counter').files()"
```

Here `turn` is the **send request number**, obtained from `ctx.request`. A tool call has its own `callId`. The owner is implicit in the validated stream. Store pending state before notifying, so a user who changes views during an approval can recover the question. Do not include the entire project or full conversation in each text update. A final coding proposal can be delivered once in the completed snapshot and retained until the next send or dismissal.

The companion script `scripts/01-owner-stream.cjs` bundles the actual runtime with the repository's esbuild. It creates two owners with the same label, sends a watch request and tries to reuse its handle. With Node 24 and the workbench dependencies installed it observed the following.

```text
initial [ { owner: 1, text: 'latest' } ] listeners 1
other owner: Invalid stream grant
after revoke 0 stops 1
```

Revocation followed by a manual unsubscribe released the producer once. The experiment verifies subscription routing. It also shows why using the application name as a global key for pending approvals would be incorrect.

## 5. Carry a tool call back to its sender

Slop keeps the conversation and runs the model loop. When the model calls a page tool, the session object that sent the message runs its `execute(input, {signal, callId})` function. Tools are supplied at open time. The workspace selection can change between messages. Capture the owner session record in the tool closure and look up its active turn at invocation time.

Keep these responsibilities separate in the proposed service. The owner record stores the selected key, live SDK object, grant ID, unsubscribe function and current turn. The turn stores its send context, abort controller, latest snapshot and at most one pending approval. This follows Slop's serial execution of page tools. A watcher is a listener on the owner, so it can remain attached when the selected thread changes. Release any listener state when the owner closes.

A **profile** needs only a system prompt and an optional tool description, input schema and implementation. Register the coding profile in trusted startup code. The application requests it by name. The plain profile supplies no tools. The proposed host signature is `run({code}, {callId, signal, ctx, attachment})`. Pass only its compact tool result back to Slop. Deliver any review proposal to the owner through the snapshot separately. Ticket 030 supplies a single descriptor named `eval` and a runner that works against the selected project. The broker accepts no executable function in the request.

```text
open(owner, selection)
    allocate a session record bound to owner and grant
    construct the page tool closure over that record
    open the Slop session and read its history
    if this selection has been superseded, close the result
    otherwise publish the selected record

send(record, request, ctx)
    validate the selected thread and reserve its turn
    remember ctx, the local attachment and cancellation
    try
        prepare the profile's local state
        await session.send(prompt, {context, signal, onText})
        return the answer and truncation flag
    finally
        settle outstanding approval and release local work
        clear this turn only if it is still current
```

Reserve the turn before the first asynchronous preparation step. Otherwise two rapid clicks can both observe an empty slot. Use object identity when committing asynchronous results. Closing a window while `agent.open` is pending must prevent the resulting connection from becoming the current record. Close that late connection immediately.

### One approval, one execution

For the coding profile the tool validates `{code:string}` and publishes the exact code under the current turn and call ID. It waits for a decision. The proposed method `decide` arrives as a separate broker request from the same granted owner. Resolve only the matching pending approval, remove it before executing and treat the tool's abort signal as dismissal. If the reader declines, report “Step declined” to the model. It can still answer the question in prose.

The host calls the profile runner with the saved **send context**, the validated input, the tool signal and the current local attachment. This matters for inspecting causality. Using the Decide request as the parent would attribute compiler work to a short-lived button click and lose the original question's remaining budget.

```text
send request 54 (owner 28, root R)
  Slop requests eval c7
  watch publishes {turn:54, callId:c7, code}
  decide request 57 authorizes c7 and returns
  runner uses delegate(sendContext)
      builder.build request 58 (parent 54, root R)
  tool resolves with a small JSON result
  Slop continues the response to request 54
```

The local attachment and model context are separate fields. The host sends only explicit `context` to Slop. Check its 65,536-byte UTF-8 limit on the finished string. A page tool returns text or JSON, and Slop truncates text beyond 16,000 characters. Prefer answering a focused query about one function over serializing an executable. Tool results become model input. The review display should identify what reads the model is asking to perform.

## 6. End a run without losing the thread

There are several ways to end the local association. Implement them together in one function that owns the session record and its current turn.

- **Stop on the active turn.** Abort the controller passed to `session.send`. Reject a waiting approval and signal the tool runner. Keep the thread selected. The next message uses the same open session after settlement.
- **Switch threads.** Once the local turn ends, unsubscribe from `session.on` and call `close()` on the old page session. Open the chosen key and replace the history. Never call `delete()` on switch.
- **Owner destruction or grant revocation.** Cancel the locally owned turn, terminate local work, detach listeners and close the page session. A late callback may still arrive. Compare its record and turn before publishing anything.
- **Another tab is running.** Observe its lifecycle and refresh history after the event. A server response of `run_active` means the selected thread is occupied. Avoid retrying a submitted prompt automatically.

A page connection's `close()` does not stop a server run. A global `session.stop()` can affect a send that began in a different tab. Use the local send signal for its own cancellation. Do not promise immediate server termination after network loss. On reopening, let Slop report the running status and history.

The kernel aborts pending requests on revocation. A completed `open` can leave an idle connection behind, so cancellation of pending requests alone cannot dispose of it. Use `dispose.get(owner.id)` for process cleanup. Extend the existing revocation handling to close records whose grant became invalid. Preserve the stream cleanup in `runtime.ts` and the debugger callback in `debug.ts`. Feed revocation through the shared hook rather than replacing it.

## 7. Implementation map and review exercises

1. In the live manifest and `workbench/workstation/slop.ts` enable page agent access and reuse the capability checks and deadline helper. In `main.tsx` register the proposed `agent.ts` before loading packages. Use the existing owner label from allocation for the key prefix.
2. Implement `limits`, `list` and `open` first. Exercise two distinct conversations and reopen the first in another page for the same account. Confirm the history and settings. Verify a fresh account sees its own list.
3. Implement `watch` with `stream` and `send` with one pending record. Use a fake session that emits “Use” then “Use X”. Attach a second listener between updates. Each listener should end on “Use X”. No tokens need to be purchased to exercise this.
4. Add `decide` and the optional tool closure. Have the test profile return the call ID after approval. Try to answer from a different owner with the same application ID. Stop a second request while it is waiting and check that no invocation began.
5. Implement close and revocation. Reuse `workbench/workstation/check.ts` for deterministic service checks and `check.mjs` for the build boundary. In the live view, check one real session against a configured Slop test backend and inspect the broker tree. Captured agent traffic must omit prompts, code, history and replies.

For the final walkthrough, start a plain chat, switch threads, resume, then open a second application instance and close the first while the second is answering. The second answer should continue, and reopening the first thread should recover its server history. This is the smallest exercise that distinguishes a per-owner service from the earlier Pulse singleton.

### Source and API reference

- `workbench/agent.ts` contains `account`, `open`, `history`, `send` and the current single-tool registration. Read `workbench/AgentPanel.tsx` for the controls already familiar to Pulse users.
- `workbench/workstation/ReactSession.tsx` contains `call` and `watch`. `runtime.ts` contains `stream`, `listen`, `delegate` and `connect`. All are existing APIs.
- `workbench/workstation/debug.ts` demonstrates how a waiting operation is released on detachment. `capture.ts` controls what the inspector retains.
- `slop help capability-agent` specifies session keys, tool registration, history and cancellation. `slop help capability-sample` specifies the shared limits response. `slop help llm-access` describes budget eligibility.

## Later

- Image-bearing messages need an explicit sharing workflow for source files and rendered screenshots.
- Cross-device persistence of local tool cards would require a separate retention decision beyond Slop's text history.
- Background runs after window closure require a long-lived client capable of servicing page tools.
