---
column: done
labels: [collections]
kit: "src/components/molecules/collection-view-list-cell.ts"
targets: "probe: list-accessories; states: backlog, pages"
swift-image: "boards/uikit-parity/evidence/040-uicollectionviewlistcell-accessories-ind/swift.png"
web-image: "boards/uikit-parity/evidence/040-uicollectionviewlistcell-accessories-ind/web.png"
similarity: 100
strict: 0.09
drift: 0.13
similarity-dark: 100
strict-dark: 0.09
drift-dark: 0.13
agent-review: pass
commit: "ba85b81"
story: "stories/components/Lists.stories.ts → DiffableDataSource"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UICollectionViewListCell accessories, indentationLevel

UICollectionViewListCell accessories, indentationLevel. Present with UIKit semantics.


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/040-uicollectionviewlistcell-accessories-ind/swift.png) | ![Web](evidence/040-uicollectionviewlistcell-accessories-ind/web.png) | ![Diff](evidence/040-uicollectionviewlistcell-accessories-ind/diff.png) |
| ![UIKit dark](evidence/040-uicollectionviewlistcell-accessories-ind/swift-dark.png) | ![Web dark](evidence/040-uicollectionviewlistcell-accessories-ind/web-dark.png) | ![Diff dark](evidence/040-uicollectionviewlistcell-accessories-ind/diff-dark.png) |


## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture list-accessories. Kit class: src/components/molecules/collection-view-list-cell.ts:35.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 91.97% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T20:45:36.000Z): 91.97 -> 100.00 light / 100.00 dark, strict 0.095% / 0.091%. The old pair was the list-accessories probe without the fixture's 16 pt clip pad (48 px shift). Rebuilt from probe-out/phone/snapshots/list-accessories-* against the WebKit capture padded by the fixture clipPad [16,0,4,0] pt, 1266x576. Opened UIKit, Web, Diff: only AA fringes on the info glyph and chevron. No kit change needed for this fixture; shared fixes made this session (last-row separator selector, reorder region, reorder glyph) did not move it.
- **claude** (2026-11-30T20:46:34.000Z): Coordinator review: re-scored 100.00% / 100.00% (probe list-accessories, strict 0.09%); opened the dark UIKit and Web pair, identical. Moved to Done under the standing auto-Done rule; approved-by left empty.
- **claude** (2026-12-01T18:09:38.000Z): Separator of a self-sizing Auto Layout cell (branch `skills-adoption`): a cell whose contentView content is pinned with constraints and grows past 44 pt (a VOS Skills property whose value wraps to four lines) kept its separator at 44 pt, through the text: Auto Layout grows the host by min-height, which the slide's `height: 100%` cannot follow. The auto-layout host is now a flex column and the slide a growing flex item, so the background and separator span the whole cell. Checked in WebKit: separator at the cell foot for 44, 103 and 44 pt rows. Cells without constraints are untouched.
