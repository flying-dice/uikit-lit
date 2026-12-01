---
column: done
labels: [beyond-app]
kit: "src/components/templates/table-view-controller.ts"
swift-image: "boards/uikit-parity/evidence/083-uicollectionviewcontroller/swift.png"
web-image: "boards/uikit-parity/evidence/083-uicollectionviewcontroller/web.png"
similarity: 100
strict: 0.01
drift: 0.02
similarity-dark: 100
strict-dark: 0.01
drift-dark: 0.02
agent-review: pass
story: "stories/components/Tables.stories.ts → CollectionViewControllerStory"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UICollectionViewController

View controller that manages a UICollectionView.

| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/083-uicollectionviewcontroller/swift.png) | ![Web](evidence/083-uicollectionviewcontroller/web.png) | ![Diff](evidence/083-uicollectionviewcontroller/diff.png) |
| ![UIKit dark](evidence/083-uicollectionviewcontroller/swift-dark.png) | ![Web dark](evidence/083-uicollectionviewcontroller/web-dark.png) | ![Diff dark](evidence/083-uicollectionviewcontroller/diff-dark.png) |

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T23:48:00.000Z): Built `UICollectionViewController` (`<ui-collection-view-controller>`) in src/components/templates/table-view-controller.ts: init({ collectionViewLayout }), collectionView / collectionViewLayout, view created in constructor and attached in viewDidLoad, scrolls in the controller's scroller, background by list appearance, clearsSelectionOnViewWillAppear. Typechecks; story renders it with a diffable data source. Not scored: no probe fixture, so no PNG similarity. Not modelled: installsStandardGestureForInteractiveMovement, useLayoutToLayoutNavigationTransitions. Worktree: main checkout (uncommitted). Checks: npm run typecheck, npm test, projects:test (75 pass), projects:check-css pass.

- **claude** (2026-12-01T03:26:37.000Z): UIKit evidence obtained: UICollectionViewController with a list layout (insetGrouped, 4 rows with disclosure indicators) in a large-title UINavigationController, light and dark (fixture collection-vc-list). Score 100.00 light and dark, strict 0.01 percent with no kit change; UIKit and Web images opened and visually identical. Regression: full WebKit capture and compare of all 134 fixtures (268 light/dark pairs) vs the f4 summary, zero capture errors after retries, no pair rose more than 0.05 pts. typecheck, npm test, projects:test (75 pass) and projects:check-css pass. Probe fixtures added in probe/Sources/Probe.swift and harness/fixtures.json (kinds tableViewController, collectionViewController, colorPickerController, fontPickerController), web side in harness/web/render.ts. Uncommitted in the main checkout.
- **claude** (2026-12-01T03:27:45.000Z): Coordinator review: opened UIKit | Web | Diff sheet (large-title list controller, light and dark): title, rows, separators and chevrons line up; diff is chevron fringes only; 100.00% / 100.00%, strict 0.01%. Moved to Done under the standing auto-Done rule; approved-by left empty.
