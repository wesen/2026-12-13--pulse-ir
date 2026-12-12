---
Title: Programmable Pulse workbench and interactive compiler graphs
Ticket: PULSE-002
Status: complete
Topics:
    - pulse
DocType: index
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:07:11.401810214-05:00
WhatFor: ""
WhenToUse: ""
---

# Programmable Pulse workbench and interactive compiler graphs

Start with the [intern guide](design-doc/01-from-javascript-to-sound-with-interactive-pulse-graphs.md) and open the [clickable compiler trace](design-doc/trace.html) beside it in a browser. Choose an operand to follow its definition, or expand the Pulse control-flow diagram.

The companion uses two measured captures and synthetic wire locations. The [implemented workbench](../../../../../workbench/README.md) captures live compiler data. Open [Pulse on local Slop](http://apps.localhost:18300/pulse) for the coding agent. The [diary](reference/01-diary.md) records the probes and limitations. See [tasks](tasks.md), [history](changelog.md) and [reproduction scripts](scripts/).

## Implementation and publication

Read the [project report](design-doc/02-compiling-pulse-audio-programs-in-the-browser.md) for the implemented system, captured impulse response, JavaScript eval API and browser deployment. The [Slop deployment reference](reference/02-deploying-pulse-on-slop-and-improving-the-developer-experience.md) includes reproduction steps and proposed CLI improvements. Try [the public cloud mount](https://apps.slop.yolo.scapegoat.dev/pulse) as a guest.
