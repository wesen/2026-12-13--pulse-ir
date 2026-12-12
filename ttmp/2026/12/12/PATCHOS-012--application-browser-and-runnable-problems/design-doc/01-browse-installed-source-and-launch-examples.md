---
Title: Browse installed source and launch examples
Ticket: PATCHOS-012
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:37:12.649300859-05:00
WhatFor: ""
WhenToUse: ""
---

# Browse installed source and launch examples
## What an application contains

An installation is a patchos/1 project with five program strings, a Tone value and fixed connections. Support built-in projects and the installed copy, including an imported project. Display the actual installed JSON even when the working draft has changed. An example is a complete project plus a problem and starting dialect. The existing Examples dropdown only replaces a single draft and cannot express a coordinated change across services.

## Interaction and ownership

Use a modal Applications browser in main.tsx with a list, a problem description, a read-only instance of Editor.tsx and one selector per program. A source preview does not need an owner or workers. Editing the current project opens the selected dialect and retains its drafts. Starting a built-in project explicitly replaces the active installation and drafts, using the same Rack constructor and teardown as Open project. Explain that consequence beside the action. Play remains a separate gesture so a reader can inspect a new example silently.

    select example → preview source → start → new Rack → IR Studio
    select installed → preview source → edit → existing IR Studio

Exercise a rhythm, a harmonic pattern, visual amplitude, a counter event and denied requests. Check that every fixture passes the existing service verifiers. Compare browsing while playing to starting another example and verify that the latter closes the old workers. Use a single list because these examples fit without search.

## Later

- Persist named user projects if file export becomes insufficient.
- Add independent concurrent applications when the desktop supports multiple owners in its UI.
