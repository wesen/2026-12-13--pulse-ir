---
Title: Diary
Ticket: PATCHOS-017
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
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
