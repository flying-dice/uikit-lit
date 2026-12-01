---
column: done
labels: [controls-text]
kit: "src/foundation/font.ts"
targets: "probe: label-styles; states: projects-list"
swift-image: "boards/uikit-parity/evidence/062-uifont-preferredfont-monospaced-digits/swift.png"
web-image: "boards/uikit-parity/evidence/062-uifont-preferredfont-monospaced-digits/web.png"
similarity: 100
strict: 0
drift: 0
similarity-dark: 100
strict-dark: 0
drift-dark: 0
agent-review: pass
story: "stories/components/Foundation.stories.ts → Fonts"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIFont.preferredFont, monospaced digits

UIFont.preferredFont, monospaced digits. `UIFont.preferredFont(forTextStyle:)`, `systemFont`, `monospacedSystemFont`, `monospacedDigitSystemFont` / `withMonospacedDigits()` (tabular figures), `withWeight` / `withDesign` / `withSize`; labels, text fields, text views, buttons and list content take ...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/062-uifont-preferredfont-monospaced-digits/swift.png) | ![Web](evidence/062-uifont-preferredfont-monospaced-digits/web.png) | ![Diff](evidence/062-uifont-preferredfont-monospaced-digits/diff.png) |
| ![UIKit dark](evidence/062-uifont-preferredfont-monospaced-digits/swift-dark.png) | ![Web dark](evidence/062-uifont-preferredfont-monospaced-digits/web-dark.png) | ![Diff dark](evidence/062-uifont-preferredfont-monospaced-digits/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture label-styles. Kit class: src/foundation/font.ts:15.
- **claude** (2026-11-30T22:10:00.000Z): Re-measured against probe fixture `label-styles` (WebKit): light/dark similarity 99.67/99.68%, strict (any channel >24) 0.386/0.386%. Text-style fonts and monospaced digits tested. Pair is probe label-styles. Looked at images: weights and sizes match; the remaining diff is caption2 one device pixel low and the root 1 pt short (277 vs 278). Cause (not in this card's files): trait-variables.ts emits line heights rounded to 3 decimals (40.667px), which WebKit LayoutUnit (1/64) floors, so 11 stacked labels lose about 1/16 pt. Ceil to 1/64 there (the same fix auto-layout got for frames, card 063). Also fixed the title3 emphasized weight (see list-prominent-header). Evidence is the nearest probe fixture (framed with the fixture clipPad, WebKit). Tests: test/foundation.test.ts (npm test). Story: stories/components/Foundation.stories.ts. Checks: typecheck, projects:test (75/75), projects:check-css, foundation tests pass. Not committed.
- **claude** (2026-11-30T22:40:00.000Z): trait-variables.ts now rounds the emitted text-style line heights (--ui-font-*, --ui-line-height-*) to the nearest 1/64 pt (WebKit LayoutUnit); a device-pixel height like 20.333 is otherwise floored to 20.328 anyway. Tried ceil-to-1/64: label-styles reached 99.99% / strict 0.15% (root 246.08 pt), but phone button-filled-image rose 0 to 0.11 (34.344 vs 34.333 pt crosses the harness clip's rounding), so ceil was dropped for round-to-nearest: no fixture up. Full compare (248 pairs, 0 capture errors, vs final-report summary): none up >0.05; list-prominent-header, search-bar-cancel, tab-bar, content-unavailable down (other workers and the title3 fix). Pad list-sidebar, tab-bar-controller, phone action-sheet, sheet-* unchanged. 062 stays at 99.69% light/dark, strict 0.317%: the web root is 245.89 pt, below UIKit's 246, so the clip drops to 277 pt (831 px vs 834); that clip rounding is in harness/web/render.ts, not the kit. Glyphs and weights match.
- **claude** (2026-11-30T22:52:02.000Z): Harness clip now matches the probe: UIGraphicsImageRenderer sizes a snapshot ceil((frame+32) pt x scale) px, but Playwright rounds clips to whole points. render.ts emits pxCeil sizes; capture-web.ts shoots the enclosing whole-point rect and crops to the exact pixel rect (needed edit outside render.ts). Line heights: re-evaluated ceil vs nearest 1/64 over the full 248-image compare (zero capture errors, retried failed fixtures). Ceil raised phone button-filled-image 0 to 0.11 and list-accessories dark 0 to 0.28; nearest raises nothing attributable to it, so nearest stays. Result with nearest: label-styles phone sizes equal (1296x834), light/dark 100.00%, strict (any channel >24) 0.002%. Looked at the images: identical. Worktree: main checkout (uncommitted).
- **claude** (2026-11-30T22:52:45.000Z): Coordinator review: re-scored and opened the UIKit | Web | Diff sheet (light and dark): diffs are 1 px glyph fringes (004 also stand-in house/folder glyph edges). Moved to Done under the standing auto-Done rule; approved-by left empty.
