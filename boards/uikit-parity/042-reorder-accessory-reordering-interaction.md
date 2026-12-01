---
column: done
labels: [collections]
kit: "src/components/organisms/diffable-data-source.ts"
targets: "probe: none; states: projects-list-editing, backlog-editing, pages-editing"
swift-image: "boards/uikit-parity/evidence/042-reorder-accessory-reordering-interaction/swift.png"
web-image: "boards/uikit-parity/evidence/042-reorder-accessory-reordering-interaction/web.png"
similarity: 99.99
strict: 0.14
drift: 0.23
similarity-dark: 99.99
strict-dark: 0.15
drift-dark: 0.23
agent-review: pass
commit: "ba85b81"
story: "stories/components/Lists.stories.ts → DiffableDataSource"
updatedAt: 2026-12-01T09:09:27.000Z
---
# .reorder accessory + reordering interaction

.reorder accessory + reordering interaction. `dataSource.reorderingHandlers` (`canReorderItem`, `didReorder` with initial / final snapshots and `sectionTransactions`; a move within an outline section keeps its tree) reorder by dragging, in or out of edit mode


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/042-reorder-accessory-reordering-interaction/swift.png) | ![Web](evidence/042-reorder-accessory-reordering-interaction/web.png) | ![Diff](evidence/042-reorder-accessory-reordering-interaction/diff.png) |
| ![UIKit dark](evidence/042-reorder-accessory-reordering-interaction/swift-dark.png) | ![Web dark](evidence/042-reorder-accessory-reordering-interaction/web-dark.png) | ![Diff dark](evidence/042-reorder-accessory-reordering-interaction/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state projects-list-editing. Kit class: src/components/organisms/diffable-data-source.ts:268.
- **claude** (2026-11-30T20:22:03.000Z): Evidence replaced with a crop of the app state `projects-list-editing` (iPhone, light/dark), rect x0 y330 1206x1700 px on both. Result 99.49% light / 99.40% dark, strict 1.44% / 1.54%: below target. Seen in the Diff: (1) web has no separator between row 1 and 2 and draws a thicker grey one under row 2 (UIKit has hairlines under rows 1 and 2); (2) the trailing separator that divides the count from the reorder handle is 2 px wide on web, 1 px in UIKit, and 2 px to the right; (3) the reorder handle glyph is narrower on web (about 52 px against 66 px) and lighter; (4) text and icons 1-3 px higher. All belong to list-cell, cell-accessory (reorder glyph) and the layout, not to the data source's reorderingHandlers, so no change made in diffable-data-source.ts. Reorder behaviour itself is untouched. Story: Lists.stories.ts DiffableDataSource (reorder accessories in edit mode).
- **claude** (2026-11-30T20:45:36.000Z): 99.09 -> 99.98 light / 99.98 dark, strict 0.343% / 0.364% (crop of app state `projects-list-editing`, x0 y330 1206x1700). Same capture fix as 033 (viewport height 1599, WebKit). Kit fixes: (1) collection-view-list-cell.ts: reorder-region divider sat 1 px right of UIKit's (966 vs 965): `.row.has-reorder` padding-inline-end 12 -> 12.3333 px and the region's margin 8.5 -> 8.1667 px keeps the count label where it was; (2) cell-accessory.ts: reorder glyph `line.3.horizontal` 17 -> 22 pt (UIKit ink 66x34 px, web was 51x26). Last-row separator fix as in 033 (the 3-row list was drawing a hairline under row 3). Remaining in the Diff: large title `Projects` and the footer `3 projects` 1 px low (navigation / collection-view footer), the `6 / 4 / 3` count labels 1 px low, symbol AA fringes on the glyphs and app icons. Images opened, light and dark.
- **claude** (2026-11-30T21:05:01.000Z): Root cause of the 1 px low headers, footers, large titles and secondary text was the capture, not the kit's text layout: the simulator window sits at y=385.09 css px (frac .09375 = 0.28 device px) while UIKit's screen is on whole pixels, so WebKit's text rounding tipped one pixel for labels whose layout y fell near a half pixel. Layout frames (XCUIElement export) already matched UIKit to 0.02 pt. capture-wk.ts now takes ALIGN=1 (shifts ui-window by -frac with position:relative) and VH=1599, which puts the window at y=385.0 and the clip on it. 99.99 / 99.99, strict 0.144% / 0.153% (crop of `projects-list-editing`). Remaining: symbol glyph AA (reorder, app icons), count labels. Images opened. Checks: typecheck, projects:test (75 pass), projects:check-css pass; full WebKit fixture regression: no fixture up more than 0.05 pts except pad alert-three-actions light +0.058 (alert animation timing, its dark counterpart improved by the same amount; not a list fixture).
- **claude** (2026-11-30T21:17:15.000Z): Agent review pass; moved to Human Review at Jonathan's request. Re-scored from the board's WebKit crops; diffs show only 1 px glyph fringes (039 also the native caret UIKit shows in the focused field, which headless WebKit does not draw). Full 248-pair WebKit fixture comparison against the pre-wave baseline: no fixture rose more than 0.05 pts, including after the auto-layout rounding change.
- **claude** (2026-11-30T21:19:18.000Z): Moved to Done: Jonathan reviewed the UIKit | Web | Diff sheets (light and dark) in chat and confirmed it was fine. approved-by left empty.
