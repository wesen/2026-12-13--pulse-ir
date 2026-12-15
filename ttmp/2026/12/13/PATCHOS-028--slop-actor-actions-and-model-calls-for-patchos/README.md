# PATCHOS-028 · Slop actor actions and model calls for PatchOS

Expose named Slop actor actions and one-shot model calls through the existing PatchOS grant and request machinery. Preserve offline use and the current static site.

Start with the [implementation guide](design-doc/01-connecting-patchos-programs-to-slop-actors-and-models.md). The [ticket index](index.md) links the other milestones, [tasks](tasks.md) and [investigation diary](log/01-implementation-diary.md).

## Reproduce the design experiment

Use Node 24 from the repository root. This experiment only exercises the local kernel.

```sh
node ttmp/2026/12/13/PATCHOS-028--slop-actor-actions-and-model-calls-for-patchos/scripts/01-deadline.mjs
```
