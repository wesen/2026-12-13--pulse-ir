---
Title: Implementation diary
Ticket: PATCHOS-025
Status: active
Topics:
    - patchos
DocType: log
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/workstation/apps/Paint.jsx
      Note: Pointer callbacks and save
    - Path: repo://workbench/workstation/apps/Settings.jsx
      Note: Archive controls
    - Path: repo://workbench/workstation/apps/Terminal.jsx
      Note: Pipelines and launches
    - Path: repo://workbench/workstation/apps/Viewer.jsx
      Note: Image handoff
    - Path: repo://workbench/workstation/runtime.ts
      Note: Method grants
ExternalSources: []
Summary: Investigation, decisions and evidence for PATCHOS-025
LastUpdated: 2026-12-12T21:44:19.630403687-05:00
WhatFor: ""
WhenToUse: ""
---

# Implementation diary

## Step 1. Publish the starting build and measure the current launch paths

I published the workstation before touching the next four applications. The public Browser now exercises the package path that prompted this project. I used the same request filter locally to establish how many windows actually mount an executable before the migration.

### Prompt Context

**User prompt (verbatim)** —

> Ok, create the three tickets, with Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable.
>
>
> (detailed document, but simple elegant composable streamlined design, no backwards compatibility needed either, you can refactor what you want).
>
> Then, implement 025, commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill)
>
> But first, push the slop app to site.slop.yolo

**Assistant interpretation** — Publish the pre-migration workstation first. Create and deliver three intern guides, then implement only PATCHOS-025.

**Inferred user intent** — Make the public build representative and give a new engineer enough information to inspect, edit and extend the remaining native tools.

**Commit (code)** — Baseline `38928d1` on main. Slop snapshot 3 is this revision.

### What I did

- Ran pnpm workstation from workbench. Confirmed app.json and patchos.html were the only two published files.
- Ran slop --server yolo push dist/workstation-slop --store patchos-app and slop --server yolo app status patchos.
- In a fresh Chrome profile opened https://site.slop.yolo.scapegoat.dev/patchos/ and captured Browser's mount. Locally ran scripts/01-probe.cjs with the Playwright module path and http://127.0.0.1:8231/patchos.html.
- Inspected the native catalog and services. Created the three active tickets, assigned tasks and wrote separate guides.

### Why

Checking the public executable resolves the ambiguity between an old deployment and missing runtime instrumentation. A test that only opens a window cannot establish the presence of bytecode.

### What worked

Slop changed from n=2 to n=3 with rev=6 and an empty broken field. The public trace showed desktop → ui.mount request #24, window #2, local.browser, @main/react and Browser.jsx:main. The local probe counted six desktop.openWindow requests and one ui.mount.

### What didn't work

The preliminary cat workbench/dist/workstation-slop/slop.yaml returned No such file or directory. The two-file folder uses app.json. No upload or launch failure occurred.

### What I learned

The native launcher allocates an owner even without a model. The branch on model in desktop.openWindow determines whether ui.mount runs. Four components in catalog.ts bypassed it.

### What was tricky to build

The service allowlist was endpoint-wide. Exposing Terminal's program lookup must leave registry.install and ui.mount private. Workspace replacement must finish its broker call before teardown.

### What warrants a second pair of eyes

Review the restricted imports and confirm that installed replacements receive no automatic authorization from their IDs.

### What should be done in the future

Re-run the same launch probe after the migration and inspect the mounted program for each application.

### Code review instructions

From workbench/workstation start with desktop.ts openWindow and ui.mount, ReactSession.tsx startReact, main.tsx allocate and the manifest definitions in apps/desktop-apps.ts.

### Technical details

Standalone artifact size 2,162,739 bytes. The source measurements and requested deployment precede the implementation. The hosted application uses the existing static Slop store, with no actor.

## Step 2. Rebase the language work on React SSR optimizations

The user requested a rebase during implementation. Upstream had merged #88 while #87 remained open. I moved the twelve language commits onto the new base, checked the resulting programs and published the rebased PR with an explicit lease. After the user merged it I pinned the actual main merge.

### Prompt Context

**User prompt (verbatim)** —

> We merged a whole lot of react-ssr related optimizations in compiler-toolkit, do you know what that is about and if you can use the same approach for compiling the react apps here?
>
> rebase
>
> Update PR #87 with force-with-lease
>
> merged #87 too

**Assistant interpretation** — Use upstream compiler changes while keeping PatchOS's host language support.

**Inferred user intent** — Resolve integration before migrating more windows.

**Commit (code)** — `c6d52f7` — pin merged CTK main. Ticket guides and probes were committed in `887a04f`.

### What I did

Compared the two histories. Ran git rebase origin/main in the js-async-await worktree, checked git range-diff, pushed 85be7d0 with an exact lease on 67d4027 and verified the merge d15191e. Reviewed CTK-JS-048 and the compiler entry points.

### Why

PR #88 improves the closed renderToString workload. ReactSession uses the host interpreter, without the native heap, so the SSR timing improvement does not predict PatchOS callback speed.

