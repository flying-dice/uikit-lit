---
column: done
labels: [collections]
kit: "src/components/molecules/collection-view-cell.ts"
story: "stories/components/Lists.stories.ts → CustomCellConfiguration"
targets: "probe: none; states: board, board-in-progress"
swift-image: "boards/uikit-parity/evidence/044-uicollectionviewcell-custom-uicontentcon/swift.png"
web-image: "boards/uikit-parity/evidence/044-uicollectionviewcell-custom-uicontentcon/web.png"
similarity: 99.98
similarity-dark: 99.98
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-11-30T21:37:12.000Z
---
# UICollectionViewCell + custom UIContentConfiguration

UICollectionViewCell + custom UIContentConfiguration. `<ui-collection-view-cell>` (subclassable) with `contentConfiguration` (`UIContentConfiguration.makeContentView()` → `UIContentView`, reused per configuration type) or subviews in `contentView`; tap selection and context menus. `UICellConfigur...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/044-uicollectionviewcell-custom-uicontentcon/swift.png) | ![Web](evidence/044-uicollectionviewcell-custom-uicontentcon/web.png) | ![Diff](evidence/044-uicollectionviewcell-custom-uicontentcon/diff.png) |
| ![UIKit dark](evidence/044-uicollectionviewcell-custom-uicontentcon/swift-dark.png) | ![Web dark](evidence/044-uicollectionviewcell-custom-uicontentcon/web-dark.png) | ![Diff dark](evidence/044-uicollectionviewcell-custom-uicontentcon/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state board. Kit class: src/components/molecules/collection-view-cell.ts:80.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.97% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T21:37:52.000Z): Evidence is now a WebKit aligned crop (y 440-1620 px) of app state board, iPhone: light 99.98 / dark 99.98, strict 0.507% / 0.495% (was 98.97 from a misframed Chrome shot). Images opened: card geometry, text, tags, avatars and priority marks line up; only glyph AA differs. No kit change; story CustomCellConfiguration added. Checks: typecheck, projects:test, projects:check-css pass.
- **claude** (2026-11-30T21:38:21.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark): geometry, text, tags, avatars and priority marks match, diff is glyph fringes only; 99.98% / 99.98%. Moved to Done under the standing auto-Done rule; approved-by left empty.
