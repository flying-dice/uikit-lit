---
column: human-review
labels: [beyond-app]
kit: "src/components/organisms/os-sheets.ts (UIDocumentPickerView), src/foundation/system-pickers.ts"
targets: "probe: document-picker (cropped from y 54 pt)"
swift-image: "boards/uikit-parity/evidence/090-uidocumentpickerviewcontroller/swift.png"
web-image: "boards/uikit-parity/evidence/090-uidocumentpickerviewcontroller/web.png"
similarity: 99.92
strict: 0.42
drift: 1.59
similarity-dark: 99.92
strict-dark: 0.4
drift-dark: 2.12
agent-review: pass
story: "stories/components/System.stories.ts → DocumentPicker"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIDocumentPickerViewController

System file browser for picking or exporting documents.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-12-01T04:18:30.000Z): Built the document browser twin: Recents title, Cancel, ellipsis button, 36 pt search field, No Recents empty state (clock.fill disc, title2 bold, subheadline), tab bar (Recents selected in tint, Shared with a person badge composed from folder.fill and person.crop.circle.fill because folder.badge.person.crop is not in the extracted set, Browse). The real file input stays the mechanism: system-pickers.ts presents the sheet first and the Browse tab (the user gesture) opens the chooser; Cancel calls documentPickerWasCancelled; no DOM (tests) opens the chooser directly. Causes: unselected tab colour is #999 light / #828283 dark, not systemGray; the page sheet casts the same green-black shadow over the receded presenter, which darkened the peek strip (208,211,207). Result: light 99.92, dark 99.92 (crop). Kit twin: src/components/organisms/os-sheets.ts (a content element presented in a <ui-sheet> by presentOSSheet), fixture document-picker in harness/fixtures.json (moved from fixtures-os-sheets.json) with its web twin in harness/web/render.ts. Evidence is the probe's whole-screen snapshot cropped from y 54 pt in both images (UIKit snapshots are the existing probe-out ones, not re-run). Fitted by column scans of both PNGs to the pixel (sheet top, separators at 0.333 pt, row heights 44.333, text baselines, colours). No worktree: edits are uncommitted in the main checkout. Story: Components/System > DocumentPicker. Tests: test/system.test.ts unchanged and passing.

- **claude** (2026-11-30T23:46:18.000Z): Built UTType (UniformTypeIdentifiers subset) and UIDocumentPickerViewController (forOpeningContentTypes to the input accept attribute, allowsMultipleSelection, didPick/wasCancelled; export mode downloads each item). Unit-tested. Files: src/foundation/system-pickers.ts, test/system.test.ts (in `npm test`), stories/components/System.stories.ts. npm test, typecheck, projects:test and projects:check-css pass. No visual probe or PNG score: this is OS UI / non-visual API, so there is no UIKit snapshot to diff. Worktree: main checkout (uncommitted).
- **claude** (2026-12-01T02:14:06.000Z): Not measurable on UIKit by a probe: document picker (out-of-process); no value is readable through public API in this runtime, so constants in this card remain estimates/documented behaviour (see harness/behaviour-constants-2.json notMeasurable).

- **claude** (2026-12-01T03:53:07.000Z): Retried with a whole-screen snapshot (probe kind documentPicker, forOpeningContentTypes [.pdf], 3 s wait): the Files browser is captured (Recents title, Cancel, more button, search field, No Recents empty state, Recents/Shared/Browse tab bar). Byte-identical across two runs, light and dark; snapshots in probe-out/phone/snapshots/document-picker-*.png. The kit has no visual twin (input type=file), so no web render and no score.

| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/090-uidocumentpickerviewcontroller/swift.png) | ![Web](evidence/090-uidocumentpickerviewcontroller/web.png) | ![Diff](evidence/090-uidocumentpickerviewcontroller/diff.png) |
| ![UIKit dark](evidence/090-uidocumentpickerviewcontroller/swift-dark.png) | ![Web dark](evidence/090-uidocumentpickerviewcontroller/web-dark.png) | ![Diff dark](evidence/090-uidocumentpickerviewcontroller/diff-dark.png) |
- **claude** (2026-12-01T04:20:52.000Z): To Human Review (slightly off, agent review pass after opening UIKit | Web | Diff; typecheck, npm test, projects:test, check-css green; 294-pair compare: no rise over 0.05). Kit-drawn OS-sheet twin in src/components/organisms/os-sheets.ts shown first in a browser; native Web Share / file input / window.print remain the mechanisms. 99.92% / 99.92% (UIDocumentPickerViewController Recents browser: byte-identical UIKit snapshots). Off: glyph fringes, the Shared tab badge is composed from folder.fill + person.crop.circle.fill because folder.badge.person.crop is not in the extracted set.
