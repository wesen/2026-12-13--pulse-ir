---
Title: Reducing host calls in compiled PatchOS programs
Ticket: PATCHOS-037
Status: active
Topics:
    - patchos
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/ctk-js-wasm/abi.ts
      Note: Image and site layout
    - Path: repo://workbench/ctk-js-wasm/compile.ts
      Note: General and checked lowering
    - Path: repo://workbench/ctk-js-wasm/inspect.ts
      Note: Emitter lineage
    - Path: repo://workbench/ctk-js-wasm/session.ts
      Note: Host imports and operation budget
    - Path: repo://workbench/workstation/profiling.ts
      Note: Recorder and entry counts
ExternalSources: []
Summary: Reduce Wasm host crossings while preserving CTK semantics, budgets, trace origins and measured behavior.
LastUpdated: 2026-12-13T21:40:31.86053952-05:00
WhatFor: ""
WhenToUse: ""
---

# Reducing host calls in compiled PatchOS programs

## 1. What can be improved after compilation?

Open Counter and click Increment. The anonymous updater can take an integer argument and return an integer. It often runs entirely inside a small checked Wasm body. The surrounding event handler, however, reads an outer lexical binding and calls a React setter. It still needs the JavaScript runtime. A page full of buttons, service calls and object accesses spends much of its execution in functions like that handler.

PATCHOS-037 targets the boundary between generated WebAssembly and its JavaScript imports. Keep the same language and the same observable application behavior. Use execution profiles to decide where to spend effort, specialize a common condition with a known type and avoid redundant crossings during lowering. The first milestone should let the user compare the same program before and after the change, see the exact imports that disappeared and still trace a click to its original source.

The design starts at PatchOS `178cff0` with compiler-toolkit `1a6f87b`. It builds on the artifact identity in PATCHOS-036. It supplies counters to PATCHOS-038. The two experiments in this ticket are fixtures. They do not install a new runtime.

### Input domain

The backend continues to accept the complete set of translated CTK programs supported by the existing desktop, including JSX components, linked modules, closures, async and generator resumptions, and scheduler selectors. The proposed condition optimization applies inside general reference-valued bodies. It covers ordinary ign `br` terminators and, when proven eligible, an adjacent `to_boolean` producer used exclusively by that terminator. Other control flow and other functions keep their current lowering.

The existing checked integer route still applies to CTK-approved effect-free acyclic leaves. Browser-provided React, object identity, dynamic properties and promises remain host responsibilities. An optimization may change representation inside the module. It cannot assume the behavior of a getter, proxy, callback or application-supplied object from a past observation.

## 2. Read a general function as a sequence of operations

Use the following small selector to follow the program at each level. Unlike a pure numerical add, it depends on an object supplied by the caller.

```js
function choose(x) {
  if (x.ok) return x.yes
  return x.no
}
publish(choose)
```

CTK translates bytecode into ign, an intermediate representation with named operations, control-flow blocks and explicit edges. A block ends in a terminator. For this example its condition determines which successor receives control. The result of a property read is arbitrary JavaScript data. A truth test converts it to a Boolean. In Mid, CTK's lower-level representation, the Wasm branch ultimately needs an integer condition.

```text
JavaScript        if (x.ok) return x.yes

ign               value = get_named x, "ok"
                  flag  = to_boolean value
                  br flag -> yes, no

general Mid       call ign.get_named.1(siteA, x)   -> externref
                  call ign.to_boolean.1(siteB, v)  -> externref
                  call host.step(siteC)
                  call host.truth(flag)             -> i32
                  br condition -> yes, no

selected edge     execute only the chosen successor
```

This is semantic pseudocode. Actual value numbers, site constants and block names come from the compiled module. `externref` carries a JavaScript reference through Wasm. CTK's general operations operate on those references. `i32` is the machine type required for an ordinary Wasm condition. A Boolean that exists solely to drive this branch need not cross the boundary as a reference and then immediately return as an integer.

Read `workbench/ctk-js-wasm/compile.ts`. `lowerBody` creates Mid blocks, maps incoming values and emits one import for each ordinary ign operation. It emits a separate `host.step` for terminators, followed by a host helper where necessary. `lowerHosted` declares imports and general functions, then constructs the checked functions. `emitHosted` optimizes Mid and invokes the emitter. `inspectHosted` in `inspect.ts` runs this same path with CTK tracing.

