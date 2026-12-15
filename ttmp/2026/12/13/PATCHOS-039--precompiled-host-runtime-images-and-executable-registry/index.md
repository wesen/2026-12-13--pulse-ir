---
Title: Precompiled host runtime images and executable registry
Ticket: PATCHOS-039
Status: complete
Topics:
    - patchos
    - pulse
DocType: index
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: Build a shareable description of host operations alongside Wasm, then mount checked applications by content key. Measure repeat and cold launch on the same five applications.
LastUpdated: 2026-12-14T00:06:46.349990887-05:00
WhatFor: ""
WhenToUse: ""
---

# Precompiled host runtime images and executable registry

Build a shareable description of host operations alongside Wasm, then mount checked applications by content key. Measure repeat and cold launch on the same five applications.

- [Analysis and implementation guide](./design-doc/01-launching-patchos-applications-from-shared-runtime-images-and-registry-references.md)
- [Implementation diary](./reference/01-implementation-diary.md)
- [Task list](./tasks.md) and [changelog](./changelog.md)
- [Reproduction scripts](./scripts/) and [evidence](./sources/)

The PDF was uploaded to `/ai/2026/12/13/PATCHOS-039` on reMarkable.

## Delivered results

Chrome 138.0.7204.168, local file URL, median milliseconds across five rotations. Each application went first once. The measure starts at the launch click or confirmation and stops when the application's first recognizable DOM element appears. These are separate runs on a shared machine. Variance between the two unmodified baselines is visible in the raw data.

| Application | Repeat on main pin | Repeat with images | Repeat with both | Fresh embedded before → after | Installed miss before → after | Stored before → after |
|---|---:|---:|---:|---:|---:|---:|
| Counter | 9.1 | 2.3 | 1.6 | 29.0 → 5.6 | 233.6 → 107.7 | 17.0 → 8.6 |
| Files | 76.0 | 7.1 | 3.6 | 104.1 → 17.8 | 807.6 → 303.0 | 130.0 → 18.4 |
| Coding Agent | 308.4 | 20.6 | 6.5 | 488.1 → 62.5 | 2429.8 → 874.4 | 531.7 → 50.3 |
| System Inspector | 553.2 | 101.1 | 75.8 | 657.8 → 133.4 | 2504.1 → 1129.9 | 729.6 → 184.7 |
| Service Lab | 175.6 | 12.7 | 2.9 | 228.7 → 34.4 | 1237.2 → 538.8 | 261.5 → 29.4 |

The distribution grew by 171,051 bytes, about 4.8%. Warm launches reuse browser code and static descriptors. An installed cache miss still requires one compiler worker. The second step reduced repeat launch latency for every measured app. It did not consistently help compilation misses. Coding Agent's miss median rose from 854.1 ms with images alone to 874.4 ms with both changes. These small runs do not isolate the reason. They measure launch, not steady-state JS execution or network download.

| Version | Revision | Raw observations |
|---|---|---|
| Original | `96bd2db` | [before.json](./sources/before.json) |
| CTK main through #119 | `43d6415` | [rebased.json](./sources/rebased.json) |
| Host images | `fb2487b` | [images.json](./sources/images.json) |
| Released registry and Inspector | `8fd91d1` | [after.json](./sources/after.json) |

### Reproduce the run

From the matching checkout, use the same pinned submodule. The [CTK branch bundle](./sources/ctk-host.bundle) contains commit `127d515` relative to upstream `4fa6c85`. Step 2 of the diary includes the fetch command. Use the scripts in the final ticket directory to compare earlier worktrees without overwriting recorded results.

```sh
cd workbench
pnpm typecheck
pnpm check:workstation
pnpm workstation
node ../ttmp/2026/12/13/PATCHOS-039--precompiled-host-runtime-images-and-executable-registry/scripts/01-launch.cjs /path/to/playwright repeat
node ../ttmp/2026/12/13/PATCHOS-039--precompiled-host-runtime-images-and-executable-registry/scripts/03-mount.cjs /path/to/playwright local
```

### Release verification

Both remote trees matched the release SHA-256 digests. See [the file manifest](./sources/releases.json). The live variant enables the existing actor and same-origin requests. The static build retains the standalone connection policy.

| URL | Snapshot | Captured request | Bytecode after close |
|---|---:|---|---|
| [Slop f](https://apps.slop.f.scapegoat.dev/patchos) | 7 | [Input](./sources/f-mount.png) | [Updater](./sources/f-resolved.png) |
| [Slop yolo](https://site.slop.yolo.scapegoat.dev/patchos) | 5 | [Input](./sources/yolo-mount.png) | [Updater](./sources/yolo-resolved.png) |

To reproduce the inspection, open System Inspector → Requests → Capture bodies. Open Counter twice, increment one, close both, and filter for `ui.mount`. Input contains the numeric ID, program name and key. Choose View IR and open `@main/react / f0` to see the captured increment. Clear bodies when done.
