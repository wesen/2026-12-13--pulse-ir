---
Title: Intern guide to files and revisioned documents
Ticket: PATCHOS-016
Status: active
Topics:
    - pulse
DocType: design-doc
Intent: long-term
Owners: []
RelatedFiles:
    - Path: repo://ttmp/2026/12/12/PATCHOS-014--patchos-workstation-v3/sources/patchos-workstation.md
      Note: Normative handbook
    - Path: repo://workbench/Editor.tsx
      Note: Current implementation reference
    - Path: repo://workbench/os/host.ts
      Note: Current implementation reference
    - Path: repo://workbench/os/project.ts
      Note: Current implementation reference
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T15:42:21.286776479-05:00
WhatFor: ""
WhenToUse: ""
---

# Intern guide to files and revisioned documents

This is the implementation guide for milestone 2 of PatchOS Workstation. The design baseline is commit 5181e4f. New paths below are proposed under workbench/workstation. Existing paths are relative to workbench unless otherwise indicated. For the complete schemas consult the imported patchos-workstation.md in PATCHOS-014, sections 7–8, 12.2–3. The walkthroughs describe acceptance targets. Measured outcomes belong in the implementation diary.

## A save is a revision change

Type a paragraph, rename the file in Files and keep typing. The editor should still be attached to the same document. Now imagine another editor has already saved a different paragraph. Overwriting its content silently loses information. These two cases motivate separate identities for a file, its directory entry, its last committed content and the current editor buffer.

The supported domain is the workspace tree in §§7–8, bounded binary files, UTF-8 text, selected user imports and the Query and Text dialects. The existing `workbench/os/project.ts` serializes five programs for download. It gives us a browser gesture and Blob example but no durable objects, concurrent editing or file permissions. Use IndexedDB for metadata and bytes together. A separate browser filesystem for blobs would require crash recovery across two independent commit mechanisms.

## What lives where

```text
Files -> directory grant -> node ID -> immutable bytes
                                  |         ^
                                  |         | save at revision r
Markdown -> document -> CodeMirror changes -+
              |
              +-> preview -> scoped relative resources
```

A directory grant authorizes operations in a subtree. A node identity stays stable across movement. A content revision names the bytes used as the basis for editing. A document also has a changing local revision and a dirty flag. Displaying a saved indication requires a match between the completion receipt and the buffer you are showing.

- `directory.list`, `directory.watch` and the Query builder operate on metadata. A cursor belongs to the caller. Return pages and release cursors when their view closes.
- `file.read` and revision-checked writes operate on bytes. Check ancestry and requested rights at use time. A cached path or display string never confers access.
- `documents.open` binds a document to a file. A document handle supports edit, snapshot, selection, change subscriptions, save and close. Use stable model IDs for multiple windows.
- `text.program(name)` describes bounded edits or decorations relative to a snapshot. Compile the plan against a document revision. Check ranges and competing edits before publishing the result.

## Follow one transaction

Suppose the committed revision is seven. Windows A and B both read it. A writes first. B still needs its unsaved text even when the stored revision advances to eight. Compare inside the same transaction that publishes the new data. Checking only in the React component leaves a gap in which another writer can commit.

```text
prepare bytes and content hash outside the transaction
begin readwrite transaction for files and operation records
    resolve current node and check caller scope
    return prior receipt for an already committed operation
    compare expected revision with current content revision
    publish bytes, increment revision, record receipt
on transaction complete:
    announce change and return the new revision
on conflict:
    retain B's local buffer and offer a separate copy
```

A successful put request precedes transaction completion. A later request can still abort the transaction. Keep all database work within IndexedDB request callbacks or a tested transaction wrapper. Hashing bytes over an unrelated asynchronous API belongs before the transaction. When changing parent directories, verify both authorities, reject descendant cycles and preserve content identity. Trash and restore retain the original placement where possible.

## Building the applications

Start in `workstation/files.ts` with the storage connection, scoped object methods and change notifications. Add the Files UI in `workstation/apps/`. Use a single path resolver for file operations and the next milestone's local browser. Normalize components once. Resolve relative to the granted directory, enforce ancestry, and avoid interpreting untrusted path fragments as URLs. Keep file picker and download in the trusted host.

The general editor is a CodeMirror adapter. Study `workbench/Editor.tsx` for mounting, syntax extensions and view disposal. An external snapshot update must not echo back as a fresh user change. CodeMirror positions count UTF-16 code units. A UTF-8 encoded file length is not a valid editor offset. Preserve the selection on unrelated status updates. A debounce can group typing into a save, but closing the window still needs a flush or explicit recovery choice.

The Markdown app and Code Editor share the document service. Preview should parse Markdown into safe elements and resolve images under the document's authorized base. Avoid injecting authored HTML. Use a parser bundled with the desktop so offline preview cannot fetch dependencies. Implement file associations through the registry. This same open operation should work for a double click in Files and a later Terminal command.

A Query filter such as “Markdown files larger than the supplied size” is a metadata computation. Let the filesystem apply the predicate before returning pages. A Text operation such as prefixing selected lines consumes a text snapshot. It produces edits, not file authority. Keep the cost of scanning data separate from the size of the displayed page.

## Evidence to collect

The earlier storage probe in PATCHOS-014 recovered protocol-specific Blobs after a Chrome 138 restart on both file and loopback origins. That establishes feasibility for one profile. It does not prove eviction resistance. Display the actual storage mode and keep archive export available.

Create a note containing an emoji, paste a second line, undo, redo and save. Reload, compare bytes, rename and move it, then trash and restore it. Reproduce the two-window conflict with B's draft visible. Attempt an out-of-scope traversal and an invalid parent cycle. Simulate an aborted write and verify that a new reader still sees the original bytes. Have the inventory app save and reload JSON through the same contract. These checks exercise the data path more directly than testing toolbar labels.

## Build and handoff

Initialize the compiler-toolkit submodule, run `pnpm install --frozen-lockfile` from workbench, then use `pnpm typecheck` and the planned `pnpm workstation` target. Open workstation/dist/patchos.html in Chromium. Keep a small browser exercise under this ticket's scripts directory. Record the observed result, program revision and limitations against FS-01, FS-02, DOC-01 in the diary. Refer to PATCHOS-014 for dependencies across the five milestones.