The linker in `session.ts` builds `host` and `ign` import objects. The named ign import accepts a module-wide site number followed by its arguments. `layout` in `abi.ts` maps that site to the original operation, attributes and function-local counter number. `step` decrements the execution budget, counts work and notifies the observer if enabled. A budget violation occurs before evaluating the over-budget operation. The linker saves and restores the caller's active counters and fuel across nested closure calls.

### Three different counts

| Quantity | Unit | Example |
|---|---|---|
| Wasm body length | Encoded instructions in the selected listing, excluding its implicit end | Includes constants, local access and calls |
| Dynamic host crossings | Calls from Wasm into imported JavaScript functions | One `step` and one `truth` for today's general branch |
| Metered work | Original ign sites charged during execution | One branch site regardless of how many imports implement it |

Combining two imports can reduce crossing count without reducing the number of operations that the application performed. Preserving site charges is a design requirement. Otherwise the optimizer would inadvertently increase the permitted amount of work or change a user's profile.

## 3. What the probes establish

### One dynamic comparison

From `workbench`, run `node ../ttmp/2026/12/13/PATCHOS-037--optimize-the-hosted-ctk-javascript-runtime/scripts/01-probe.cjs`. The fixture builds two variants entirely in memory through esbuild's browser configuration. It wraps Wasm instance imports to count actual calls and uses the existing observer to record the local site sequence. One variant is the current compiler. The other removes only the separate step call on `br` and moves that charge into the truth import. It changes the signature accordingly.

The input invokes both arms, first with `ok: true` and then with `ok: false`, returning seven and three. The import totals include module initialization. The operation and visit counts below cover the selector calls after registration.

| Measurement | Current | Trial |
|---|---:|---:|
| Encoded bytes | 665 | 654 |
| All host crossings | 24 | 22 |
| `host.step` crossings | 8 | 6 |
| `host.truth` crossings | 2 | 2 |
| Metered selector operations | 14 | 14 |
| Returned values | 7, 3 | 7, 3 |

The first path visited sites 0 through 6. The second visited 0 through 4 and then 7 and 8. The sequences matched across variants. The experiment avoided one crossing per executed ordinary branch. It did not measure speed. Wrapper functions and a detailed observer alter timing. The temporary source transformation is a reproducibility aid tied to this checkout. Never ship string replacement as a compiler pass. Rerun it against the recorded revision if the production source moves.

### How common is the next opportunity?

`scripts/02-census.cjs` invokes the shipped builders, compiles their actual named sources with their debug settings, translates each program and examines the block terminators. The baseline includes 690 functions across 20 JavaScript programs. It contains 3,089 `br` sites. In 1,446 cases an immediately preceding `to_boolean` has one use, is the branch condition and appears once among the branch operands. That is about 46.8 percent of the static branches. System Inspector accounts for 252 of 629, Coding Agent for 275 of 522 and Service Lab for 124 of 272.

These are opportunities in compiled text. A branch in a rarely opened dialog can contribute to the static count while adding no runtime cost to ordinary interactions. Rich traces should combine this census with execution frequencies. The proposed more aggressive handling of the adjacent pair has not yet been measured.

### What the previous benchmark means

PATCHOS-035's `sources/02-compare.json` reports about 4.55 microseconds per Counter updater call under the original interpreter, 1.01 in the general export and 0.77 with checked dispatch. Those are closure timings on the recorded Chrome machine. They motivate retaining the checked path. They do not predict a benefit for a branch-heavy component. In particular, the updater is a poor primary benchmark for this ticket because its checked execution already avoids these imports.

## 4. Proposed lowering and runtime contract

Start with the measured change. Make charging and evaluating an ordinary branch one import. Retain the existing `step` helper for `jump`, `ret` and other terminators unless separately justified. A raw conditional with an arbitrary reference still needs the host's JavaScript truth semantics.

```ts
// Proposed host operation for a general branch
function branch(site: number, value: unknown): number {
  step(site)
  return Number(!!value)
}
```