### What worked

The final plain-output run passed all 25 tests across language, construction, retype and SSR enumeration. The workstation package check, typecheck and build also passed. d15191e contains the rebased head and its tree diff was empty.

### What didn't work

git diff --cached --check first flagged trailing whitespace in the diary. Removed it before the design commit. The local submodule origin referenced an older checkout, so I fetched the URL from .gitmodules. git rebase origin/main reported CONFLICT (content): Merge conflict in apps/js/src/whole.ts. The sandboxed node --conditions=ctk-source --trace-exit test/construction.test.ts reported Error: spawnSync /tmp/ctk-js-native-6338a0b88418/ctkc-wasi EPERM. Running under tmux outside the sandbox then gave four string comparison failures. Expected strings included ANSI color escapes around numbers. NO_COLOR=1 removed the differences.

### What I learned

The existing native optimizer and resumed host functions meet in the wholeFunction entry. Whole-program compilation must still refuse resumable functions before looking for packed initializers.

### What was tricky to build

Kept the resumeKind refusal first, then packedInitializers(f). The other eleven commits were unchanged in range-diff.

### What warrants a second pair of eyes

Check the pin against upstream, and review the evidence in compiler-toolkit/ttmp/2026/12/12/CTK-JS-048. Avoid extrapolating native timings to live React.

### What should be done in the future

The user subsequently asked to wrap up all applications, so 026 and 027 now follow 025. Defer performance experiments.

### Code review instructions

From compiler-toolkit/apps/js with its dependencies installed, run NO_COLOR=1 node --conditions=ctk-source --test test/language.test.ts test/construction.test.ts test/retype.test.ts test/ssr-enumeration.test.ts.

### Technical details

remarquee reported OK: uploaded for each ticket's PDF under /ai/2026/12/12/PATCHOS-025, PATCHOS-026 and PATCHOS-027. Exact paths are retained in the respective changelogs.

## Step 3. Compile the four tools and verify the handoffs

All four application entry points now run through the same CTK-JS module loader as Browser. The host continues to own pixels, files and the archive transaction. I verified effects in a fresh browser context as well as the inspector's account of each program.

### Prompt Context

**User prompt (verbatim)** — See Step 1. Subsequent user request follows.

> ok, so then let's first wrap up all the apps and tickets we have, to call patchos a day

**Assistant interpretation** — Finish 025 and then advance through the remaining two tickets.

**Inferred user intent** — Complete the desktop without starting another compiler optimization project.

**Commit (code)** — `1d7e14c` — graphics and grants. `25e4ca7` — Terminal, Settings and restore.

### What I did

- Replaced endpoint-wide importability with expose(name, ...methods). Kept registry installation and UI mounting private. Added negative checks in check.ts.
- Converted Paint and Viewer to executable JSX with owner-bound os.Canvas, frame cancellation, revisioned PNG persistence and image handoff.
- Moved workflow routing and presentation into Terminal.jsx and kept the parser and delegated operations in workflow.ts.
- Gave Settings its declared workspace methods and moved confirmation, close checks and restart ordering into the host.
- Ran pnpm check:workstation, pnpm typecheck and pnpm workstation in workbench and the three Chrome scripts in this ticket.

### Why

DOM elements cannot cross the structured clone boundary. Layer state and frame ownership belong to the graphics service. The package should decide what to draw, how to commit an edit and which window gets a file.

### What worked

For the six baseline launches, mounts increased from one to five. Chrome recorded 33 Paint functions, 15 Viewer functions, 19 Terminal functions and 9 Settings functions. A cancelled stroke and undo left the center transparent. Redo restored [40,91,205,255]. The edited image in the 13,755-byte archive decoded to [222,73,60,255] at its center in a fresh profile. The theme and cancelled-restore prompt worked too.

### What didn't work

The first git diff --cached --check on the next diary entry found the same trailing space before a multiline quotation. Fixed the entry helper. A screenshot showed 1 records. Corrected the singular and updated the scripted assertion before repeating the round trip.

### What I learned

A real image handoff exercises separate reads under three owners. Testing just the PNG download does not cover the viewer, granted directory or archive metadata.

### What was tricky to build

Lost pointer capture follows normal pointer release. Clearing the active pointer first avoids a second finish. Restore schedules the shell restart after the request completes so destroying the owner cannot reject its own reply.

### What warrants a second pair of eyes

Inspect the new public method sets in desktop.ts and the workspace confirmation in archive.ts. Check how navigation resolves a directory and uses a new launch for Files.

### What should be done in the future

Follow the compiled apps into the Studio and supervision tickets. No independent SSR tier was added.

### Code review instructions

From the ticket run scripts/02-graphics.cjs and scripts/03-roundtrip.cjs with the Playwright module path and desktop URL. Review the screenshots under sources/screenshots.

### Technical details

These checks used two disposable profiles and an in-memory download. The exported workspace was restored inside the test profile only.
