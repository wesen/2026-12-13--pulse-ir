# PATCHOS-030 · A coding agent with one eval tool for PatchOS

Build an editable CTK-JS Coding Agent application with a single eval tool, project-scoped JavaScript, inspectable proposals and explicit desktop review.

Start with the [implementation guide](design-doc/01-building-the-coding-agent-and-a-reviewable-javascript-workbench-api.md). The [ticket index](index.md) links the other milestones, [tasks](tasks.md) and [investigation diary](log/01-implementation-diary.md).

## Reproduce the design experiment

Run `pnpm workstation` from `workbench` to create the HTML first. Run the experiment from the repository root with Chrome installed. Replace the last argument with the path to a local Playwright module.

```sh
node ttmp/2026/12/13/PATCHOS-030--a-coding-agent-with-one-eval-tool-for-patchos/scripts/01-isolated-worker.cjs /absolute/path/to/playwright
```
