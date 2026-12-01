---
column: human-review
labels: [beyond-app]
kit: "src/components/organisms/table-view.ts"
story: "stories/components/Tables.stories.ts → TableViewCell"
updatedAt: 2026-12-01T00:54:58.000Z
swift-image: "boards/uikit-parity/evidence/081-uitableviewcell/swift.png"
web-image: "boards/uikit-parity/evidence/081-uitableviewcell/web.png"
similarity: 99.89
similarity-dark: 99.88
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