The Mid declaration is `host.branch(i32, externref) -> i32`. The compiler emits a single call with the site constant and condition. It uses that result directly in `b.br`. Each edge carries exactly the values that it did before. Remove the old truth import when all general branches use the new signature. Do not add an import compatibility shim. Rebuild the release images and change the artifact ABI revision.

This is preferable to deleting `step` because the charge and observer notification are logically required. An alternative is to meter blocks in advance. That would change the budget seen by an effectful operation before a throw or a suspension. Per-site metering preserves the established semantics without a new recovery mechanism.

### Specialize the Boolean consumer

The second transformation uses type information already available at a local producer. The result of CTK's `to_boolean` is a Boolean. If its only consumer is the following branch, a specialized import can deliver the required integer directly. This is a representation choice proven by the operation. No profile prediction about the type of `x.ok` is necessary.

```text
eligible(test, branch)
    branch.kind equals br
    test.kind equals to_boolean
    test directly precedes branch in the same block
    test is branch.own[0]
    test has exactly one use
    test appears once in all branch arguments including edge arguments

lower pair
    value = already lowered input of test
    emit origin information for test and branch
    flag = host.testBranch(testSite, branchSite, value)
    emit Mid branch with flag and original edges
```

Use the existing block walk. Examine the last two operations once per block. When the pair qualifies, leave the producer unemitted until its consumer. Establish eligibility before omitting any operation. For all other producers use existing lowering. Moving the test across an unrelated call or using a reference-valued result elsewhere would be unsound. Changing ign itself would also disrupt the site's identity, the recorder and bytecode correspondence. Keep this optimization in the host-specific lowering layer.

```text
testBranch(testSite, branchSite, value)
    step(testSite)
    v = original site for testSite
    flag = v.op.spec.eval([value], v.attrs, thisRuntime)
    step(branchSite)
    return Number(flag)
```

The combined import has signature `(i32, i32, externref) -> i32`. Reuse the existing CTK evaluator for the conversion. `compiler-toolkit/apps/js/src/ir.ts` wraps `to_boolean` in its feedback machinery. Replacing the evaluator with a naked truth check would lose those feedback callbacks. The conversion happens once, then the branch is charged. A budget exhausted between these operations must still report the first visit and prevent the second operation from running.

Today the pair can incur three crossings. The first measured change reduces this to two. The specialized pair should require one. An extra site argument can increase code size. The test must measure both the resulting program and its execution before retaining this specialization.

### Preserve traceability

`compile.ts` already assigns origins and locations as the builder visits each ign value. Preserve the producer's origin on its site constant, the branch's origin on its site constant and both contributions on the combined call using CTK's origin support. The probe called `b.origin(test, branch)` from `compiler-toolkit/packages/toolkit/src/builder.ts` and recovered both `to_boolean` and `br` from the emitted contributors. Reset the builder origin to the branch after emitting the call. Leave the final branch associated with its own source. Do not choose an arbitrary source row when contributors disagree.

In `inspect.ts`, reuse `Tracer`, `printFunction` and `identify`. The inspector resolves a unique original identity when possible. If a combined instruction legitimately represents two visits, present both site links in the instruction detail. This belongs in the existing listing record and `workstation/Compiled.tsx`. The current source and value panes should still work for ordinary calls. A separate optimizer visualization would duplicate these panes.

## 5. Profiling and numerical specialization

Use two complementary measurements. In a developer fixture, wrap imports to count the exact distribution by module and name. This answers which calls are common. For elapsed time, remove the wrappers, stop detailed recording and run the compiled application normally. Use the session's existing `stats` for entries, successful integer dispatches, bailouts and metered work. For PATCHOS-038 expose a session total for actual import entries. Increment it at the Wasm-facing boundary only. A combined import that internally calls `step` twice represents one crossing. An ordinary `ign` import that calls `step` internally also represents one.

Avoid recording JavaScript arguments or retaining a closure per sample. For a developer profile use the existing record and stop boundaries. Capture the app, artifact key, function, local site and hit count in the fixture. Join site IDs to their operation names on demand. Compare aggregate host calls per entry with the number of metered operations per entry. Report a missing baseline explicitly when an entry count is zero.

