---
column: human-review
labels: [beyond-app]
updatedAt: 2026-12-01T09:09:27.000Z
kit: "src/foundation/view.ts"
story: "stories/components/Effects.stories.ts → TintAdjustmentMode"
swift-image: "boards/uikit-parity/evidence/117-uiview-tintadjustmentmode-dimmed-tint/swift.png"
web-image: "boards/uikit-parity/evidence/117-uiview-tintadjustmentmode-dimmed-tint/web.png"
similarity: 99.96
strict: 0.55
drift: 1.55
similarity-dark: 99.96
strict-dark: 0.5
drift-dark: 1.51
agent-review: pass
---
# UIView.tintAdjustmentMode (dimmed tint)

Dimmed tint behind sheets and alerts: UIKit sets tintAdjustmentMode = .dimmed behind a modal presentation, so bar buttons behind a sheet or alert turn grey. The kit keeps the tint colour. Sampling the shots does not settle the colour: it reads about 147 grey behind a sheet and about 171 behind an alert in light, once the dimming is divided out. The probe should read `tintColor` while dimmed, in light and dark.

| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/117-uiview-tintadjustmentmode-dimmed-tint/swift.png) | ![Web](evidence/117-uiview-tintadjustmentmode-dimmed-tint/web.png) | ![Diff](evidence/117-uiview-tintadjustmentmode-dimmed-tint/diff.png) |
| ![UIKit dark](evidence/117-uiview-tintadjustmentmode-dimmed-tint/swift-dark.png) | ![Web dark](evidence/117-uiview-tintadjustmentmode-dimmed-tint/web-dark.png) | ![Diff dark](evidence/117-uiview-tintadjustmentmode-dimmed-tint/diff-dark.png) |

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T11:00:00.000Z): Open gap (from the retired DOGFOODING log): Dimmed tint behind sheets and alerts: UIKit sets tintAdjustmentMode = .dimmed behind a modal presentation, so bar buttons behind a sheet or alert turn grey. The kit keeps the tint colour. Sampling the shots does not settle the colour: it reads about 147 grey behind a sheet and about 171 behind an alert in light, once the dimming is divided out. The probe should read `tintColor` while dimmed, in light and dark.

- **claude** (2026-11-30T23:55:32.000Z): Already built (view.ts, sheet.ts, presentation.ts, list-content-view.ts); verified, not changed. Read in WebKit: tintAdjustmentMode=dimmed gives --ui-tint rgb(147,147,147) light and rgb(106,106,106) dark, inherited by children; automatic/normal keep the tint. Evidence: nav-bar crop (y 180-330 px, full width) of labels-picker, where bar buttons sit behind a dimming sheet: light 99.96%, dark 99.96%; looked at UIKit, Web and Diff, only glyph-edge fringes on the M and p. Story added. Story: TintAdjustmentMode in stories/components/Effects.stories.ts. Checks: npm run typecheck, npm test (new test/effects.test.ts). Worktree: main checkout, uncommitted.
- **claude** (2026-11-30T23:56:32.000Z): Coordinator review: opened UIKit | Web | Diff sheet of the dimmed nav-bar crop (light and dark): dimmed greys, glyphs and titles match; diff is fringes on M and p; 99.96% / 99.96%. Moved to Done under the standing auto-Done rule; approved-by left empty.
- **claude** (2026-12-01T09:12:27.000Z): Moved back from Done to Human Review. I moved it under the loose bar; the board's Done gate now requires strict <= 0.3% and drift <= 2% (any channel differing by more than 24 / 8 levels) as well as >= 99.9% similarity, and this card reads strict 0.55% / 0.5% and drift 1.55% / 1.51% (light / dark). The human decides.
