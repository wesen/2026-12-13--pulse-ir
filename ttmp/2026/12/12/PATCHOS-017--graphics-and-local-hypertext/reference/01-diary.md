---
Title: Diary
Ticket: PATCHOS-017
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/workstation/apps/Browser.tsx
      Note: Implementation
    - Path: repo://workbench/workstation/apps/Files.tsx
      Note: Implementation
    - Path: repo://workbench/workstation/apps/Paint.tsx
      Note: Implementation
    - Path: repo://workbench/workstation/graphics.ts
      Note: Implementation
    - Path: repo://workbench/workstation/sdk.ts
      Note: Implementation
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T15:42:24.308826765-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Specify graphics and local hypertext

A user draws a curve in Paint, saves a PNG and embeds it in a Markdown note. The same note is open in Browser. Draw another curve and save again. Both previews should update. This exercise separates a mutable graphics surface, a committed file and a local resource locator. Each has a different lifetime and a different owner.

### Prompt Context

**User prompt** See PATCHOS-015 Step 1 for the verbatim request.

**Assistant interpretation** Paint and reopen PNGs through scoped surfaces.

**Inferred user intent** Resolve local pages and refresh referenced images.

**Commit (code)** 5181e4f is the starting design revision.

### What I did

Read handbook §§9, 11.3, 12.4–5 and compared os/surface.tsx os/frame.ts pulse/src/ctk.mjs under workbench with the requested behavior. Wrote the intern guide and staged the exit criteria.

### Why

Use the first-release surface, layer, stroke, frame and hypertext contracts in §§9 and 11.3. Supported input includes scoped PNG files, bounded pointer paths, Brush and Frame programs, Markdown, safe rich content and local patch URLs. The portable desktop does no remote fetching. A user can choose to open an external link in their host browser. Arbitrary embedded websites are outside the release.

### What worked

Confirmed the handbook import and ticket links. Reviewed Form Skate app/skate.css and workbench/document.mjs.

### What didn't work

No design command failed. The API examples are targets for implementation.

### What I learned

Use a closed rich-text vocabulary for both Markdown and Browser. Text, headings, links and image references suffice for the core exercise. A parser library helps with nested syntax but does not decide which resource requests are allowed. Never feed raw HTML or arbitrary authored URLs into privileged UI. The offline CSP provides another restriction.

### What was tricky to build

Separating the host and package responsibility is central to Graphics and local hypertext.

### What warrants a second pair of eyes

Paint with a solid brush and a second computed brush. Cancel mid-gesture, undo, redo, export and reopen. Compare decoded pixels for the opaque fixture rather than compressed PNG bytes, which can differ between encoders. Insert the image in Markdown, navigate to the note, edit the picture and follow the new file revision. Inspect the history and bookmarks after reload. Close the view during repeated frame updates and check that no callback can redraw the disposed resource.

### What should be done in the future

Paint and reopen PNGs through scoped surfaces. Then resolve local pages and refresh referenced images.

### Code review instructions

Read design-doc and start with workbench/os/surface.tsx.

### Technical details

GFX-01, GFX-02, WEB-01 are the primary gates.
## Step 2. Implement graphics and local hypertext

Built independent two-layer surfaces, stroke rollback and history, PNG interchange, image viewing and local hypertext.

### Prompt Context

**User prompt** See PATCHOS-015 Step 1.

**Assistant interpretation** Paint and reopen PNGs through scoped surfaces.

**Inferred user intent** Resolve local pages and refresh referenced images.

**Commit (code)** This entry accompanies the milestone implementation. See the next checkpoint or the parent changelog for its commit.

### What I did

- workbench/workstation/graphics.ts
- workbench/workstation/apps/Paint.tsx
- workbench/workstation/apps/Browser.tsx
- workbench/workstation/apps/Files.tsx
- workbench/workstation/sdk.ts

### Why

A user draws a curve in Paint, saves a PNG and embeds it in a Markdown note. The same note is open in Browser. Draw another curve and save again. Both previews should update. This exercise separates a mutable graphics surface, a committed file and a local resource locator. Each has a different lifetime and a different owner.

### What worked

Chrome drew three strokes, undid and redid, saved and reloaded a 960-wide PNG, blocked traversal, followed Welcome and loaded the relative Markdown image.

### What didn't work

The React focus update replaced anchors before click. Direct per-pixel expression decoding took 7.8–40.6 ms at radius 12 in two Chrome runs.

### What I learned

Kept link callbacks in a ref and bound numerical brush operations once per stamp. The final run measured 5.3, 4.5 and 2.4 ms. The 64 MiB undo budget permits at most one full 4096 square RGBA snapshot.

### What was tricky to build

Built independent two-layer surfaces, stroke rollback and history, PNG interchange, image viewing and local hypertext.

### What warrants a second pair of eyes

Extend built-in brush execution to verified guest brushes and CTK and add tiled history.

### What should be done in the future

Keep the remaining acceptance evidence open until it is demonstrated. Compose the sequencer using ordinary View and Action

### Code review instructions

Run pnpm typecheck and pnpm workstation under workbench. From the repository root run node with scripts/01-browser.cjs in this ticket followed by the path to Playwright. Inspect graphics.ts first.

### Technical details

GFX-01, GFX-02, WEB-01 · Handbook sections 9, 11.3, 12.4–5. Kept link callbacks in a ref and bound numerical brush operations once per stamp. The final run measured 5.3, 4.5 and 2.4 ms. The 64 MiB undo budget permits at most one full 4096 square RGBA snapshot.

## Step 3. Lower brush programs through CTK

Moved raster kernels to verified Mid and added an Art Tools package.

### Prompt Context

**User prompt** “make sure this is a slick OS, visually and implementation wise. we are breaking new ground, no quality compromise”

**Assistant interpretation** Lower brush programs through CTK.

**Inferred user intent** Keep the workbench programmable and legible.

**Commit (code)** See the parent changelog for the implementation commit.

### What I did

Built four-return Wasm functions in brush.ts. Kept Canvas and layer history on the host.

### Why

Guest brush expressions need a numeric vocabulary with no browser imports.

### What worked

A 51 B probe returned [2,2,2,4]. The updated offline script selected Cross, rendered and reloaded the PNG.

### What didn't work

The node probe needed the document build nodePaths. The first Worker message contained builder callbacks and could not clone.

### What I learned

Program.build now emits plain data. Browser stamp preparation measured 7.9, 3.2 and 0.8 ms for Ink, Mist and Cross. These observations do not establish a general speedup.

### What was tricky to build

The worker shares the Pulse compilation entry but never accepts caller-supplied Mid.

### What warrants a second pair of eyes

Review imported brush limits and extreme pen movement.

### What should be done in the future

Tile large surfaces and evaluate pressure inside kernels.

### Code review instructions

Run pnpm check:workstation then scripts/01-browser.cjs. Inspect graphics.ts and brush.ts.

### Technical details

Four exactly representable dyadic samples compare alpha against the radial equation.

### Workstation evidence

Captured in Chrome at 1440 × 900. See the baseline report in PATCHOS-014 for the recorded interaction and its limitations.

![Paint](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-paint.png)

![Browser](../../PATCHOS-014--patchos-workstation-v3/sources/screenshots/v3-browser.png)
