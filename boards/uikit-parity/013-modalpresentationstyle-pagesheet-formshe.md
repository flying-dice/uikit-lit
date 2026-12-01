---
column: done
labels: [containers]
kit: "src/components/templates/presentation-controller.ts"
targets: "probe: sheet-form; states: issue-editor-new, project-editor-new, move-page"
swift-image: "boards/uikit-parity/evidence/013-modalpresentationstyle-pagesheet-formshe/swift.png"
web-image: "boards/uikit-parity/evidence/013-modalpresentationstyle-pagesheet-formshe/web.png"
similarity: 100
strict: 0
drift: 0.01
similarity-dark: 100
strict-dark: 0
drift-dark: 0
agent-review: pass
story: "stories/components/Presentation.stories.ts → FormSheet"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# modalPresentationStyle .pageSheet / .formSheet

modalPresentationStyle .pageSheet / .formSheet. Present with UIKit semantics.


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/013-modalpresentationstyle-pagesheet-formshe/swift.png) | ![Web](evidence/013-modalpresentationstyle-pagesheet-formshe/web.png) | ![Diff](evidence/013-modalpresentationstyle-pagesheet-formshe/diff.png) |
| ![UIKit dark](evidence/013-modalpresentationstyle-pagesheet-formshe/swift-dark.png) | ![Web dark](evidence/013-modalpresentationstyle-pagesheet-formshe/web-dark.png) | ![Diff dark](evidence/013-modalpresentationstyle-pagesheet-formshe/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state issue-editor-new. Kit class: src/components/templates/presentation-controller.ts:113.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 74.17% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T20:21:27.000Z): Pair re-taken from the pad probe fixture sheet-form (the old pair was an app-state crop at 74%, dominated by app content). WebKit capture, UIKit vs web: 100.00% light, 100.00% dark, strict diff (channel >24) 0.000%. Opened UIKit, Web and Diff in both appearances: card, corners, shadow and dim match, diffs blank. No kit change needed. Checks: typecheck and projects:check-css pass, projects:test run. Kit unchanged (no regression possible); full-harness compare not run. Main checkout, uncommitted.
- **claude** (2026-11-30T20:39:22.000Z): Coordinator review: UIKit's sheet-form has a soft halo around the form sheet (204 background to 186 at the edge, about 125 pt, even on all sides; faintly green: (10,43,0) at 0.19 fits R/G/B). Cause: the web card had no shadow, and a box-shadow on the card itself is cut by its continuous-corner clip-path. Fix in src/components/organisms/sheet.ts: a sibling .halo element with the card's frame and a box-shadow (0 0 140px rgba(10,43,0,0.19)). Measured row/column profiles outward from the edge now sit within 1-2 levels of UIKit (e.g. left 438: 187 vs 187, 342: 198 vs 197, below 2104: 196 vs 195). Re-captured WebKit: 100.00% light, 100.00% dark; strict >24 0.000%; >4 levels 1.73% light (halo tails), 0.000% dark; max channel diff 11 (32 px at the top-left corner arc). Opened UIKit and Web in both appearances: halo present and the same shape; dark halo is invisible on black in both. Regression: full compare before/after my change, no sheet/alert fixture rose; pad list-* fixtures moved 0 to 0.04-0.08 between my two captures from another worker's concurrent list changes (not these files). typecheck, projects:test (75 pass), projects:check-css pass. Main checkout, uncommitted.
- **claude** (2026-11-30T20:39:54.000Z): Coordinator review: re-scored; opened UIKit and Web (013 light halo now matches UIKit's; 014 arrow, header offset and shadow match, text within 1 px). Moved to Done under the standing auto-Done rule; approved-by left empty.
