---
column: human-review
labels: [beyond-app]
swift-image: "boards/uikit-parity/evidence/091-uicolorpickerviewcontroller/swift.png"
web-image: "boards/uikit-parity/evidence/091-uicolorpickerviewcontroller/web.png"
similarity: 99.84
strict: 0.48
drift: 0.81
similarity-dark: 99.85
strict-dark: 0.49
drift-dark: 0.76
agent-review: pass
story: "stories/components/System.stories.ts → ColorPicker"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIColorPickerViewController

System colour picker with grid, spectrum and sliders.

| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/091-uicolorpickerviewcontroller/swift.png) | ![Web](evidence/091-uicolorpickerviewcontroller/web.png) | ![Diff](evidence/091-uicolorpickerviewcontroller/diff.png) |
| ![UIKit dark](evidence/091-uicolorpickerviewcontroller/swift-dark.png) | ![Web dark](evidence/091-uicolorpickerviewcontroller/web-dark.png) | ![Diff dark](evidence/091-uicolorpickerviewcontroller/diff-dark.png) |

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T23:46:18.000Z): Built UIColorPickerViewController (selectedColor, supportsAlpha, delegate didSelect continuously/didFinish) with a <ui-color-picker> view: 12x10 swatch grid, RGB/opacity sliders, hex field. HSB/RGB maths and delegate flow unit-tested. Gap: the layout is the kit's own, not measured against UIKit's out-of-process picker (no probe fixture; no PNG score). Files: src/components/organisms/system-picker-views.ts, test/system.test.ts (in `npm test`), stories/components/System.stories.ts. npm test, typecheck, projects:test and projects:check-css pass. No visual probe or PNG score: this is OS UI / non-visual API, so there is no UIKit snapshot to diff. Worktree: main checkout (uncommitted).
- **claude** (2026-12-01T02:14:06.000Z): Not measurable on UIKit by a probe: colour picker (out-of-process); no value is readable through public API in this runtime, so constants in this card remain estimates/documented behaviour (see harness/behaviour-constants-2.json notMeasurable).

- **claude** (2026-12-01T03:26:37.000Z): The previous note (out-of-process, not measurable) was wrong for the snapshot: UIColorPickerViewController embedded as a child view controller renders through a _UISceneHostingView and drawHierarchy captures it once the remote content has attached; it is blank at 0.6 s and complete after a 3 s wait (probe waits 3 s). Two probe runs gave byte-identical light and dark PNGs, so the capture is deterministic. First score 43.41/37.64 (the kit's own layout). Rebuilt <ui-color-picker> after the UIKit image: header with eyedropper and title (en-GB locale gives Colours), Grid / Spectrum / Sliders segmented control, 12 x 10 swatch grid whose colours are sampled from the system picker (constant table, not a formula), Opacity section with checkerboard slider and thumb, divider, selected-colour pill and recent swatches. Spectrum and Sliders pages are unmeasured (only the Grid page is in the UIKit snapshot). Result 99.84 light / 99.85 dark, strict 0.48/0.49 percent. Left: the eyedropper glyph is a hand-drawn SVG (SF symbol eyedropper is not in the extracted set), text anti-aliasing. Files: src/components/organisms/system-picker-views.ts. Regression: full WebKit capture and compare of all 134 fixtures (268 light/dark pairs) vs the f4 summary, zero capture errors after retries, no pair rose more than 0.05 pts. typecheck, npm test, projects:test (75 pass) and projects:check-css pass. Probe fixtures added in probe/Sources/Probe.swift and harness/fixtures.json (kinds tableViewController, collectionViewController, colorPickerController, fontPickerController), web side in harness/web/render.ts. Uncommitted in the main checkout.
- **claude** (2026-12-01T03:27:45.000Z): To Human Review (slightly off, agent review pass; checks green). 99.84% / 99.85%, strict 0.48%, Grid page only: the colour grid, opacity checkerboard slider, header and segmented control match UIKit's; the Spectrum and Sliders pages are unmeasured (the UIKit snapshot shows Grid), the eyedropper is a hand-drawn SVG because that SF symbol is not in the extracted set. Earlier 'out-of-process, not measurable' note was wrong: embedded as a child view controller UIKit renders and snapshots it after a 3 s wait.
