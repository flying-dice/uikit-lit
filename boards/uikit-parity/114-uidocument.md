---
column: in-progress
labels: [beyond-app]
story: "stories/components/System.stories.ts → DocumentLifecycle"
updatedAt: 2026-11-30T23:46:18.000Z
---
# UIDocument

Base class for managing a document's file reading, saving and conflicts.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T23:46:18.000Z): Built UIDocument (open/save/close/autosave with autosaveDelay, updateChangeCount, documentState incl. closed/normal/savingError/inConflict, contents(forType)/load(fromContents)) saving to a File System Access handle or a download fallback. Unit-tested, including autosave timing and a saving error. Gap: no real conflict detection (markConflict/resolveConflict are manual). Files: src/foundation/print-and-document.ts, test/system.test.ts (in `npm test`), stories/components/System.stories.ts. npm test, typecheck, projects:test and projects:check-css pass. No visual probe or PNG score: this is OS UI / non-visual API, so there is no UIKit snapshot to diff. Worktree: main checkout (uncommitted).
- **claude** (2026-12-01T02:14:06.000Z): Not measurable on UIKit by a probe: UIDocument (file coordination, no visual behaviour); no value is readable through public API in this runtime, so constants in this card remain estimates/documented behaviour (see harness/behaviour-constants-2.json notMeasurable).
