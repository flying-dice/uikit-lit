---
column: done
labels: [collections]
kit: "src/components/organisms/diffable-data-source.ts"
targets: "probe: none; states: pages, move-page, pages-editing"
swift-image: "boards/uikit-parity/evidence/033-nsdiffabledatasourcesectionsnapshot-hier/swift.png"
web-image: "boards/uikit-parity/evidence/033-nsdiffabledatasourcesectionsnapshot-hier/web.png"
similarity: 100
strict: 0.03
drift: 0.05
similarity-dark: 100
strict-dark: 0.03
drift-dark: 0.05
agent-review: pass
commit: "ba85b81"
story: "stories/components/Lists.stories.ts → DiffableDataSource"
updatedAt: 2026-12-01T09:09:27.000Z
---
# NSDiffableDataSourceSectionSnapshot (hierarchical

NSDiffableDataSourceSectionSnapshot (hierarchical, expand / collapse). `NSDiffableDataSourceSectionSnapshot` (append to parent, insert, delete, expand / collapse, level, parent, visibleItems, snapshot(of:)), `dataSource.apply(sectionSnapshot, { to })`, `snapshot({ for })`, `sectionSnapshotHandler...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/033-nsdiffabledatasourcesectionsnapshot-hier/swift.png) | ![Web](evidence/033-nsdiffabledatasourcesectionsnapshot-hier/web.png) | ![Diff](evidence/033-nsdiffabledatasourcesectionsnapshot-hier/diff.png) |
| ![UIKit dark](evidence/033-nsdiffabledatasourcesectionsnapshot-hier/swift-dark.png) | ![Web dark](evidence/033-nsdiffabledatasourcesectionsnapshot-hier/web-dark.png) | ![Diff dark](evidence/033-nsdiffabledatasourcesectionsnapshot-hier/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state pages. Kit class: src/components/organisms/diffable-data-source.ts:133.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.71% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T20:22:03.000Z): Evidence replaced with a crop of the app state `pages` (iPhone, light/dark), rect x0 y500 1206x1480 px on both UIKit and web: the RECENT and ALL PAGES lists only. Result 98.75% light / 98.59% dark, strict 3.23% / 3.34%: below target. Seen in the Diff: (1) the web outline section draws no row separators (UIKit has hairlines under every row from the title inset) and the RECENT list's separators are thicker and greyer than UIKit's; (2) every glyph and the doc icons sit about 2-3 px higher on web, a screen-wide offset also seen in the status bar and nav; (3) the web cell icons are a px narrower. The outline tree, expand state and levels match UIKit (indent and chevrons coincide). Cause lies in list-cell, collection-view list layout (separators) and the nav/status offset, not in diffable-data-source.ts, which I did not change; those files belong to other workers. Story: Lists.stories.ts DiffableDataSource.
- **claude** (2026-11-30T20:45:36.000Z): 98.71 -> 99.98 light / 99.97 dark, strict 0.292% / 0.305% (crop of app state `pages`, x0 y500 1206x1480, same on both). Cause of most of the gap was the capture, not the kit: the simulator window sits at y=385.59 css px and the capture clips at Math.round, so every web shot was ~1.2 device px high (separators, text, icons all 1-3 px off). With a viewport height of 1599 (window at 385.09, clip 385) the offsets vanish; that and WebKit (the board's engine; capture.ts uses Chrome, which snaps boxes and hairlines to whole CSS px, so a 1/3 px separator becomes 3 px) were measured with a throwaway WebKit copy of capture.ts (`examples/projects/parity/web/capture-wk.ts`, VH env). Kit fix in collection-view-list-cell.ts: the last row hid its separator via :last-child, but the footer supplementary is a later sibling in the footer slot, so the last row kept its separator; now `:host(:not(:has(~ :not([slot]))))`. Remaining in the Diff (all 1 px AA/offset): section headers RECENT/ALL PAGES 1 px low (header layout in collection-view.ts), secondary text (`Updated 2 days ago`) 1 px low (a uniform -1/3 px shift fixes this card but moved list-subtitle-lines up to +0.25 pts on pad, so it was reverted; cause not found), chevrons 1 px wider glyph raster. Images opened (UIKit, Web, Diff, light and dark). Regression below. Worktree: main checkout (uncommitted).
- **claude** (2026-11-30T21:05:01.000Z): Root cause of the 1 px low headers, footers, large titles and secondary text was the capture, not the kit's text layout: the simulator window sits at y=385.09 css px (frac .09375 = 0.28 device px) while UIKit's screen is on whole pixels, so WebKit's text rounding tipped one pixel for labels whose layout y fell near a half pixel. Layout frames (XCUIElement export) already matched UIKit to 0.02 pt. capture-wk.ts now takes ALIGN=1 (shifts ui-window by -frac with position:relative) and VH=1599, which puts the window at y=385.0 and the clip on it. Light 100.00 / dark 100.00, strict 0.031% / 0.030% (crop of `pages`, x0 y500 1206x1480). No kit change was needed for the header/secondary offsets once captured aligned; the earlier -1/3 px secondary hack stays reverted. Images opened. Checks: typecheck, projects:test (75 pass), projects:check-css pass; full WebKit fixture regression: no fixture up more than 0.05 pts except pad alert-three-actions light +0.058 (alert animation timing, its dark counterpart improved by the same amount; not a list fixture).
- **claude** (2026-11-30T21:17:15.000Z): Agent review pass; moved to Human Review at Jonathan's request. Re-scored from the board's WebKit crops; diffs show only 1 px glyph fringes (039 also the native caret UIKit shows in the focused field, which headless WebKit does not draw). Full 248-pair WebKit fixture comparison against the pre-wave baseline: no fixture rose more than 0.05 pts, including after the auto-layout rounding change.
- **claude** (2026-11-30T21:19:18.000Z): Moved to Done: Jonathan reviewed the UIKit | Web | Diff sheets (light and dark) in chat and confirmed it was fine. approved-by left empty.
