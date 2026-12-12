---
Title: Build service programs and edit individual notes
Ticket: PATCHOS-013
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:41:11.273488766-05:00
WhatFor: ""
WhenToUse: ""
---

# Build service programs and edit individual notes
## Supported input

Author trusted JS function bodies that return one program for the selected dialect. Existing verified JSON remains the installation and export format. A project file never causes JavaScript evaluation. Support note overrides for steps in the score, using the existing MIDI range 24 through 96. A null override means rest. Without an override the score expressions determine pitch and hits. Muting remains independent. Notes override the final pitch after transposition.

## Design

Reuse pulse/programs.mjs for Pulse constructors. Build the other four trees with fluent setters and expression constructors. Convert installed trees to readable function bodies, leaving unknown Pulse nodes as literal data. A JSON literal inside a JS editor alone would make nested calculations unnecessarily hard to read. Keep the builder worker short lived and use host.call for timeout and tear down. A JS function can run arbitrary code in that worker. Execute only on a deliberate build. Editing and browsing have no effects.

    JS draft → worker → JSON draft → Verify → Apply
    step editor → sparse overrides → Rack.apply → Synth → voice replacement

Materializing the entire phrase as a flat sequence would discard the original arithmetic. Store only edited steps so clearing an override can restore an individual computed note. Show the resulting pitch in each cell. Use the ordinary installer so tempo, tone and score edits follow the same revision rules.

## Review

Build all examples back to equivalent programs, edit a rest and a sounding pitch while playing, and check the draft against the installed result. A JS draft belongs to the editor. Export contains the executable trees only.

## Later

- Preserve author comments in an explicit source file if project sharing needs author text.
