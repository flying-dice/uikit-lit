---
column: human-review
labels: [collections]
kit: "src/components/molecules/collection-view-cell.ts"
story: "stories/components/Lists.stories.ts → CustomCellConfiguration"
targets: "probe: none; states: board, board-drag"
swift-image: "boards/uikit-parity/evidence/047-uibackgroundconfiguration-cornerradius-c/swift.png"
web-image: "boards/uikit-parity/evidence/047-uibackgroundconfiguration-cornerradius-c/web.png"
similarity: 99.94
strict: 0.65
drift: 1.97
similarity-dark: 99.94
strict-dark: 0.53
drift-dark: 0.94
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIBackgroundConfiguration (cornerRadius, .clear())

UIBackgroundConfiguration (cornerRadius, .clear()). `UIBackgroundConfiguration.listCell()` / `.clear()` with `backgroundColor`, `cornerRadius`, stroke, insets


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/047-uibackgroundconfiguration-cornerradius-c/swift.png) | ![Web](evidence/047-uibackgroundconfiguration-cornerradius-c/web.png) | ![Diff](evidence/047-uibackgroundconfiguration-cornerradius-c/diff.png) |
| ![UIKit dark](evidence/047-uibackgroundconfiguration-cornerradius-c/swift-dark.png) | ![Web dark](evidence/047-uibackgroundconfiguration-cornerradius-c/web-dark.png) | ![Diff dark](evidence/047-uibackgroundconfiguration-cornerradius-c/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state board. Kit class: src/components/molecules/collection-view-cell.ts:40.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.97% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T21:37:52.000Z): Evidence is a WebKit aligned crop (y 440-1620 px) of board-drag, iPhone: light 95.47 / dark 98.35, strict 6.5% / 3.2%. Images opened: the resting cards match; the lifted card sits 32 px (about 10.7 pt) higher on the web, so its text/shadow are doubled in the diff, and UIKit's lift is slightly larger with a tighter shadow and a faintly tinted fill. That is the drag preview (drag-and-drop.ts / collection-view.ts), not the cell's background configuration (cornerRadius, fill match). Not fixable in collection-view-cell.ts. Story CustomCellConfiguration added. Checks: typecheck, projects:test, projects:check-css pass.
- **claude** (2026-11-30T21:47:49.000Z): Lift-position/scale/shadow/fill work (coordinator request), done in drag-and-drop.ts: lifted-card position is not a kit defect: the 32 px gap is the UIKit capture's drag end point (card centre 194 pt on iPhone for a pointer at 183.7 pt; on iPad ~277 pt for a pointer at ~385 pt), so it differs per device and cannot be matched in the kit. Changed scale 1.03 -> 1.034 and shadow to 0 3px 10px .30 (measured against UIKit's pixels). Board-drag crop re-scored: light 96.09% (was 95.47) / dark 98.40% (was 98.35), strict 6.6% / 3.2%; target 99.9 not reachable while the position differs. Fill (UIKit 249,249,251 light / 22,22,24 dark vs 255 / 28) needs collection-view-cell.ts. Regression: 98 probe fixtures compared, none >0.05 pt worse.
- **claude** (2026-11-30T21:48:10.000Z): Coordinator: parked. Resting cards match exactly; remaining mismatch is the lifted card's position (UIKit's lift centre is 194 pt for a pointer at 183.7 pt on iPhone, and about 277 pt for a pointer at about 385 pt on iPad, so it depends on UIKit's gesture/capture timing, not a kit offset) and UIKit's faintly darker lifted fill (needs collection-view-cell.ts). Lift scale and shadow already matched in drag-and-drop.ts.
- **claude** (2026-12-01T00:01:28.000Z): Worker 3 (drag-and-drop.ts, collection-view-cell.ts, uncommitted). The 32 px lift gap is not capture timing: from the UIKit frames (board-drag.json) and the lifted card's pixels, UIKit's preview top edge sits 33.7 pt (iPhone, card 88.3 pt) and 33.85 pt (iPad, card 100 pt) above the pointer (pointer = the dragHold target point: iPhone y 183.7, iPad y 412.9), i.e. the touch is held at most about 32 pt below the preview's top edge whatever the card height (the grab at the card centre, 43 / 48.5 pt, is clamped), so the card slides down under the finger by 10.3 / 16.1 pt, as measured. Rule now in the kit: grab.y = min(grab.y, 32 pt), scale 1.034 about the grab point (was about the centre). Fill: a lifted cell (attribute `lifted`) mixes its background 5% toward rgb(135,135,175) in light and 21.4% toward black in dark (UIKit 255 to 249,249,251 / 28,28,30 to 22,22,24) in the bg shape only, text untouched. Re-scored on the card's crop: light 99.36% / dark 99.29% (was 96.09 / 98.40), strict 1.74% / 1.65%. Images: lifted card edges, shadow and fill agree with UIKit; what is left is the lifted text, drawn through a 1.034 scale (AA differs from UIKit's, red in the strict diff) and 1 px on a few resting glyph rows. iPad crop (not scored): the lifted card lands within 1-2 px of UIKit's. Target 99.9 is not reached: scaled-text AA.
- **claude** (2026-12-01T02:45:30.000Z): Worker (main checkout, uncommitted; aligned WebKit capture of board-drag, crop y440-1620). Looked at UIKit/Web/Diff at zoom and profiled pixels. Causes, all in the lifted preview: (1) UIKit fades the lifted content to 80% (light text 0 becomes 45, the blue checkbox 0,122,255 becomes 47,141,255; dark text 255 becomes 210) and the kit drew it at full strength, which was most of the red; (2) the fill is not tinted all over: the card is 249,249,251 in light and unchanged 28 in dark, with a 6 pt band at each side lighter (252) in light and darker (22) in dark; the earlier 22 for dark was the band; (3) the lifted card sat 1.25 px (0.42 pt) low (grab clamp 32 pt, fitted to 32.25 pt: SSD of the lifted card 95M to 33M). Changes: collection-view-cell.ts (:host([lifted]) .content opacity .8; core and band fills), drag-and-drop.ts (grab clamp 32.25). Result: light 99.36/dark 99.29 to 99.94/99.94, strict 1.74/1.65% to 0.65/0.53%. Tried snapping the preview to device pixels: worse (99.30), reverted. Left: 'M' of the monospaced identifier (MOB-6/7/9) is 1 px left of UIKit's in both resting and lifted cards, and MOB-6's first title line is 0.75 px high (glyph/line placement, not the lift). Regression and checks as card 036: 134 fixtures, none moved more than 0.05 points; typecheck, projects:test, projects:check-css pass.
- **claude** (2026-12-01T02:50:55.000Z): To Human Review (slightly off, agent review pass; typecheck, npm test, projects:test, check-css green; full 268-pair compare on main: no rise over 0.05). 99.94% / 99.94%, strict 0.65% / 0.53%. Off: the monospaced M in MOB-x is 1 px left of UIKit's and MOB-6's first title line is 0.75 px high. Fixed: lifted content fades to 80% like UIKit, grab clamp 32.25 pt.
- **claude** (2026-12-01T18:09:38.000Z): A customized UIBackgroundConfiguration.listCell() colour (branch `skills-adoption`): VOS Skills draws its Properties and Files cards in secondarySystemBackground on a systemBackground list (decision 010 of its design), so it sets `listCell().backgroundColor`; the list cell kept the list's own colour whenever the configuration came from listCell(). Now listCell() follows the list only while its backgroundColor is still the default (secondarySystemGroupedBackground); a customized colour wins, as in UIKit. Projects uses listCell() unmodified (ProjectHome) or .updated(for:) on a UICollectionViewCell (Board), so its pixels do not move.
- **claude** (2026-12-01T19:17:20.000Z): A clear cell in an inset-grouped section (branch `skills-adoption`, measured against the VOS Skills UIKit reference): UIKit draws an inset-grouped card from each cell's own background, so a cell with `UIBackgroundConfiguration.clear()` (the reference's segmented control and body cells on a systemBackground list) shows the list behind it; <ui-list-section> also painted the cells container in the grouped cell colour, so those cells sat on a #1C1C1E card in dark (about 25% of the Skills detail column wrong in dark). The container no longer paints; every cell already draws its own background. Kit harness (WebKit) on list-accessories, list-grouped, list-inset-grouped(-sections), list-plain, list-sidebar, list-subtitle-lines, list-width-375, table-inset-grouped, pad and phone: all equal to harness/baseline.json except phone/table-inset-grouped dark 0.11 against 0.06 (+0.05, at the limit, not over it).
