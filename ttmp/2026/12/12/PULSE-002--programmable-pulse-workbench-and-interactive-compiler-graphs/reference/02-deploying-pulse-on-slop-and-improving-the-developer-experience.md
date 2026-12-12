---
Title: Deploying Pulse on Slop and improving the developer experience
Ticket: PULSE-002
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PULSE-002--programmable-pulse-workbench-and-interactive-compiler-graphs/scripts/07-hosted.cjs
      Note: Anonymous smoke check
    - Path: repo://workbench/app.json
      Note: Capability manifest
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T12:47:46.953449072-05:00
WhatFor: ""
WhenToUse: ""
---

# Deploying Pulse on Slop and improving the developer experience

Pulse is a useful deployment test because the same page runs from disk, from a local Slop shell and from a cloud shell. It builds a Wasm module in a worker, evaluates trusted JavaScript and streams audio without a server. The only server feature the author needs is a private coding conversation. The operator wants anyone to play the demo and signed-in members to spend their own model budget.

**The main documentation gap is a way to answer one question for a mounted URL. What can an anonymous browser do here, and what changes after sign-in?** We needed separate evidence from the remote configuration, store, live host, grant, app policy, server budget and browser runtime. Each has a reason to exist. An operator should be able to inspect them together.

## What actually shipped

