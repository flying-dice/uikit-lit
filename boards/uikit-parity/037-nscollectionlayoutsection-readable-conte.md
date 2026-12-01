---
column: done
labels: [collections]
kit: "src/components/organisms/compositional-layout.ts"
targets: "probe: list-width-375, list-width-414; states: board, board-in-progress, project-editor-new"
swift-image: "boards/uikit-parity/evidence/037-nscollectionlayoutsection-readable-conte/swift.png"
web-image: "boards/uikit-parity/evidence/037-nscollectionlayoutsection-readable-conte/web.png"
similarity: 100
strict: 0.06
drift: 0.08
similarity-dark: 100
strict-dark: 0.06
drift-dark: 0.08
agent-review: pass
story: "stories/components/Lists.stories.ts"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# NSCollectionLayoutSection readable-content insets

NSCollectionLayoutSection readable-content insets, interGroupSpacing, orthogonal scrolling. `orthogonalScrollingBehavior` (continuous, paging, groupPaging, groupPagingCentered with snap), `interGroupSpacing`, `contentInsets`, `contentInsetsReference` on list and compositional sections (`layoutMar...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/037-nscollectionlayoutsection-readable-conte/swift.png) | ![Web](evidence/037-nscollectionlayoutsection-readable-conte/web.png) | ![Diff](evidence/037-nscollectionlayoutsection-readable-conte/diff.png) |
| ![UIKit dark](evidence/037-nscollectionlayoutsection-readable-conte/swift-dark.png) | ![Web dark](evidence/037-nscollectionlayoutsection-readable-conte/web-dark.png) | ![Diff dark](evidence/037-nscollectionlayoutsection-readable-conte/diff-dark.png) |


## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture list-width-375. Kit class: src/components/organisms/compositional-layout.ts:89.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 91.2% (Close ≥ 95, Tight ≥ 99).
- **claude-worker** (2026-11-30T20:33:00.000Z): Same framing cause (91.2%): re-framed from probe list-width-375 with clipPad restored. Result 100.00 / 100.00, strict 0.06 / 0.06 percent. No kit change. The orthogonal and readable-content side is shown by the board state (card 038). Story: Lists.stories.ts CompositionalSections.
- **claude** (2026-11-30T20:32:37.000Z): Coordinator review: re-scored 100.00% / 100.00% (probe list-width fixture, strict 0.06%), same layout as the checked 031/035 pairs; framing error was the cause of the old score. Moved to Done under the standing auto-Done rule; approved-by left empty.
