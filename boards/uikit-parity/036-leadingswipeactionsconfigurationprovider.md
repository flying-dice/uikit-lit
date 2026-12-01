---
column: human-review
labels: [collections]
kit: "src/components/molecules/swipe-actions.ts"
story: "stories/components/Lists.stories.ts → InsetGrouped"
targets: "probe: none; states: projects-list-swipe, backlog-swipe-leading, backlog-swipe-trailing, pages-swipe-leading"
swift-image: "boards/uikit-parity/evidence/036-leadingswipeactionsconfigurationprovider/swift.png"
web-image: "boards/uikit-parity/evidence/036-leadingswipeactionsconfigurationprovider/web.png"
similarity: 99.94
strict: 0.47
drift: 0.63
similarity-dark: 99.94
strict-dark: 0.49
drift-dark: 0.64
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# leadingSwipeActionsConfigurationProvider / trailing… + UISwipeActionsConfiguration / UIContextualAction

leadingSwipeActionsConfigurationProvider / trailing… + UISwipeActionsConfiguration / UIContextualAction. Providers on `UICollectionLayoutListConfiguration`; drag to reveal, snap open, full swipe performs the first action, tap outside closes; `UIContextualAction` style, image, background colour, c...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/036-leadingswipeactionsconfigurationprovider/swift.png) | ![Web](evidence/036-leadingswipeactionsconfigurationprovider/web.png) | ![Diff](evidence/036-leadingswipeactionsconfigurationprovider/diff.png) |
| ![UIKit dark](evidence/036-leadingswipeactionsconfigurationprovider/swift-dark.png) | ![Web dark](evidence/036-leadingswipeactionsconfigurationprovider/web-dark.png) | ![Diff dark](evidence/036-leadingswipeactionsconfigurationprovider/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state projects-list-swipe. Kit class: src/components/molecules/swipe-actions.ts:26.
- **claude** (2026-11-30T21:47:49.000Z): Evidence re-cut as a WebKit aligned crop of projects-list-swipe (iPhone, y 660-960 px), same rect both sides: light 99.80% / dark 99.76%, strict 0.72% / 1.39% (target 99.9, strict <0.25 not reached). Images opened: row, grey Edit and purple Archive buttons, colours and widths match. Remaining diff is (1) the action glyphs: web symbols render ~12% larger than UIKit (archive 58 px vs 50 px wide, pencil 47 vs 42): the swipe buttons are drawn in collection-view-list-cell.ts (`point-size="20"`, about 18 expected), not in swipe-actions.ts (data classes only) so not fixed here; (2) the separator starts 3 px left of UIKit's (list cell inset, same file). No change to swipe-actions.ts. Story InsetGrouped now has usage docs. Checks pass.
- **claude** (2026-11-30T21:48:25.000Z): Coordinator: held at 99.80 / 99.76 (strict 0.72% / 1.39%). Open, in collection-view-list-cell.ts: action glyphs about 12% too large (point-size 20 should be about 18; archive 58 px vs 50 px wide) and the separator starts 3 px left of UIKit's. Waiting for the tab-bar worker to release that file.
- **claude** (2026-11-30T22:16:34.000Z): Swipe action glyphs point-size 20 to 18 (collection-view-list-cell.ts): archive and pencil now match UIKit's widths. projects-list-swipe, iPhone crop y660-960: 99.80/99.76 to 99.94/99.91, strict 0.72/1.39 to 0.47/1.03%. Diff opened: glyphs line up; a 1 px red tick at the separator start remains (the separator now starts within 1 px of UIKit's). Not at strict <0.25%.
- **claude** (2026-11-30T22:17:42.000Z): Coordinator: held at 99.94 / 99.91, strict 0.47% / 1.03%: the archive glyph is slightly large and low against UIKit and the caption line has a 1 px text offset.
- **claude** (2026-11-30T22:52:00.000Z): Round 3 (uncommitted). Looked at the diff and bboxes: archive glyph is 52x48 px against UIKit's 50x46 and the chevron 36 vs 34 px tall: both are shape differences of the open stand-in outlines (the pencil, same point size, matches to 41 px), not placement, so not fixed. The count digit '3' sits 0.5 pt low: tried trimming the accessory label's line box like list cells (cell-accessory.ts), no change in the PNG and it moved phone list-accessories, so reverted. Score unchanged 99.94/99.94, strict 0.472/0.485%. Not at strict <0.25%.
- **claude** (2026-12-01T01:38:00.000Z): Worker (symbols, uncommitted: scripts/sf-symbols/extract.ts + open-map.ts, generated/symbols.ts, symbols.ts, image.ts, cell-accessory.ts). Evidence is a WebKit aligned capture (VH=1599 ALIGN=1) from a copy of the tree WITHOUT apple-assets symbols (fonts kept), i.e. the open stand-in glyphs; same crop and swift.png as before; the similarity fields now hold these stand-in numbers. Regression: 268 probe pairs open-mode before/after, zero capture errors, no pair rises more than 0.03 points (button-close 0.39 to 0.02 phone, 0.68 to 0.21 pad; tables -0.01). Cause: archivebox stand-in 53x49 px with 4.9 px strokes against UIKit's ink 51x47 and 3.5 px strokes (0.74 of the weight's stem); chevron double paint (see 024). Fix: open-map `archivebox: { weight: 0.74, fit: 0.962 }`. The generator pads the drawing so the kit's fit scales the ink to 51x47 and lifts the glyph stem so strokes come out 0.74 of the weight's. Measured after: archive ink 51x47 identical to UIKit, wall 2.36 vs 2.38 px-equivalents; chevron 21x36 vs UIKit 21x36. projects-list-swipe crop y660-960: 99.53/99.37 to 99.57/99.41, strict 1.715/1.931 to 1.675/1.893. Opened UIKit, Web, Diff: pencil, archive and chevron now only show 1 px fringes. The remaining 1.7% is not the action glyphs: the project tile's globe (Framework7 globe has 5 meridians where SF's has 4 with different spacing; fine lines alias), the red row separator at y73 (collection-view-list-cell.ts, 3 px left start) and text anti-aliasing. Strict 0.25 is not reachable from symbols alone.
- **claude** (2026-12-01T01:47:29.000Z): Main-mode re-score (real SF outlines loaded from apple-assets, aligned WebKit capture, same crop as the card's earlier evidence; the card's similarity fields now hold these). Open stand-in numbers from the previous entry are what ships. Main/real 99.59 / 99.43, strict 1.651 / 1.870; open stand-in 99.57 / 99.41, strict 1.675 / 1.893. Real outlines at 18 pt give the same archive and chevron sizes as the stand-ins now do, so the glyphs are no longer the gap. Remaining: the row above's separator is drawn at y73 from x276, UIKit's at y74 from x279 (a 1 px row offset and 1 pt inset in the swiping row, not fixed), the project tile's globe and text anti-aliasing.
- **claude** (2026-12-01T02:45:30.000Z): Worker (main checkout, uncommitted; real SF assets, aligned WebKit VH=1599 ALIGN=1, same crop y660-960). Cause of the separator at y73 from x276 against UIKit's y74: not the separator. Content-sized list rows measured 46.23 pt where UIKit's self-sizing cell height is the fitting height rounded UP to a device pixel (46.333), so every row below sat 1 px high. Fix at the source in collection-view-list-cell.ts (snapHeight: min-height ceiled to 1/scale, tolerance one WebKit 1/64 pt unit, skipped for Auto Layout cells and table rows) and in auto-layout.ts (the solver's height is ceiled the same way). Also tab bar: it drew its fill and hairline where UIKit shows none at the scroll edge; view-controller.ts now reports its scroll-edge state (re-checked when content resizes) and tab-bar-controller.ts passes it to the bar (the toolbar's mechanism). Result projects-list-swipe crop: 99.59/99.43 to 99.94/99.94, strict 1.65/1.87% to 0.47/0.49%. Opened UIKit, Web, Diff in both appearances: what is left is 1 px fringes on the count digits, chevrons, the archive glyph and the globe, and the separator's first pixel. Not fixed: the Projects tab icon sits 4 px (1.33 pt) lower than UIKit's: UIKit's image view for this 32 pt tall symbol is minY 1.33 (house.fill's 28 pt box is minY 4.67), the kit centres in 28; top-aligning overshoots by 6 px, rule unknown from two data points, left alone. Regression: full compare of 134 fixtures against the clean f3 report, zero capture errors, no fixture moves more than 0.05 points in either direction; typecheck, projects:test, projects:check-css pass; app states projects-list, backlog, board, pages, project-home, board-drag all lower pixel mismatch than the earlier WebKit captures. Not at strict 0.25%.
- **claude** (2026-12-01T02:50:55.000Z): To Human Review (slightly off, agent review pass; typecheck, npm test, projects:test, check-css green; full 268-pair compare on main: no rise over 0.05). 99.94% / 99.94%, strict 0.47% / 0.49%. Off: 1 px fringes on count digits, chevrons, archive glyph and globe; the Projects tab icon sits ~1.33 pt lower than UIKit's (tab-bar.ts, no derivable rule from two data points). Fixed this round: self-sizing cell heights are ceiled to a device pixel, the tab bar's scroll-edge state.
