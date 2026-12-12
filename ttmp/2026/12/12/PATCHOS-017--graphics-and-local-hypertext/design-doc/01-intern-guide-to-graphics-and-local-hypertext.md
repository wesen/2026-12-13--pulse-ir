---
Title: Intern guide to graphics and local hypertext
Ticket: PATCHOS-017
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-014--patchos-workstation-v3/sources/patchos-workstation.md
      Note: Normative handbook
    - Path: repo://workbench/os/frame.ts
      Note: Current implementation reference
    - Path: repo://workbench/os/surface.tsx
      Note: Current implementation reference
    - Path: repo://workbench/pulse/src/ctk.mjs
      Note: Current implementation reference
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T15:42:23.893242946-05:00
WhatFor: ""
WhenToUse: ""
---

# Intern guide to graphics and local hypertext

This is the implementation guide for milestone 3 of PatchOS Workstation. The design baseline is commit 5181e4f. New paths below are proposed under workbench/workstation. Existing paths are relative to workbench unless otherwise indicated. For the complete schemas consult the imported patchos-workstation.md in PATCHOS-014, sections 9, 11.3, 12.4–5. The walkthroughs describe acceptance targets. Measured outcomes belong in the implementation diary.

## One drawing, three consumers

A user draws a curve in Paint, saves a PNG and embeds it in a Markdown note. The same note is open in Browser. Draw another curve and save again. Both previews should update. This exercise separates a mutable graphics surface, a committed file and a local resource locator. Each has a different lifetime and a different owner.

Use the first-release surface, layer, stroke, frame and hypertext contracts in §§9 and 11.3. Supported input includes scoped PNG files, bounded pointer paths, Brush and Frame programs, Markdown, safe rich content and local patch URLs. The portable desktop does no remote fetching. A user can choose to open an external link in their host browser. Arbitrary embedded websites are outside the release.

## Two computation models

```text
pointer batches -> stroke -> Brush -> layer pixels -> PNG
                             |                       |
                         tile history           file revision
                                                     |
scope samples -> Frame -> presenter     Browser <- resolver
```

Brush computes a pixel from a bounded input neighborhood, pointer data and parameters. It cannot choose a different file or obtain a canvas context. Frame evaluates bounded geometry over a snapshot and emits drawing commands. A scope redraws from fresh data, whereas a stroke changes the pixels that will be present in the next stroke. Clearing the whole display on every frame is appropriate for the former and destroys the latter.

The existing `workbench/os/frame.ts` evaluates numeric expressions over waveform points. `os/surface.tsx` owns one canvas and draws them. Retain the separation between data and drawing. Generalize the presenter for Paint and the future Synth scope. Do not reuse the fixed sample count as a canvas size. Size, scale and permissions belong to each surface.

### Contracts to implement

- `graphics.createSurface` returns a scoped object. Operations on the object create or select layers, change pixels, export an image and release storage.
- `brush.program(name).param(...).footprint(...).pixel(...).build()` captures a numerical function. Validate its finite parameters, read extent, output color, operation count and affected area before applying it.
- `frame.program(name).input(...).limits(...).draw(...).build()` consumes data. Cap iterations and resulting commands independently. One input element may emit multiple primitives.
- `hypertext.open({location,root,base})` returns a title, resolved location and safe content. Resolve every component against the supplied authority. The scheme in a string does not grant access to a workspace.

## From a pointer to reversible pixels

The pointer arrives in CSS coordinates. Compute the position from the bounding rectangle and scale it by the backing width and height. Capture the pointer at the start so moving off the canvas can still complete the gesture. Preserve pressure when the device supplies it. Interpolate successive positions to avoid gaps in fast strokes. Capture the chosen brush and layer at the start. A toolbar change should affect the next stroke.

```text
on begin:
    allocate a journal for this gesture
for each segment:
    clip the brush footprint to the layer
    save each touched tile before its first write
    evaluate brush against permitted source samples
    commit the new pixels to the working layer
on end:
    record the journal once and invalidate redo
on cancel:
    restore saved pixels and discard the journal
```

Full-image history is a useful tiny fixture. It consumes width times height times four bytes per snapshot, regardless of the area changed. Touched tiles keep history proportional to edited area. Bound cumulative bytes as well as brush work. A cancel is particularly informative because it exercises the difference between pixels presented during an interaction and a committed undo entry.

Implement the reference arithmetic first in `workstation/graphics.ts`. Follow the numerical lowering in `workbench/pulse/src/ctk.mjs` when producing a tile kernel. Use the toolkit's checked numeric instructions. Derive addresses from the verified footprint. Pulse's audio region conventions are inappropriate for arbitrary image dimensions. Compare both paths on the same known pixels including clipping at an edge.

## Resolving and presenting a document

In `workstation/apps/` use the files and document APIs from milestone two. A relative link such as `../Pictures/curve.png` starts at the containing directory. Permit moving up within the granted root. Reject attempts to escape it. Track resource identity and revision, emit a local object URL for the current Blob and revoke superseded URLs. Keep the existing page visible until navigation succeeds. Back and Forward change an index. A fresh navigation after Back drops the former forward branch. Persist bookmark locations, then recheck authority when restoring them.

Use a closed rich-text vocabulary for both Markdown and Browser. Text, headings, links and image references suffice for the core exercise. A parser library helps with nested syntax but does not decide which resource requests are allowed. Never feed raw HTML or arbitrary authored URLs into privileged UI. The offline CSP provides another restriction.

## Review exercise

Paint with a solid brush and a second computed brush. Cancel mid-gesture, undo, redo, export and reopen. Compare decoded pixels for the opaque fixture rather than compressed PNG bytes, which can differ between encoders. Insert the image in Markdown, navigate to the note, edit the picture and follow the new file revision. Inspect the history and bookmarks after reload. Close the view during repeated frame updates and check that no callback can redraw the disposed resource.

## Build and handoff

Initialize the compiler-toolkit submodule, run `pnpm install --frozen-lockfile` from workbench, then use `pnpm typecheck` and the planned `pnpm workstation` target. Open workstation/dist/patchos.html in Chromium. Keep a small browser exercise under this ticket's scripts directory. Record the observed result, program revision and limitations against GFX-01, GFX-02, WEB-01 in the diary. Refer to PATCHOS-014 for dependencies across the five milestones.
