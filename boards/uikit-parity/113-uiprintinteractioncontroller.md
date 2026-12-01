---
column: human-review
labels: [beyond-app]
kit: "src/components/organisms/os-sheets.ts (UIPrintOptionsView), src/foundation/print-and-document.ts"
targets: "probe: print-sheet (cropped from y 54 pt)"
swift-image: "boards/uikit-parity/evidence/113-uiprintinteractioncontroller/swift.png"
web-image: "boards/uikit-parity/evidence/113-uiprintinteractioncontroller/web.png"
similarity: 99.78
strict: 0.66
drift: 0.93
similarity-dark: 99.75
strict-dark: 0.67
drift-dark: 2.25
agent-review: pass
story: "stories/components/System.stories.ts → PrintInteraction"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIPrintInteractionController

Presents the print interface for content.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-12-01T04:18:30.000Z): Built the Options sheet twin: Cancel / Options / share glyph / Print (disabled grey in the fixture), Printer, Copies (field plus kit ui-stepper), Paper Size, Orientation (two-segment control with drawn icons), Scaling, Layout group, and the preview divider. print-and-document.ts shows it first in a browser; Print then runs the existing window.print flow (a user gesture), Cancel completes with completed = false; without a DOM (tests) it prints directly, tests unchanged. Causes found by column scans: rows are 44.333 pt with the 0.333 pt separator at the bottom of each row (not the top of the next), group 1 starts at 145.67, Layout group 60 pt at 437.33, value text sits 39 pt from the right edge. Result: light 99.78, dark 99.75 (crop). Kit twin: src/components/organisms/os-sheets.ts (a content element presented in a <ui-sheet> by presentOSSheet), fixture print-sheet in harness/fixtures.json (moved from fixtures-os-sheets.json) with its web twin in harness/web/render.ts. Evidence is the probe's whole-screen snapshot cropped from y 54 pt in both images (UIKit snapshots are the existing probe-out ones, not re-run). Fitted by column scans of both PNGs to the pixel (sheet top, separators at 0.333 pt, row heights 44.333, text baselines, colours). No worktree: edits are uncommitted in the main checkout. Remaining mismatch: orientation glyphs (drawn approximations), the stepper divider, text anti-aliasing. Story: Components/System > PrintInteraction.

- **claude** (2026-11-30T23:46:18.000Z): Built UIPrintInteractionController (shared, isPrintingAvailable, printInfo, printingItem(s), present(animated, completionHandler)) over window.print, with strings/blobs printed from a hidden iframe and jobName as the document title. Unit-tested with an injected printer. Behaviour only: no PNG score. Files: src/foundation/print-and-document.ts, test/system.test.ts (in `npm test`), stories/components/System.stories.ts. npm test, typecheck, projects:test and projects:check-css pass. No visual probe or PNG score: this is OS UI / non-visual API, so there is no UIKit snapshot to diff. Worktree: main checkout (uncommitted).
- **claude** (2026-12-01T02:14:06.000Z): Not measurable on UIKit by a probe: print interface (out-of-process); no value is readable through public API in this runtime, so constants in this card remain estimates/documented behaviour (see harness/behaviour-constants-2.json notMeasurable).

- **claude** (2026-12-01T03:53:07.000Z): Retried with a whole-screen snapshot (probe kind printSheet, shared controller with a string item, 3 s wait): the Options sheet is captured (Cancel, Options, share button, disabled Print, Printer: No Printer Selected, Copies, Paper Size A4, Orientation, Scaling 100%, Layout). Byte-identical across two runs, light and dark; snapshots in probe-out/phone/snapshots/print-sheet-*.png. The kit prints with window.print and has no options-sheet UI, so no web twin and no score.

| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/113-uiprintinteractioncontroller/swift.png) | ![Web](evidence/113-uiprintinteractioncontroller/web.png) | ![Diff](evidence/113-uiprintinteractioncontroller/diff.png) |
| ![UIKit dark](evidence/113-uiprintinteractioncontroller/swift-dark.png) | ![Web dark](evidence/113-uiprintinteractioncontroller/web-dark.png) | ![Diff dark](evidence/113-uiprintinteractioncontroller/diff-dark.png) |
- **claude** (2026-12-01T04:20:52.000Z): To Human Review (slightly off, agent review pass after opening UIKit | Web | Diff; typecheck, npm test, projects:test, check-css green; 294-pair compare: no rise over 0.05). Kit-drawn OS-sheet twin in src/components/organisms/os-sheets.ts shown first in a browser; native Web Share / file input / window.print remain the mechanisms. 99.78% / 99.75% (UIPrintInteractionController options sheet: byte-identical UIKit snapshots). Off: the orientation icons are drawn approximations, stepper divider and glyph fringes.