Retain CTK's existing numerical pipeline. `speculate` constructs a checked representation for qualifying functions. `checkElimination` removes checks whose facts establish safety. `defineTjs` produces the typed body. `linkHosted` ensures the inputs are signed integers and excludes negative zero. The checked body can trap on overflow and restart through the ordinary Wasm body only because the current admitted leaves are effect-free. Loops and calls remain on the metered general path. The new branch handling does not broaden replay eligibility.

For further numeric specialization, first rank the reasons returned in `image.refusals` by actual entries. Correlate refusal counts with the time of representative interactions. A frequently called handler rejected because it reads a setter does not become a safe numeric leaf when most arguments are integers. Where CTK's own profile tools are needed, look at `profile-recorder.ts` and `feedback.ts` before adding a local representation. A general dynamic recompilation system is unnecessary to test these two proven shapes.

## 6. API and file map

| Existing surface | Proposed work |
|---|---|
| `workbench/ctk-js-wasm/compile.ts`, `lowerBody` | Match the source shape, emit the correct signature and maintain context and origins |
| `lowerHosted` in the same file | Declare host helpers, retain checked eligibility and Mid verification |
| `workbench/ctk-js-wasm/session.ts`, `linkHosted` | Implement branch helpers in the instance's import object and count crossings |
| `workbench/ctk-js-wasm/abi.ts`, `layout` | Keep operation and site numbering stable, revise the executable ABI in PATCHOS-036 |
| `workbench/ctk-js-wasm/inspect.ts` | Surface contributing operations through the existing trace |
| `workbench/workstation/profiling.ts` | Preserve visit order, nested samples and React recognition |
| `workbench/workstation/wasm.ts` | Ensure traced output and prepared image agree after a compiler change |
| `compiler-toolkit/apps/js/src/translate.ts` and `ir.ts` | Reference for branch construction, conversion and feedback semantics |

The current repository owns this host ABI. CTK supplies the conversion evaluator, typed pipeline, Mid optimizer and emitter. Changing a shared optimizer globally to implement a PatchOS-specific host rule would expose other targets to a policy they do not use.

## 7. Walk through implementation and evaluation

1. **Freeze the baseline.** Read both recorded outputs. Collect dynamic counts for the two-arm selector, a weighted policy simulation and a user interaction in Inventory. Record the exact selected application and operation. The census is useful for choosing where to inspect. The dynamic counts justify the change.
2. **Implement the measured branch import.** Change the declared signature, the call and the linker in one commit. Remove only the old branch-specific standalone charge. Update the ABI revision and rebuild. Run the ordinary application check and inspect the emitted calls for `choose`.
3. **Implement and evaluate the producer-consumer specialization.** First use the exact pair predicate above. Exercise both successors, condition reuse, object getters with observable access counts, thrown reads, nested callbacks and budget exhaustion between the sites. Choose a fuel allowance from the observed prefix ending at the test. Check that lowering skips pairs with an extra edge use.
4. **Measure without tracing.** Reuse the calibration and rotated run order from PATCHOS-035's `scripts/02-compare.cjs`. Compare the same source and inputs in builds of the baseline commit, the single branch change and the combined condition. Record every batch duration, output checksum, import counts from separate observation runs, artifact sizes and compiler preparation costs. Keep the baseline in the ticket, outside the production dispatcher.
5. **Check the desktop.** Verify the compiled selector in Service Lab and the linked source at a condition in Inventory. Confirm a live recording still visits the original operations. Repeat Counter's integer overflow fixture and a suspended service call as controls for the unchanged paths.

Keep a variant only if it preserves all observed semantics and shows a useful measured reduction on the workload it targets. When timing variation is as large as the observed change, describe the result as inconclusive. Retain the simpler branch change if the second specialization has no defensible benefit. Reducing a count in an artificial condition alone is insufficient evidence of a faster desktop.

### Later

- Runtime recompilation from speculative feedback needs a policy for changed assumptions and deoptimization across effects.
- Extending checked arithmetic to loops requires a metering design that keeps the existing work budget meaningful.
- Property access specialization needs identity and invalidation rules for dynamic objects, getters and proxies.
