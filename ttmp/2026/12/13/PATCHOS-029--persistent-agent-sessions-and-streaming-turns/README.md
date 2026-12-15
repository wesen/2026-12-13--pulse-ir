# PATCHOS-029 · Persistent agent sessions and streaming turns

Connect a PatchOS owner to a persistent Slop conversation. Stream a recoverable view of the active turn, route page tools and release resources on stop, revocation and closure.

Start with the [implementation guide](design-doc/01-managing-conversations-and-tool-calls-across-the-patchos-broker.md). The [ticket index](index.md) links the other milestones, [tasks](tasks.md) and [investigation diary](log/01-implementation-diary.md).

## Reproduce the design experiment

Use Node 24 from the repository root after installing workbench dependencies. The script builds an in-memory copy of the runtime.

```sh
node ttmp/2026/12/13/PATCHOS-029--persistent-agent-sessions-and-streaming-turns/scripts/01-owner-stream.cjs
```
