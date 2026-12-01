---
column: done
labels: [beyond-app]
kit: "src/components/templates/table-view-controller.ts"
swift-image: "boards/uikit-parity/evidence/082-uitableviewcontroller/swift.png"
web-image: "boards/uikit-parity/evidence/082-uitableviewcontroller/web.png"
similarity: 99.98
strict: 0.13
drift: 0.15
similarity-dark: 99.98
strict-dark: 0.13
drift-dark: 0.16
agent-review: pass
story: "stories/components/Tables.stories.ts → TableViewControllerStory"
updatedAt: 2026-12-01T09:35:59.000Z
---
# UITableViewController

View controller that manages a UITableView.

| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/082-uitableviewcontroller/swift.png) | ![Web](evidence/082-uitableviewcontroller/web.png) | ![Diff](evidence/082-uitableviewcontroller/diff.png) |
| ![UIKit dark](evidence/082-uitableviewcontroller/swift-dark.png) | ![Web dark](evidence/082-uitableviewcontroller/web-dark.png) | ![Diff dark](evidence/082-uitableviewcontroller/diff-dark.png) |

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T23:48:00.000Z): Built `UITableViewController` (`<ui-table-view-controller>`) in src/components/templates/table-view-controller.ts: a UIViewController whose tableView is created in the constructor, attached in viewDidLoad, scrolls in the controller's scroller (scrolls=false) so bars and large title follow it, background follows the style (systemBackground / systemGroupedBackground), clearsSelectionOnViewWillAppear (default true) deselects on viewWillAppear. Typechecks; story renders it in a navigation controller. Not scored: behaviour/template card with no probe fixture, so no PNG similarity. Not modelled: refreshControl. Worktree: main checkout (uncommitted). Checks: npm run typecheck, npm test, projects:test (75 pass), projects:check-css pass.

- **claude** (2026-12-01T03:26:37.000Z): UIKit evidence obtained: UITableViewController (insetGrouped and plain, large-title UINavigationController, 5 rows) embedded in the probe window, drawHierarchy snapshot, light and dark (fixtures table-vc-inset-grouped, table-vc-plain). First score 98.95/87.25: the kit put the first grouped header 17.7 pt lower than UIKit and a header-less section after a footer 5.3 pt lower. Cause: UITableView's standalone 16.7 pt top padding and the list's 17.67 pt after-footer gap do not apply under a large title / in a table. Fix in src/components/organisms/table-view.ts (first grouped header under a large title: no top padding and -0.67 pt; header-less section after a footer: -5.33 pt). Result: inset-grouped 99.92 light / 99.92 dark, strict 0.24/0.25 percent. The plain pair (extra files plain-*.png in the evidence folder) is 99.56 both; its header text sits 1 pt low and rows 1 px off, not fixed. Images opened (UIKit, Web, Diff, both appearances). Regression: full WebKit capture and compare of all 134 fixtures (268 light/dark pairs) vs the f4 summary, zero capture errors after retries, no pair rose more than 0.05 pts. typecheck, npm test, projects:test (75 pass) and projects:check-css pass. Probe fixtures added in probe/Sources/Probe.swift and harness/fixtures.json (kinds tableViewController, collectionViewController, colorPickerController, fontPickerController), web side in harness/web/render.ts. Uncommitted in the main checkout.
- **claude** (2026-12-01T03:27:45.000Z): To Human Review (slightly off, agent review pass; typecheck, npm test, projects:test, check-css green; full 268-pair compare: no rise over 0.05). 99.92% / 99.92% (insetGrouped, large title), strict 0.24%; plain style 99.56%. Off: the value1 'Value' text and chevron sit about 3 pt / 1.4 pt right of UIKit's (list-cell files), header/value text 0.3-0.5 pt off. Fixed under a large title: first grouped header was 17.7 pt low, header-less section after a footer 5.3 pt low.
- **claude** (2026-12-01T10:12:00.000Z): Re-measured with the table-view.ts fixes of cards 080/081 (evidence regenerated from the same table-vc-inset-grouped fixture, padded back by clipPad). The header text shift is not applied under a large title (applying it there pushed rows 1-2 px low and scored 99.63): with it scoped out the pair is 99.98 / 99.98 dark, strict 0.24 -> 0.13 / 0.13, drift 0.28 -> 0.15 / 0.16. Regression: as card 080. Worktree: main checkout, uncommitted.
- **claude** (2026-12-01T10:13:12.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark): rows, headers, footers, value text, chevrons and detail buttons line up; remaining diff is 1 px glyph fringes (plain table section-2 separators still 1 px on one device). Meets the Done bar: similarity 99.98% / 99.98%, strict 0.13% / 0.13%, drift 0.15% / 0.16%. Moved to Done; approved-by left empty.
