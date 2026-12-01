---
column: done
labels: [collections]
kit: "src/components/organisms/diffable-data-source.ts"
targets: "probe: list-inset-grouped; states: projects-list, backlog, board"
swift-image: "boards/uikit-parity/evidence/031-uicollectionviewdiffabledatasource-nsdif/swift.png"
web-image: "boards/uikit-parity/evidence/031-uicollectionviewdiffabledatasource-nsdif/web.png"
similarity: 100
strict: 0.06
drift: 0.08
similarity-dark: 100
strict-dark: 0.06
drift-dark: 0.08
agent-review: pass
commit: "ba85b81"
story: "stories/components/Lists.stories.ts → DiffableDataSource"
updatedAt: 2026-12-01T09:09:18.000Z
---
# UICollectionViewDiffableDataSource + NSDiffableDataSourceSnapshot (reconfigureItems

UICollectionViewDiffableDataSource + NSDiffableDataSourceSnapshot (reconfigureItems, reorderingHandlers). Data source, snapshots (append / insert / move / delete, `reconfigureItems`, `reloadItems`), ID-keyed apply that keeps the cells of unchanged items, `reorderingHandlers`. Differences don't an...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/031-uicollectionviewdiffabledatasource-nsdif/swift.png) | ![Web](evidence/031-uicollectionviewdiffabledatasource-nsdif/web.png) | ![Diff](evidence/031-uicollectionviewdiffabledatasource-nsdif/diff.png) |
| ![UIKit dark](evidence/031-uicollectionviewdiffabledatasource-nsdif/swift-dark.png) | ![Web dark](evidence/031-uicollectionviewdiffabledatasource-nsdif/web-dark.png) | ![Diff dark](evidence/031-uicollectionviewdiffabledatasource-nsdif/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture list-inset-grouped. Kit class: src/components/organisms/diffable-data-source.ts:268.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 90.91% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T20:22:03.000Z): Re-framed the evidence: the old pair was the probe fixture list-inset-grouped with the web shot missing its 16 pt clip pad (shifted 48 px). Now UIKit `probe-out/phone/snapshots/list-inset-grouped-{light,dark}` vs the WebKit capture padded by the fixture's clipPad [16,0,4,0] pt, same size 1266x1356. Opened UIKit, Web and Diff: header, four rows, star, chevrons, checkmark, footer all coincide. Result 100.00% light and dark, strict diff (any channel >24) 0.06% both. No kit change was needed; the diffable data source is non-visual (snapshots, apply, reconfigure, reorder), so this card's pixels are owned by the list cell and layout files. Story: stories/components/Lists.stories.ts DiffableDataSource. Checks: typecheck, projects:test (75 pass), projects:check-css pass.
- **claude** (2026-11-30T20:22:46.000Z): Coordinator review: opened UIKit and Web light pair at full size, identical (only 1 px glyph fringes); score 100.00% / 100.00%, strict diff 0.06%. Moved to Done under the standing auto-Done rule; approved-by left empty.
