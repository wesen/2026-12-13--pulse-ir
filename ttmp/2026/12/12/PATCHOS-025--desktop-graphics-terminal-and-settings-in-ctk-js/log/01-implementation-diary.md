---
Title: Implementation diary
Ticket: PATCHOS-025
Status: active
Topics:
    - patchos
DocType: log
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Investigation, decisions and evidence for PATCHOS-025"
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