| Target | Shell | Application snapshot | Data store | Guest | Member |
|---|---|---|---|---|---|
| local | [Pulse](http://apps.localhost:18300/pulse) | pulse-app 4, rev 8 | pulse | view | sample enabled |
| yolo | [Pulse](https://apps.slop.yolo.scapegoat.dev/pulse) | pulse-app 3, rev 6 | pulse | view | sample enabled |

These are the snapshots following the single-tool change in Git commit `3cea23d`. Both pushes contained two files. No actor, database, file grant or public write permission was necessary. Guest view is sufficient because edits and compilation happen in the page. Both servers have a 2,000,000 token monthly member row. The cloud row already existed. Local initially had only an administrator row. We changed the local server-wide row with explicit approval. A person's effective access can differ from the group default.

### Reproduce a fresh deployment

First inspect the selected server, existing names and mounts. This example uses the local target. Substitute `yolo` and `apps.slop.yolo.scapegoat.dev` together for the cloud. Reuse the final push command alone for an update.

```sh
slop help --all
slop help page-runtime
slop help capability-agent
slop help access-control
slop help llm-access
slop remote ls
slop --server local mount ls
slop --server local store ls
cd workbench
pnpm build
slop --server local store new pulse-app
slop --server local push dist/slop --store pulse-app
slop --server local store new pulse --app pulse-app
slop --server local policy set pulse-app sample @member on
slop --server local mount set apps.localhost:18300 /pulse pulse
slop --server local grant set pulse @guest view
```

An update replaces the application tree. An operator should verify the directory before pushing. Publishing `dist` would have included local test output. `dist/slop` contains only `app.json` and `pulse.html`. Avoid recreating the instance on an update because the instance owns session history.

```sh
slop --server local grant ls pulse
slop --server local explain can pulse view --subject @member
slop --server local policy ls pulse-app
slop --server local llm ls -o table
slop --server local llm usage
```

The last command reports the caller. In our first local check the caller had admin access with no limit. Extrapolating that result to an ordinary member would have been wrong. Inspect the audience rows independently. The following command records a **server administration change** performed once with authorization. It does not belong in a routine app deploy script.

```sh
slop --server local llm set @member on --budget 2000000
```

## Observations and specific improvements

### 1. Targeting and host discovery

Our default remote was the cloud while the first request explicitly named the local computer. `slop remote ls` identified `http://slop.localhost:18300`. Its live application origin was `http://apps.localhost:18300`. The yolo server had mounts on both `apps.slop.yolo.scapegoat.dev` and `site.slop.yolo.scapegoat.dev`. `slop --server yolo host ls` returned an unknown command. Existing `mount ls` output gave us a usable live hostname. We did not test discovery on an empty installation.

**CLI request.** Print the resolved server origin, app store, instance and affected live URLs in push output. Surface configured live and static hosts in the mount help or a read-only discovery command. Include an example for an empty installation. The cheapest improvement is one end-to-end recipe that passes the same explicit server on every command.

### 2. Application and instance names

The two names are easy to exchange. The application holds the page and manifest. Its policy controls which audiences receive the capability. The instance holds the viewer's session scope and is the target for grants and mounts. The mount command usefully printed a note explaining that guests could not read the instance. That note predicted exactly what a new Chrome profile saw.

**Documentation request.** Present a diagram beside the push recipe and label each command with its target. A future `mount inspect` command could resolve these edges in one lookup.

```text
browser /pulse -> instance pulse -> application pulse-app -> snapshot
                    |                    |
                grant view           policy sample
                    |                    |
                 audience ---------- viewer's LLM allowance
```

### 3. The agent capability uses the sample policy cell

The deployed manifest declares only `capabilities.agent`. The policy command is `policy set pulse-app sample @member on`. This is documented in `slop help capability-agent`. It is difficult to infer from the manifest alone. Policy output also showed `allowed: false` alongside `effective: true` for subscribers, because member policy includes them.

**CLI request.** Print the granting cell and covered capabilities together, for example “sample grants agent and sample”. In the table lead with effective access, then display the direct setting and inheritance. Keep the existing detailed explanation.

### 4. Guest behavior is a normal interaction

The first private page returned the sign-in shell and a 401 to an anonymous Chrome session. After the guest grant, the page compiled and played successfully but showed “Agent unavailable. Check the Slop sample policy.” The policy was correct. Pulse had mistaken an expected guest restriction for a deployment fault.

We now request `claude.use('slop')`, call `visitor()`, show `signIn()` to guests and request `agent` for signed-in viewers. No user profile scope is necessary. A signed-in viewer still needs `agent.limits().available`. This order belongs at the top of the agent tutorial.

**API request.** Expose a viewer-safe explanation for a missing capability, with distinct information for sign-in, undeclared capability, denied audience, missing backend and exhausted budget. The existing null return is enough to hide an option but insufficient to tell a user what to do next.

### 5. Budgets span applications

The app policy was on for members on both targets. The local member population still had no general allowance. On yolo even the guest group had a server budget, yet guest access to Pulse chat correctly remained off. Giving a guest view access to the store did not turn on the sample cell.

**Operator request.** Add a read-only explanation for a proposed audience and capability on a particular mount, combining the existing store explanation, effective policy and budget source. Show a conspicuous scope note beside `llm set`. A per-app cap is worth considering if more public demos share one server.

### 6. Model discovery and conversation lifetime

The server chooses models. The UI filters the viewer's `limits().models` by `provider === "lunaroute"` and passes a selected model ID when opening a session. If the server advertises no LunaRoute entries the UI shows configured tiers. Changing the tier, model, effort or system instructions on an existing key does not reconfigure that server session. Frontend tool functions are registered anew. Replacing the three original tools while retaining their system prompt would have left the model with obsolete instructions. Pulse uses `pulseJS` for the current thread family. The earlier sessions remain on the server.

**API request.** Add the effective tier, model, effort and an application-supplied prompt version to session list metadata. Provide an example of reopening a thread with new functions and starting a new thread for a new instruction set. Document how to see the configured models without making a paid request. We verified the chooser with a fixture. Real model availability under an ordinary signed-in account remains unverified.

### 7. Bundling, page injection and workers

The standalone CTK page sets `connect-src 'none'`. The hosted variant needs same-origin requests to the Slop runtime. We changed only that directive in the hosted copy. The shell injects the runtime ahead of application scripts. The compiler and evaluator use Blob workers. The audio processor uses a data URL for Chrome file playback. We avoided a page-wide JavaScript eval permission by putting the approved body in a fresh worker script. A worker can still execute arbitrary JavaScript. Users should review generated code.

**Documentation request.** Include a minimal prebuilt HTML example with a hashed script, Blob worker, same-origin connections and Wasm. Say which policies come from the shell and which come from the user's document. Show how to verify the page through the mounted shell. The standalone policy was an integration constraint, not a reproduced Slop CSP defect.

### 8. What a deployment test proves

- `scripts/05-studio.cjs` exercises the file build including playback, links, profiling and local review.
- `scripts/06-slop.cjs` injects a simulated viewer and agent. It checks that exactly one tool is registered, runs an approved JS body, stages Gain and compiles and profiles it. This checks actual worker and tool code but bypasses the remote model, authentication and session event transport.
- `scripts/07-hosted.cjs` opens both public URLs without credentials, waits for a compiled build, starts playback and checks the guest prompt. Both reported Resonator at 48 kHz. This checks browser execution, not the physical speaker output.

Automatic approval review rejected an attempt to sign into a development account without explicit authorization for that identity. That restriction came from the execution environment. The public checks used no impersonation. We did not send prompts to a billed model. A local esbuild collision between `Agent.tsx` and `agent.ts` was also ours and was fixed by renaming the UI file. Neither issue was a Slop service failure.

**Testing request.** Document one test flow for a guest, one for a deliberately provisioned member on the fake backend and one optional live-provider smoke test. Include a recipe for the single-tool case using `/tool eval {"code":"return lab.presets()"}`. The fake backend verifies the transport. Only the live test establishes that the provider chooses the tool appropriately.

## Code and documentation landmarks

The relevant consumer code is in `workbench/app.json`, `build.mjs`, `agent.ts`, `AgentPanel.tsx`, `evaluate.ts` and `eval.worker.ts`. The Slop checkout here is at `/home/manuel/code/wesen/slop-computer`. Start with `apps/pinboard/js/agent.js` for session reuse, `pkg/doors/pages/assets/claude.js` for list and history, and `pkg/llm/gepp/backend.go` for model lookup. The most useful CLI pages were `page-runtime`, `capability-slop`, `capability-agent`, `llm-access` and `access-control`. The fastest documentation improvement would be to link them from a single “public app, member chat” recipe with the two actual browser outcomes.
