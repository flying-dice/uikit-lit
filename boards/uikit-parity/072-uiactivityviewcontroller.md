---
column: human-review
labels: [containers]
updatedAt: 2026-12-01T09:09:27.000Z
kit: "src/components/organisms/os-sheets.ts (UIActivitySheetView), src/foundation/activity-view-controller.ts"
targets: "probe: activity-sheet (whole-screen share sheet, cropped from y 400 pt)"
swift-image: "boards/uikit-parity/evidence/072-uiactivityviewcontroller/swift.png"
web-image: "boards/uikit-parity/evidence/072-uiactivityviewcontroller/web.png"
similarity: 99.8
strict: 0.62
drift: 1.21
similarity-dark: 99.72
strict-dark: 0.71
drift-dark: 1.62
agent-review: pass
story: "stories/components/Scenes.stories.ts → ShareSheet"
---
# UIActivityViewController

Deferred by DESIGN.md §0 (CATALOG: §0). Used in: share, export

## Comments

- **claude** (2026-12-01T04:18:30.000Z): Built the visual share sheet: link-preview header (40 pt tile, 15 pt semibold title, 13 pt host, close button), app row (kit-drawn Reminders / More tiles; Messages, Mail, Notes, AirDrop approximations from kit symbols), action rows, Edit Actions, plus the card shadow UIKit casts over the dimmed page (rgba(10,43,0), sigma 60 pt, 0.075 at the edge). activity-view-controller.ts now shows it first in a browser: More hands over to navigator.share, Messages and Mail open sms: / mailto:, rows run Copy and applicationActivities; without a DOM (tests) behaviour is unchanged. Causes fixed on the way: title was 17 pt bold (UIKit 15 semibold), app labels 12 pt (11), reminders glyph was a dot not a ring, row padding and close-button offset by 1 to 5 pt. Result: light 99.80, dark 99.72 (crop). Kit twin: src/components/organisms/os-sheets.ts (a content element presented in a <ui-sheet> by presentOSSheet), fixture activity-sheet in harness/fixtures.json (moved from fixtures-os-sheets.json) with its web twin in harness/web/render.ts. Evidence is the probe's whole-screen snapshot cropped from y 400 pt in both images (UIKit snapshots are the existing probe-out ones, not re-run). Fitted by column scans of both PNGs to the pixel (sheet top, separators at 0.333 pt, row heights 44.333, text baselines, colours). No worktree: edits are uncommitted in the main checkout. Remaining mismatch is glyph anti-aliasing and the Copy symbol. Tests: test/scenes.test.ts (new: More and Mail paths). Story: Components/Scenes and Sharing > Share sheet.

- 2026-11-30T23:46:41.000Z (backlog worker): Built UIActivityViewController/UIActivity in src/foundation/activity-view-controller.ts: navigator.share for string/URL items without custom activities, otherwise a UIAlertController action sheet fallback (Copy + applicationActivities, excludedActivityTypes, canPerform), completionWithItemsHandler(type, completed, items, error) with cancel = (null, false). Gap: the system share sheet is out-of-process and has no UIKit probe, so the fallback is the kit action sheet and nothing was PNG-scored. Tests: test/scenes.test.ts. Story: Share sheet. Checks: typecheck pass; scenes tests pass. Files: src/foundation/{menu-builder,user-activity,scene,activity-view-controller}.ts, test/scenes.test.ts, stories/components/Scenes.stories.ts (main checkout, uncommitted).
- **claude** (2026-12-01T02:14:06.000Z): Not measurable on UIKit by a probe: share sheet (out-of-process UIActivityViewController UI); no value is readable through public API in this runtime, so constants in this card remain estimates/documented behaviour (see harness/behaviour-constants-2.json notMeasurable).

- **claude** (2026-12-01T03:53:07.000Z): Retried with a whole-screen snapshot (probe kind activitySheet in harness/fixtures-os-sheets.json: items a string and https://example.com, most activity types excluded, 3 s wait). The share sheet IS captured: page sheet with link-preview header (compass icon, example.com, close button), app row (Reminders, More), Copy row, Edit Actions. Dark is identical across runs; light differed once between two runs. Snapshots are in probe-out/phone/snapshots/activity-sheet-*.png. The kit has no visual twin (its fallback is a UIAlertController action sheet, a different layout), so no web render and no score; fitting it means building a page-sheet share UI, not done.

| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/072-uiactivityviewcontroller/swift.png) | ![Web](evidence/072-uiactivityviewcontroller/web.png) | ![Diff](evidence/072-uiactivityviewcontroller/diff.png) |
| ![UIKit dark](evidence/072-uiactivityviewcontroller/swift-dark.png) | ![Web dark](evidence/072-uiactivityviewcontroller/web-dark.png) | ![Diff dark](evidence/072-uiactivityviewcontroller/diff-dark.png) |
- **claude** (2026-12-01T04:20:52.000Z): To Human Review (slightly off, agent review pass after opening UIKit | Web | Diff; typecheck, npm test, projects:test, check-css green; 294-pair compare: no rise over 0.05). Kit-drawn OS-sheet twin in src/components/organisms/os-sheets.ts shown first in a browser; native Web Share / file input / window.print remain the mechanisms. 99.80% / 99.72% on the whole-screen UIKit snapshot cropped to the sheet (UIActivityViewController link-preview header, app row, Copy, Edit Actions). Off: glyph fringes, the Copy symbol, the app icons are drawn approximations (Reminders/More), the sheet's upward shadow is a sibling layer in os-sheets.ts (ui-sheet does not draw it: the medium/large sheet fixtures probably share that gap). Light snapshot differed once between runs.
