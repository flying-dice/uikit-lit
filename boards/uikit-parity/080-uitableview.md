---
column: done
labels: [beyond-app]
kit: "src/components/organisms/table-view.ts"
story: "stories/components/Tables.stories.ts → Plain, Grouped, InsetGrouped"
updatedAt: 2026-12-01T09:33:35.000Z
swift-image: "boards/uikit-parity/evidence/080-uitableview/swift.png"
web-image: "boards/uikit-parity/evidence/080-uitableview/web.png"
similarity: 99.95
strict: 0.07
drift: 0.08
similarity-dark: 99.95
strict-dark: 0.07
drift-dark: 0.08
agent-review: pass
---
# UITableView

Scrolling table of rows in a single column, UIKit's classic list.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T23:48:00.000Z): Built `UITableView` (`<ui-table-view>`) in src/components/organisms/table-view.ts as a thin dataSource/delegate adapter over `UICollectionView`'s list layout (plain / grouped / insetGrouped), so rows, separators, 44 pt metrics, section backgrounds, headers/footers and swipe actions are the already pixel-matched list machinery. API: register/dequeueReusableCell, reloadData, reloadRows, cellForRow, indexPath(for:), selectRow/deselectRow, scrollToRow, indexPathsForVisibleRows/SelectedRows, separatorStyle, isEditing, delegate willSelect/didSelect/didDeselect and swipe-action providers; row bookkeeping in src/foundation/table-model.ts (tests in test/scroll-table.test.ts). Checked in WebKit: 2 sections x 3 rows render at 44 pt with chevrons and separators, tap fires didSelectRowAt, selectRow does not call the delegate. Not scored: no UITableView Swift probe exists and none was added (the Swift probe target is out of scope here), so there is no UIKit swift.png and no PNG similarity; the list fixtures it renders through are the nearest measured proof. Not modelled: heightForRowAt/estimatedRowHeight, section index titles, prefetching, editing-style commit callbacks. Worktree: main checkout (uncommitted). Checks: npm run typecheck, npm test, projects:test (75 pass), projects:check-css pass.

- **claude** (2026-12-01T00:14:49.000Z): First UIKit evidence. Added a `table` probe kind (probe/Sources/Probe.swift: real UITableView with UITableViewCell(style:), defaultContentConfiguration, accessoryType; PROBE_ONLY=<id prefixes> runs a fixture subset) and fixtures table-plain, table-grouped, table-inset-grouped (header+footer, 2 sections) in harness/fixtures.json, with the web `table` kind in harness/web/render.ts (phone and pad; the new snapshots were merged into probe-out without touching existing ones, which stay byte-identical). Evidence pair = the three style fixtures side by side, component only (16 pt probe margin cropped), same size, WebKit. First score 97.58% light / 86.95% dark: colours and rows matched, the whole layout was offset. Cause (measured from row separators): UITableView puts the first titled grouped/insetGrouped section 16.7 pt lower than a list, adds 1.5 pt above footer text and about 1.6 pt between a footer and the next header, plain tables 2 pt above the first header, and rows run 44.33 pt where list rows are 44. Fixed in table-view.ts styles only (CSS on ui-list-section parts and a row min-height token on the cell). Now 99.59% light / 99.59% dark, strict (any channel >24) 0.72% / 0.73%: below the 99.9% target. What is left, from the diff: header and value text 0.3 to 0.5 pt off vertically, and in UITableView the value1 detail text and the disclosure chevron sit about 3 pt and 1.4 pt further right than in the list cell, and the detail-button (i) circle 1 to 2 px off. Those are cell-internal (list cell files, Done-pixel-matched), not changed here. Not modelled: heightForRowAt/estimatedRowHeight (UIKit evidence shows only the fixed 44 pt default, nothing to compare). Pad fixtures exist (similar offsets, fixed by the same CSS). Worktree: main checkout (uncommitted). Checks: typecheck, projects:test (75 pass), projects:check-css pass.
- **claude** (2026-12-01T00:55:16.000Z): To Human Review (slightly off, agent review pass after opening UIKit | Web | Diff, light and dark; typecheck, projects:test, check-css green; first UIKit table probe fixtures table-plain/grouped/inset-grouped/cell-styles/accessories added, phone and pad). Off: in UITableView the value1 detail text and disclosure chevron sit about 3 pt and 1.4 pt further right than UIKit's, the detail-button circle is 1-2 px off, and some section-2 separators are 1 px off; these live in the Done list-cell files, left alone. Added the swift-image and web-image fields so score.mjs records the similarity.
- **claude** (2026-12-01T10:12:00.000Z): Table-only fixes in src/components/organisms/table-view.ts (UITableViewCell.static styles + table CSS; list cell files untouched, so list fixtures did not move): a table row's disclosure/detail accessory ends 2 pt closer to the edge and the value text sits 1.67 pt closer to it (value1 Value and chevron now land on UIKit's pixels; checkmark excluded, it was already right; no-accessory rows excluded); header text sits 1 pt higher in its box than a list's (1.17 pt for later grouped headers, 1.33 pt plain at 3x / 0.75 pt at 2x since UIKit snaps to pixels; not under a large title) with the box's height unchanged; plain footer padding 0.8 -> 1.13 px and later plain header padding 3.7 -> 3.37 px (section-2 separators and rows were 1 px low). Looked at UIKit/Web/Diff light and dark: only 1 px fringes on the last row remain. Score 99.59 -> 99.95 / 99.95 dark, strict 0.72 -> 0.07 / 0.07, drift 0.08 / 0.08. Regression: full compare (294 pairs, 0 errors) vs f6-report: no fixture rises > 0.05; table-plain phone -0.59, table-grouped/inset/accessories -0.12 to -0.19. Note: harness/capture-web.ts now defaults to a production bundle whose footer font differs from the dev server's (footers rendered narrower: 99.3% scores); I captured with --dev. typecheck, projects:test (75 pass), projects:check-css pass. Worktree: main checkout, uncommitted.
- **claude** (2026-12-01T10:13:12.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark): rows, headers, footers, value text, chevrons and detail buttons line up; remaining diff is 1 px glyph fringes (plain table section-2 separators still 1 px on one device). Meets the Done bar: similarity 99.95% / 99.95%, strict 0.07% / 0.07%, drift 0.08% / 0.08%. Moved to Done; approved-by left empty.
