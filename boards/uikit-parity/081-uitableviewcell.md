---
column: done
labels: [beyond-app]
kit: "src/components/organisms/table-view.ts"
story: "stories/components/Tables.stories.ts → TableViewCell"
updatedAt: 2026-12-01T09:35:05.000Z
swift-image: "boards/uikit-parity/evidence/081-uitableviewcell/swift.png"
web-image: "boards/uikit-parity/evidence/081-uitableviewcell/web.png"
similarity: 99.99
strict: 0.28
drift: 0.34
similarity-dark: 99.99
strict-dark: 0.28
drift-dark: 0.34
agent-review: pass
---
# UITableViewCell

The row view a UITableView displays.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T23:48:00.000Z): Built `UITableViewCell` (`<ui-table-view-cell>`, a UICollectionViewListCell subclass) in src/components/organisms/table-view.ts: accessoryType (none, disclosureIndicator, detailDisclosureButton, checkmark, detailButton) mapped to the measured list accessories, cellStyle (default/subtitle/value1/value2) driving defaultContentConfiguration(), reuseIdentifier, prepareForReuse(). Verified in WebKit (44 pt row, disclosure chevron). Not scored: no UITableViewCell Swift probe, so no UIKit image or similarity. Not modelled: selectionStyle, value2's distinct layout (uses the value cell), textLabel/detailTextLabel (deprecated in UIKit; use contentConfiguration). Worktree: main checkout (uncommitted). Checks: npm run typecheck, npm test, projects:test (75 pass), projects:check-css pass.

- **claude** (2026-12-01T00:14:49.000Z): First UIKit evidence. Fixtures table-cell-styles (default, subtitle, value1, value2) and table-accessories (disclosureIndicator, detailDisclosureButton, checkmark, detailButton) in a real UITableView, phone and pad, light and dark; pair = both fixtures side by side, component only. Finding: in UIKit defaultContentConfiguration() for value2 gives the same layout as value1 (the kit's mapping to valueCell was right), so no distinct value2 layout is needed. Same table row-pitch fix as card 080 (rows 44.33 pt). Score 99.89% light / 99.88% dark (was 99.15 / 98.77 before the fix), strict 0.43% / 0.43%: just under the 99.9% target. Remaining diff: the detail-disclosure (i) circle and chevrons sit 1 to 3 px off horizontally from UIKit's table accessory margins, and the value1 detail text is about 1 px off; these are cell-accessory internals (list cell files), left alone. selectionStyle and textLabel/detailTextLabel are not visible in these still images and are not modelled. Worktree: main checkout (uncommitted).
- **claude** (2026-12-01T00:55:17.000Z): To Human Review (slightly off, agent review pass after opening UIKit | Web | Diff, light and dark; typecheck, projects:test, check-css green; first UIKit table probe fixtures table-plain/grouped/inset-grouped/cell-styles/accessories added, phone and pad). Off: in UITableView the value1 detail text and disclosure chevron sit about 3 pt and 1.4 pt further right than UIKit's, the detail-button circle is 1-2 px off, and some section-2 separators are 1 px off; these live in the Done list-cell files, left alone. Added the swift-image and web-image fields so score.mjs records the similarity.
- **claude** (2026-12-01T10:12:00.000Z): Same table-only fixes as card 080 (table-view.ts), plus: a detail button sits 1.67 pt closer to the disclosure chevron than in a list (gap 5.5 px), a lone detail button 1 pt further in, and the table now paints its own background (systemBackground / systemGroupedBackground) over its whole frame (the web fixture ended at the last row; in light the gap against UIKit's grouped background was 17.8% drift). Looked at the images: value1 Detail, chevron, (i) circles and checkmark are on UIKit's pixels; the last row's text is 1 px off (44.33 pt row pitch rounding). Score 99.89 -> 99.99 / 99.99 dark, strict 0.43 -> 0.28 / 0.28, drift 17.86 -> 0.34 light, 0.34 dark. Regression: as card 080 (no rise > 0.05 over 294 pairs). Worktree: main checkout, uncommitted.
- **claude** (2026-12-01T10:13:12.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark): rows, headers, footers, value text, chevrons and detail buttons line up; remaining diff is 1 px glyph fringes (plain table section-2 separators still 1 px on one device). Meets the Done bar: similarity 99.99% / 99.99%, strict 0.28% / 0.28%, drift 0.34% / 0.34%. Moved to Done; approved-by left empty.
