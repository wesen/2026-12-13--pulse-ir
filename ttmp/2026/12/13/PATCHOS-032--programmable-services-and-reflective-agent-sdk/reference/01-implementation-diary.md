---
Title: Implementation diary
Ticket: PATCHOS-032
Status: active
Topics:
    - patchos
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: "Design, release evidence and implementation milestones for PATCHOS-032."
LastUpdated: 2026-12-13T20:11:38.802751062-05:00
WhatFor: ""
WhenToUse: ""
---

# Implementation diary

Paths are relative to the repository root unless stated otherwise. The deployment target is the existing PatchOS application on Slop f.

## Step 1. Establish the boundary and publish Compiler Explorer

The request follows the discussion about letting an agent discover scheduler scripts, audio programs and the languages that compile to them. I separated examples from the explanatory guide so readers can paste the former directly into an eval body. During this step the user also asked “also how can I access the local slop computer app?”, “did you deploy the new workbench apps to slop computer?” and “ok deploy it”.

### Prompt Context

**User prompt (verbatim)**

> The API design principle we've used so far is:
>
> Create a JS API based on a fluent builder pattern around a core grammar of composable components that can be customized with lambdas (that can be run at build time, but also at runtime depending on the component / grammar), with an IR / DAG pattern, or a more direct one (say, mutations) if used for runtime stuff like an agent interacting with the environment. You don't need to build your own parser or interpreter, JS even if not sandboxed is fine. The JS can define parameters (sliders, etc...). Implementation can use proxy objects to return better diagnostics when the API is used improperly. You can use "fragments" to extend individual components methods / attributes.
> Output only examples, from simple to complex, on how to manage this.
>
> Also allow  different objects / constructs to take a doc() method with object doc({}) or doc(x => ...) in order to have dynamic docs, to do rich doc / highlights / autocomplete / etc...
>
> ---
>
> Createa new docmgr ticket and Create  a detailed analysis / design / implementation guide that is for a new intern, explaining all the parts of the system needed to understand what it is, with prose paragraphs and bullet point sand pseudocode and diagrams and api references and file references. It should be very clear and technical. Store in the ticket and the nupload to remarkable.
>
>
> Then, implement, commit at appropriate intervals and keep a detailed diary as you work (using the diary format from the skill)

**Assistant interpretation** Make programmable services discoverable and usable through fluent JavaScript from PatchOS and Coding Agent.

**Inferred user intent** Let an application or an agent discover real compiler routes, preview service programs and inspect their effects under the caller’s authority.

**Commit (code)** Design checkpoint, based on `4034991`.

### What I did

Created PATCHOS-032, inspected service exposure, traced the CTK wire and captured a weighted policy in `scripts/01-policy.mjs`. Wrote the guide and examples. Uploaded the bundle to `/ai/2026/12/13/PATCHOS-032`.

### Why

Two different execution targets are needed to distinguish a frontend language from a service program. Sharing the kernel boundary also keeps every request visible in System Inspector.

### What worked

`remarquee` reported `OK: uploaded PATCHOS-032 Programmable Services.pdf`. Slop f accepted three built files, revision 6, version 3, with an empty broken field. Chrome found setCount in the deployed Counter callback.

### What didn't work

Sandbox DNS returned `lookup slop.f.scapegoat.dev: no such host`. The approved network check succeeded. The first browser probe timed out on the top-level aside. Switching to the embedded frame fixed the check.

### What I learned

Selection returned render and mix from a single wire. The exposed fuel value remained 20,000. It is unsuitable as an instruction measurement here.

### What was tricky to build

App Studio and Coding Agent already have build histories. A program receipt must live independently to preserve the original and staged file comparison.

### What warrants a second pair of eyes

Review the decision to schedule an approved finite permutation instead of running user policy code in a timer callback.

### What should be done in the future

Add service metadata and the common client before touching execution. Recheck the deployed workstation after implementation.

### Code review instructions

Start with `design-doc/01-programming-patchos-services-from-applications-and-agents.md` and run `scripts/01-policy.mjs` from workbench using the documented command.

### Technical details

`slop --server f push workbench/dist/workstation-live --store patchos-live` updated the existing code store. `scripts/00-live.cjs` checks the guest mount with Chrome. No user projects or budget settings changed.
