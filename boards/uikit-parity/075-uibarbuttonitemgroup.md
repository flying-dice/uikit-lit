---
column: done
labels: [bars-menus]
swift-image: "boards/uikit-parity/evidence/075-uibarbuttonitemgroup/swift.png"
web-image: "boards/uikit-parity/evidence/075-uibarbuttonitemgroup/web.png"
similarity: 100
strict: 0.1
drift: 0.15
similarity-dark: 100
strict-dark: 0.1
drift-dark: 0.15
agent-review: pass
story: "stories/components/NavigationExtras.stories.ts → BarButtonItemGroups"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIBarButtonItemGroup

Deferred by DESIGN.md §0 (CATALOG: Only for deferred centre items). Used in: PG

| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/075-uibarbuttonitemgroup/swift.png) | ![Web](evidence/075-uibarbuttonitemgroup/web.png) | ![Diff](evidence/075-uibarbuttonitemgroup/diff.png) |
| ![UIKit dark](evidence/075-uibarbuttonitemgroup/swift-dark.png) | ![Web dark](evidence/075-uibarbuttonitemgroup/web-dark.png) | ![Diff dark](evidence/075-uibarbuttonitemgroup/diff-dark.png) |


## Comments

- **claude** (2026-11-30T23:43:47.000Z): Claimed from Deferred to In Progress by the backlog worker. Searched src/, harness/, test/, stories/ first: nothing built. Plan: logic model in new kit files plus tests and a story.
- **claude** (2026-11-30T23:46:46.000Z): Built UIBarButtonItemGroup (fixedGroup, optionalGroup, movableGroup, representativeItem, isDisplayingRepresentativeItem), layoutBarItems (fixedSpace / flexibleSpace sharing) and layoutCenterGroups in src/foundation/bar-button-item-group.ts:1-70; UINavigationItem.centerItemGroups in src/components/templates/navigation-item.ts. Tests pass (flexible share, fixed width, collapse to representative, fixed never collapses). Not done: a shared group background (the glass capsule behind a group) has no UIKit probe, so no visual and no PNG score; toolbar.ts and bar-button-item.ts untouched. Story Components/Navigation extras.

- **claude** (2026-12-01T03:35:00.000Z): Built the visuals and measured them against UIKit (iOS 18.2 probe). Fixtures: nav-bar-groups (two fixed groups), nav-bar-groups-space (fixed group with a 24 pt fixedSpace), nav-bar-groups-overflow (optional group with a representative item + movable group), phone and pad; nav-bar-editor covers centre groups (card 073). Kit: UINavigationItem.leadingItemGroups / centerItemGroups / trailingItemGroups place each group's items and its hidden representativeItem in the bar slots; ui-navigation-bar.fitGroups collapses groups that do not fit to their representativeItem, last group first, fixed never, keeping at least 100 pt for the title; a title too long to centre now takes the room between the leading edge and the trailing items and truncates with an ellipsis, as UIKit does (nav-bar-groups-overflow phone: movable group collapses to ellipsis.circle, title "A Rather Long..."); in a navigation bar a fixed space replaces the 8 pt item gap instead of adding to it (the space fixture rose from 99.60 to 100.00); UIBarButtonItemGroup.optionalGroup takes a representativeItem. Evidence pair (phone, rows groups / groups-space / groups-overflow, 1302 x 1143): 100.00% light, 100.00% dark; strict 0.09 / 0.07 / 0.16 per fixture, pad the same (0.09 / 0.06 / 0.51). WHAT UIKIT CANNOT SHOW: the shared capsule background behind a group and groupWithFixedSpace are iOS 26 (Liquid Glass) APIs: the iOS 18 probe draws grouped items as plain items, so nothing shared is measurable; the kit follows iOS 18 and draws none. The kit has no customization UI for movable/optional groups (logic only). Regression: full compare 294 pairs, 0 capture errors, no fixture rose. typecheck, projects:test, projects:check-css and navigation-extras tests pass. Story Components/Navigation extras BarButtonItemGroups is a live editor bar (fixed + optional group, collapses on iPhone). Left in in-progress; uncommitted in the main checkout.
- **claude** (2026-12-01T03:35:28.000Z): Coordinator review: opened UIKit | Web | Diff sheet (phone nav-bar-groups, -space, -overflow; light and dark): items, fixed space and overflow representative item line up; 100.00% / 100.00%, strict 0.06-0.16%. Moved to Done under the standing auto-Done rule; approved-by left empty. Note: the shared group capsule and groupWithFixedSpace are iOS 26 Liquid Glass APIs; the iOS 18.2 probe draws grouped items plainly, so the kit draws no capsule and none was measured (an iOS 26.5 runtime is installed if it should become a separate target).
- **claude** (2026-12-01T18:09:50.000Z): Title room when items arrive late (branch `skills-adoption`): VOS Skills sets a detail screen's title, then its three trailing items (Copy, Edit, More); fitTitle() had already run with no trailing items measured, so the centred title stayed over the Copy button. The bar now refits the title whenever its leading or trailing item boxes change size (a ResizeObserver on .leading / .trailing), so it takes the room before the items as the nav-bar-groups-overflow probe shows. Checked in WebKit at a 350 pt column: "release-notes" moves to the leading edge clear of the items. Bars whose items are present at first render lay out as before.
- **claude** (2026-12-01T18:24:26.000Z): Disabled controls told as disabled (branch `skills-adoption`, card for the bar button item's isEnabled): UIControl set `aria-disabled=""` on a disabled control, which ARIA reads as false, so the VOS Skills sheet's unavailable Add and the editor's Save were announced (and tested) as enabled. A disabled control now carries aria-disabled="true" and an enabled one none. `npx tsx test/system.test.ts` passes.
- **claude** (2026-12-01T19:10:28.000Z): UIBarButtonItem(customView:) (branch `skills-adoption`): the VOS Skills editor mirrors a UIKit reference whose toolbar shows its counts in a label (`UIBarButtonItem(customView: footer)`); the kit had no customView, so that line could not be written. Added `customView` (init option and property): the view is shown in the item in place of a title or image, and the item is then not a button (no role, not focusable), so the view is read as itself. Behaviour only; bars without a custom view are unchanged.
