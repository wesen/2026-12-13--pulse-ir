---
Title: Diary
Ticket: PATCHOS-003
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://workbench/os/check.ts
      Note: Integration and verification
    - Path: repo://workbench/os/kernel.ts
      Note: Implementation
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T13:13:49.203787568-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Kernel and typed IPC

A Play message names a method. It also has a sender, an owner who pays for the work, and a target that may act on the request. A string supplied in a project can describe only the first of these facts. Trusted installation must establish the others.

### Prompt Context

**User prompt** See PATCHOS-001 diary, Step 2, for the verbatim series request.

**Assistant interpretation** Exercise a fake service, rejected grants, cancellation and bounded request chains.

**Inferred user intent** How does a service know which program is speaking and what that program may do?

**Starting revision** `eee6584`. This entry and the implementation share the milestone commit.

### What I did

- `workbench/os/kernel.ts`
- `workbench/os/check.ts`

Consider a client granted Ping on a test endpoint. Provisioning creates an object in the kernel table. Deriving a second grant checks the owner, destination and method subset. Even a field-for-field copy of the original fails the identity check. This matters because serialized project contents can reproduce numbers and names exactly.

### Why

Use registered handler closures, per-owner queues and one broker-owned trace. Recheck rights at dispatch, correlate replies, invalidate descendants on revocation and release pending operations on destruction. Direct calls would bypass the check when messages wait in a queue.

### What worked

Ran `pnpm typecheck && pnpm check:os` from workbench. The test made one successful call, tried an object copy and revoked a parent before delivery of another call. It observed one effect, five trace records and zero pending operations. The unknown object never acquired a trace identity. The successful call contributed queue, dispatch and reply. The revoked job contributed queue and denial.

### What didn't work

No failure was observed in the focused probe. The important negative result is that reconstructing the grant from its fields could not invoke the handler.

### What I learned

A program that sends just one message per invocation can cause an unbounded sequence if another service responds with another request. The kernel assigns a common causal root to nested sends. Its remaining count decreases across branches. Depth separately bounds a chain. A token bucket per owner accounts for traffic initiated by distinct roots. A round visits at most one queued job per owner before yielding to another browser task. Two reserved pending positions accommodate Stop and Cancel during ordinary saturation. These are demo policy choices from the handoff. They provide no real-time guarantee.

### What was tricky to build

A grant can change between enqueue and dispatch. Suppose the parent is revoked immediately after the child has queued Ping. Revocation walks pending jobs, checks the complete parent relation and settles the outstanding promise. The dispatch loop checks the grant again before entering a handler. A late completion sees the closed request and cannot deliver a second reply. Cancellation propagates through the signal attached to a caller. Effects already committed to an external resource still need an explicit Stop operation.

### What warrants a second pair of eyes

The kernel trusts endpoint implementations. Each service must associate its own installation with the owner and react to cancellation. The broker cannot undo a side effect already performed by a service. A useful adversarial exercise is to delay a preparation past Stop and check both the resource and pending counts.

### What should be done in the future

Next milestone — Programmable View and Event service.

### Code review instructions

Start with `workbench/os/kernel.ts` near line 107 and follow the sequence below. The full report is in go-go-parc under `Projects/2026/12/12/PROJECT REPORT - PATCHOS-003 Kernel and typed IPC - A Technical Deep Dive.md`.

### Technical details

Caller → scoped endpoint → fair queue → checked delivery → correlated reply
