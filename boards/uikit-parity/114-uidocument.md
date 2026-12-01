---
column: behaviour-review
labels: [beyond-app]
story: "stories/components/System.stories.ts → DocumentLifecycle"
updatedAt: 2026-11-30T23:46:18.000Z
behaviour-checks: pass
kit: "src/foundation/print-and-document.ts"
agent-review: pass
kind: behaviour
---
# UIDocument

Base class for managing a document's file reading, saving and conflicts.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)
- [x] Provenance: autosave delay 1000 ms: estimate (UIDocument has no public autosave delay property; not probed)
- [x] Provenance: documentState values and open/save/close lifecycle follow the documented API (documented value); no file-coordination behaviour measurable on UIKit (harness/behaviour-constants-2.json notMeasurable)
- [x] Tests: test/system.test.ts (open, change count, autosave delay and cancel (documented), saving error and retry, conflict detection, resolveConflict keepMine / useDisk / clear)
- [x] Conflict detection: save compares the File System Access handle's lastModified with the date last read or written; a newer file sets inConflict, calls onConflict and handleError(UIDocumentConflictError), refuses the save and holds autosave. resolveConflict('keepMine' | 'useDisk') settles it. Documented behaviour (UIKit: NSFileVersion unresolved conflict versions); the check and the resolution policy are the web stand-in, not measured
- [ ] Gap: conflicts are only detectable with a File System Access handle (the download fallback cannot see other writers); no iCloud NSFileVersion list of competing versions

## Comments

- **claude** (2026-11-30T23:46:18.000Z): Built UIDocument (open/save/close/autosave with autosaveDelay, updateChangeCount, documentState incl. closed/normal/savingError/inConflict, contents(forType)/load(fromContents)) saving to a File System Access handle or a download fallback. Unit-tested, including autosave timing and a saving error. Gap: no real conflict detection (markConflict/resolveConflict are manual). Files: src/foundation/print-and-document.ts, test/system.test.ts (in `npm test`), stories/components/System.stories.ts. npm test, typecheck, projects:test and projects:check-css pass. No visual probe or PNG score: this is OS UI / non-visual API, so there is no UIKit snapshot to diff. Worktree: main checkout (uncommitted).
- **claude** (2026-12-01T02:14:06.000Z): Not measurable on UIKit by a probe: UIDocument (file coordination, no visual behaviour); no value is readable through public API in this runtime, so constants in this card remain estimates/documented behaviour (see harness/behaviour-constants-2.json notMeasurable).
- **claude** (2026-12-01T09:14:00.000Z): Gate fix and agent review: kit set to src/foundation/print-and-document.ts. Read it and the UIDocument test: open/change/autosave/close and a saving error are covered. FAIL: the card is "reading, saving and conflicts"; conflict detection (inConflict from a competing version, NSFileVersion resolution) is not implemented, only manual markConflict/resolveConflict, and there is no test of the conflict path. Missing: automatic conflict detection (or narrowing the card) plus a test.
- **claude** (2026-12-01T09:30:03.000Z): Conflict detection added (src/foundation/print-and-document.ts): detectConflict() reads fileHandle.getFile().lastModified and compares it with fileModificationDate (set on open, and after each save from the file's own date, not the clock). save() refuses on a newer file: documentState gains inConflict, onConflict and handleError(UIDocumentConflictError) fire, hasUnsavedChanges stays, autosave holds off. resolveConflict('keepMine') overwrites (forced save), ('useDisk') reloads and clears changes, no argument only clears (earlier behaviour). Tests (test/system.test.ts, in npm test, injected handle fake with a stable, advancing mtime): conflict detected and reported, both resolutions and the bare clear, savingError set on a failed write and cleared by a retry, autosave timer (one per burst, honours autosaveDelay, 'done' cancels, closed document schedules nothing). The existing open/autosave test's fake handle now has a stable mtime (a fake whose mtime changed on every read would look like a conflict). Remaining gap: only a File System Access handle can reveal other writers; the download fallback cannot. Behaviour only, no PNG score.
- **claude** (2026-12-01T09:40:45.000Z): To Behaviour Review: behaviour-gate.mjs pass, agent review pass after real work (see the entries above), typecheck, npm test, projects:test, check-css green. No UIKit image applies. Thresholds are labelled measured / documented / estimate on the checklist.
