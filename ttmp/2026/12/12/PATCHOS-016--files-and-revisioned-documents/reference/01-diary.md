---
Title: Diary
Ticket: PATCHOS-016
Status: active
Topics:
    - pulse
DocType: reference
Intent: long-term
Owners: []
RelatedFiles: []
ExternalSources: []
Summary: ""
LastUpdated: 2026-12-12T15:42:21.878824708-05:00
WhatFor: ""
WhenToUse: ""
---

# Diary

## Step 1. Specify files and revisioned documents

Type a paragraph, rename the file in Files and keep typing. The editor should still be attached to the same document. Now imagine another editor has already saved a different paragraph. Overwriting its content silently loses information. These two cases motivate separate identities for a file, its directory entry, its last committed content and the current editor buffer.

### Prompt Context

**User prompt** See PATCHOS-015 Step 1 for the verbatim request.

**Assistant interpretation** Persist bytes and enforce directory rights.

**Inferred user intent** Edit, preview, recover and transform documents.

**Commit (code)** 5181e4f is the starting design revision.

### What I did

Read handbook §§7–8, 12.2–3 and compared Editor.tsx os/project.ts os/host.ts under workbench with the requested behavior. Wrote the intern guide and staged the exit criteria.

### Why

The supported domain is the workspace tree in §§7–8, bounded binary files, UTF-8 text, selected user imports and the Query and Text dialects. The existing `workbench/os/project.ts` serializes five programs for download. It gives us a browser gesture and Blob example but no durable objects, concurrent editing or file permissions. Use IndexedDB for metadata and bytes together. A separate browser filesystem for blobs would require crash recovery across two independent commit mechanisms.

### What worked

Confirmed the handbook import and ticket links. Reviewed Form Skate app/skate.css and workbench/document.mjs.

### What didn't work

No design command failed. The API examples are targets for implementation.

### What I learned

The earlier storage probe in PATCHOS-014 recovered protocol-specific Blobs after a Chrome 138 restart on both file and loopback origins. That establishes feasibility for one profile. It does not prove eviction resistance. Display the actual storage mode and keep archive export available.

### What was tricky to build

Separating the host and package responsibility is central to Files and revisioned documents.

### What warrants a second pair of eyes

Create a note containing an emoji, paste a second line, undo, redo and save. Reload, compare bytes, rename and move it, then trash and restore it. Reproduce the two-window conflict with B's draft visible. Attempt an out-of-scope traversal and an invalid parent cycle. Simulate an aborted write and verify that a new reader still sees the original bytes. Have the inventory app save and reload JSON through the same contract. These checks exercise the data path more directly than testing toolbar labels.

### What should be done in the future

Persist bytes and enforce directory rights. Then edit, preview, recover and transform documents.

### Code review instructions

Read design-doc and start with workbench/Editor.tsx.

### Technical details

FS-01, FS-02, DOC-01 are the primary gates.
