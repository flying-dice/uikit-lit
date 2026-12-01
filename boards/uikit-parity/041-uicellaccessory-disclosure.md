---
column: done
labels: [collections]
kit: "src/components/molecules/cell-accessory.ts"
targets: "probe: list-accessories; states: settings, backlog-selection, labels-picker"
swift-image: "boards/uikit-parity/evidence/041-uicellaccessory-disclosure/swift.png"
web-image: "boards/uikit-parity/evidence/041-uicellaccessory-disclosure/web.png"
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
# UICellAccessory disclosure

UICellAccessory disclosure, outline, delete, multiselect, checkmark, label, detail, popUpMenu, customView. `UICellAccessory.disclosureIndicator()`, `.label(text)`, `.popUpMenu(menu)`, … factories. Interactions are separate rows (reorder, delete-when-editing). `.popUpMenu(menu, { selectedElementDi...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/041-uicellaccessory-disclosure/swift.png) | ![Web](evidence/041-uicellaccessory-disclosure/web.png) | ![Diff](evidence/041-uicellaccessory-disclosure/diff.png) |
| ![UIKit dark](evidence/041-uicellaccessory-disclosure/swift-dark.png) | ![Web dark](evidence/041-uicellaccessory-disclosure/web-dark.png) | ![Diff dark](evidence/041-uicellaccessory-disclosure/diff-dark.png) |


## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture list-accessories. Kit class: src/components/molecules/cell-accessory.ts:43.
- **claude** (2026-11-30T12:30:00.000Z): Moved close → built: the PNG diff is now the only parity check, and this card's light similarity is 91.97% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T20:45:36.000Z): 91.97 -> 100.00 light / 100.00 dark, strict 0.095% / 0.091%. Same pair as 040 (list-accessories probe, clip pad restored). Accessory glyphs (detail, disclosure chevron) match; the reorder accessory is not in this fixture, it was checked on 042 (glyph 22 pt, divider at UIKit's pixel).
- **claude** (2026-11-30T20:46:34.000Z): Coordinator review: re-scored 100.00% / 100.00% (probe list-accessories, strict 0.09%); opened the dark UIKit and Web pair, identical. Moved to Done under the standing auto-Done rule; approved-by left empty.
