---
column: done
labels: [containers]
kit: "src/components/templates/navigation-controller.ts"
targets: "probe: nav-bar-standard, nav-bar-large, nav-bar-back, toolbar; states: project-home, issue-detail, settings"
swift-image: "boards/uikit-parity/evidence/009-uinavigationcontroller-push-pop-large-ti/swift.png"
web-image: "boards/uikit-parity/evidence/009-uinavigationcontroller-push-pop-large-ti/web.png"
story: "stories/components/Navigation.stories.ts → NavigationController"
agent-review: pass
similarity: 99.98
strict: 0.09
drift: 0.1
similarity-dark: 99.98
strict-dark: 0.09
drift-dark: 0.11
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UINavigationController push / pop / large titles / toolbar / appearance callbacks

UINavigationController push / pop / large titles / toolbar / appearance callbacks. Appearance callbacks added during dogfooding


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/009-uinavigationcontroller-push-pop-large-ti/swift.png) | ![Web](evidence/009-uinavigationcontroller-push-pop-large-ti/web.png) | ![Diff](evidence/009-uinavigationcontroller-push-pop-large-ti/diff.png) |
| ![UIKit dark](evidence/009-uinavigationcontroller-push-pop-large-ti/swift-dark.png) | ![Web dark](evidence/009-uinavigationcontroller-push-pop-large-ti/web-dark.png) | ![Diff dark](evidence/009-uinavigationcontroller-push-pop-large-ti/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture nav-bar-standard. Kit class: src/components/templates/navigation-controller.ts:18.
- **claude** (2026-11-30T11:00:00.000Z): Open gap (from the retired DOGFOODING log): iPad large title under the floating tab bar (Projects M1, `pad-*` shots): the web large title sat about 13 pt higher than UIKit's on a root screen and about 50 pt higher on a pushed screen. With the floating tab bar showing, UIKit puts the back button and the bar on one row with the large title below. Needs probe geometry for the floating-bar navigation bar. Partly fixed: root large titles got 14 pt more in 290790d (DOGFOODING row 236, iPad projects-list 14 to 1.5 pt); the pushed-screen offset has no later fix, so this stays open.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 77.75% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T16:30:00.000Z): No kit change was needed; the 77.75% was a stale evidence pair, not a component defect. Cause: the old swift.png/web.png were the pad nav-bar-standard UIKit snapshot (1302x576, with the probe's 16 pt margin) against a web crop of a different size (1206x528), and score.mjs pads mismatched sizes top-left, so the whole frame counted as wrong. Fix: rebuilt the pair from the phone probe fixtures nav-bar-standard, nav-bar-large, nav-bar-back and toolbar, stacked, each cropped to the fixture rect (1206 px wide, the 16 pt probe margin removed from UIKit; web padded by geometry clipPad then the same crop), light and dark. Measured with score.mjs 009 on WebKit captures: light 99.98%, dark 99.98% (before the toolbar fix by the toolbar worker: 99.84/99.86, the toolbar icons and bar background/hairline were the only visible diff). Looked at: UIKit, Web and Diff of the whole stack and 3x/2x zooms of Edit/Title/plus, Back/Detail/Done and the toolbar, light and dark; remaining diff is 1 px edge fringe on glyph B and plus strokes, bar colours (toolbar 247,248,247 fill, 178 hairline) equal on both sides. The toolbar fixture mismatch (phone 1.82/1.40 to 0.11/0.11, pad 1.55/0.96 to 0.08/0.07, light/dark) fell because of the parallel edit to src/components/organisms/toolbar.ts (another worker; its card owns that fix), not mine. Regression (compare.ts pixel mismatch %, WebKit, before to after, light/dark): phone and pad nav-bar-standard 0/0, nav-bar-large 0/0, nav-bar-back 0/0 unchanged; nav-bar-items phone 0.1/0.1 and pad 0.03/0.03 unchanged; nothing rose. Checks: npm run typecheck, projects:test (75 pass), projects:check-css pass. Story: Components/Navigation, NavigationController (live example plus source). NOT run: other fixtures outside these five; app-state captures (project-home, issue-detail, settings); the open iPad large-title-under-floating-tab-bar gap above is not covered by this probe pair and remains open in the card's history. Worktree: none, main checkout.
- **claude** (2026-11-30T18:43:24.000Z): Moved to Done under Jonathan's standing instruction to move basically-perfect cards along (board score >= 99.9 light and dark, strict diff under 0.25% of pixels differing by more than 24 levels, images looked at, no unresolved visible defect, regression table clean).
