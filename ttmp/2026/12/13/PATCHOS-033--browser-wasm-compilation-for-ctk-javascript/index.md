---
Title: Browser Wasm compilation for CTK JavaScript
Ticket: PATCHOS-033
Status: complete
Topics:
    - patchos
    - pulse
DocType: index
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: Compile CTK JavaScript functions to persistent host-linked WebAssembly for PatchOS.
LastUpdated: 2026-12-13T20:50:22.055359438-05:00
WhatFor: ""
WhenToUse: ""
---

# Browser Wasm compilation for CTK JavaScript

The first Wasm milestone turns CTK JavaScript into executable browser modules. Counter is the first end-to-end example. A census of every bundled application measures coverage. Follow-on tickets will connect the compiler to the desktop and show the generated code in Compiler Explorer.

- [Analysis and implementation guide](design-doc/01-compiling-interactive-ctk-javascript-to-browser-webassembly.md)
- [Investigation diary](reference/01-implementation-diary.md)
- [Tasks](tasks.md) and [changes](changelog.md)
- [Reproduction instructions](scripts/README.md) and [recorded observations](sources/)
