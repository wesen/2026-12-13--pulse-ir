---
Title: Service SDK examples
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
Summary: "JavaScript examples for eval, CTK applications and service authors."
LastUpdated: 2026-12-13T20:11:38.960455167-05:00
WhatFor: ""
WhenToUse: ""
---

# Service SDK examples

## Discover

```js
return (await os.services.list()).filter(x => x.programs.length)
```

```js
const s = await os.service("scheduler")
return [s.describe(), s.complete("sim"), s.examples()]
```

```js
const p = (await os.service("scheduler")).program("policy")
return [p.languages(), p.signature(), p.imports()]
```

## Compile and inspect

```js
const p = (await os.service("scheduler")).program("policy")
const b = await p.source("order", { by:"cost", direction:"asc" }).compile()
if (!b.ok) return b.diagnostics()
return { build:b.id, dialect:b.ir().dialect, blocks:await b.graph() }
```

```js
const p = (await os.service("scheduler")).program("policy")
const b = await p.source("javascript",
  "function select(queue) { return queue.highestPriority() }"
).compile()
if (!b.ok) return b.diagnostics()
const trace = await b.trace("select")
return trace.steps[0].snap.lines.map(x => x.text)
```

## Compose a documented policy

```js
const weight = draft => draft.param("weight", x => x
  .slider(0, 2, 0.1, 1)
  .doc(({key}) => ({title:"Cost " + key, summary:"Priority penalty per cost unit."})))

const s = await os.service("scheduler")
const b = await s.program("policy").source("javascript", `
function select(queue, p) {
  const rank = job => job.priority - p.weight * job.cost
  return queue.tasks.reduce((a,b) => rank(a) >= rank(b) ? a : b).id
}`).use(weight).doc({title:"Weighted priority"}).compile()
if (!b.ok) return b.diagnostics()

const preview = await b.simulate({
  tasks:[
    {id:"render", priority:8, cost:5},
    {id:"mix", priority:6, cost:1}
  ],
  everyMs:500, params:{weight:1}
})
return preview.plan
```

## Install, inspect and unload

```js
const p = (await os.service("scheduler")).program("policy")
const b = await p.source("javascript",
  "function select(queue) { return queue.tasks[0].id }").compile()
const input = {tasks:[{id:"mix",priority:6,cost:1}], everyMs:500}
const preview = await b.simulate(input)
const active = await preview.review().install()
const profile = await active.profile()
const events = await active.events()
await active.unload()
return { profile, events }
```

```js
const p = (await os.service("synth")).program("score")
const b = await p.source("notes",[48,55,60,63]).compile()
const first = await b.simulate({bpm:120,tone:0.3})
const live = await first.review().install()
const c = await p.source("notes",[60,63,67,70]).compile()
const next = await c.simulate({bpm:100,tone:0.5})
const changed = await live.replace(next)
return changed.profile()
```

```js
const live = await (await os.service("synth")).program("score").active()
if (live) await live.unload()
```

## Build score IR in JavaScript

```js
const score = os.services.score.program("Two notes")
  .doc(x => ({title:x.name}))
  .ticksPerBeat(2)
  .limits({maxTicks:2, maxNotes:2, maxWork:20})
  .generate(b => [60,67].forEach((midi,tick) =>
    b.emitNote({tick,duration:1,midi,wave:"sine",velocity:0.6})))
  .build()
const p = (await os.service("synth")).program("score")
const built = await p.source("score/1", score).compile()
return (await built.simulate({bpm:120,tone:0.2})).plan
```

## Subscribe from an application

```js
const stop = os.watch("scheduler","scheduled",event => {
  setHistory(rows => [...rows, event.task])
})
return () => stop()
```

## Declare service metadata

```js
const documented = m => m.doc(x => ({title:x.name, summary:"Return pending tasks."}))
const spec = os.services.contract("scheduler")
  .doc({title:"Scheduler"})
  .method("tasks", m => m.returns("Task[]").use(documented))
  .event("scheduled", "Dispatch")
  .program("policy", p => p
    .accepts("ctk-js/1")
    .entry("select", ["Queue","Parameters"], "TaskId")
    .imports(["queue.highestPriority"])
    .limits({maxTasks:64})
    .doc(x => ({summary:"Select a task via " + x.entry.name})))
  .build()
return spec
```
