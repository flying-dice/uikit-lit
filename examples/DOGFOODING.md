# Dogfooding log

What building real apps with uikit-lit turned up: the simulator's built-in apps (`examples/simulator`) and the
Projects app, which is built twice: native UIKit in `examples/projects/uikit` and uikit-lit in `examples/projects/web`.
Each entry gives the UIKit API a developer reached for, what the kit had, and what changed.

## Fixed in the kit

| # | UIKit habit | Kit before | Now |
|---|---|---|---|
| 1 | Build a screen in `viewDidLoad()` | No view-controller lifecycle | `UIViewController.viewDidLoad()` runs once on first connect |
| 2 | `navigationController?.pushViewController(…)` | Had to find the container with `closest()` | `navigationController`, `splitViewController`, `tabBarController` accessors |
| 3 | `splitViewController?.showDetailViewController(vc)` | Missing | Pushes onto the primary stack when collapsed; replaces the secondary column otherwise |
| 4 | `content.imageProperties.cornerRadius = 7` (Settings-style icons) | List cells didn't pass image properties through | `image-corner-radius`, `image-maximum-size`, `image-reserved-width` on cells |
| 5 | Single selection by default (`allowsMultipleSelection = false`) | Every tapped cell stayed selected | Collection view deselects the others; `selectedCells`, `deselectItem()` |
| 6 | Navigation push animates | `springEasing()` produced `-Infinity` for overdamped springs, so `animate()` threw and pushes didn't animate. The push spring (3/1000/500) would also have taken 3.4 s to settle | Overdamped springs solved as two exponentials; push spring is critically damped with a 0.35 s response (EST until probed) |
| 7 | `viewWillAppear` / `viewDidAppear` (refresh data, clear selection on return) | No appearance callbacks | All four, called by `UINavigationController` around push, pop and `setViewControllers` (tab bar and split view controllers don't call them yet) |
| 8 | `present(nav, animated:)` with `sheetPresentationController.detents`, `isModalInPresentation` | Presented views existed, but nothing connected them to view controllers | `present()` / `dismiss()`, `modalPresentationStyle`, `sheetPresentationController`, `popoverPresentationController`, `presentedViewController` / `presentingViewController`; sheets report `didAttemptToDismiss` |
| 9 | A sheet's navigation bar starts at the sheet's top | Content inherited the window's safe area and status-bar offset (bar 56 pt too low) | Sheets and popovers reset safe areas for their content |
| 10 | `UITabGroup.managingNavigationController`, `sidebarActions`, `UITab(viewControllerProvider:)` | Groups only selected their first child | Managed groups show one stack (`[root, child]`); popping to the root reselects the group; provider-built tab content; sidebar action rows |
| 11 | `UICollectionViewDiffableDataSource`, `CellRegistration`, `defaultContentConfiguration()`, `UICellAccessory.disclosureIndicator()` | Cells were templates with attributes, a different shape from Swift | Snapshots, ID-keyed apply that keeps unchanged cells, `reconfigureItems` / `reloadItems`, registrations, `UIListContentConfiguration`, accessory factories, list layout configuration, `delegate.didSelectItemAt` |
| 12 | `trailingSwipeActionsConfigurationProvider` with `UIContextualAction` | Missing | Swipe to reveal, snap open, full swipe performs the first action, tap outside closes, completion handler |
| 13 | `contextMenuConfigurationForItemsAt` with a preview and `willPerformPreviewActionForMenuWith` | Menus could only be presented from buttons | Long-press and right-click on cells, preview card or sharp source over a blurred backdrop, commit with animator completions |
| 14 | `navigationItem.rightBarButtonItems = [editButtonItem, add]`, `setEditing(_:animated:)`, `toolbarItems` | Bar items were slotted children; no editing state | `UINavigationItem` facade over the controller's slots, `editButtonItem`, `isEditing` / `setEditing`, `setToolbarItems` |
| 15 | `UIBarButtonItem(systemItem: .add, primaryAction: UIAction { … })` | Create the element, then set properties; `UIAction` and `UIMenuAction` were separate types | `new UIBarButtonItem({ systemItem, primaryAction, menu })`, `UIBarButtonItem.flexibleSpace()`; `UIAction` is the one action class (`new UIAction({ title, image, handler })`) |
| 16 | `contentUnavailableConfiguration = .empty()` | Only a standalone view | `UIContentUnavailableConfiguration` (`.empty()`, `.search()`, button with style and primary action) on view controllers |
| 17 | `UIStackView` for custom cell content | Missing (would have needed app CSS) | `<ui-stack-view>` with axis, spacing, alignment, distribution, margins |
| 18 | `UITextView` for markdown descriptions and pages, `NSAttributedString` from a markdown renderer | Missing; rendering markdown would have needed app HTML and CSS | `<ui-text-view>` (editable plain text, self-sizing; read-only attributed text with links) and `NSAttributedString` / `NSParagraphStyle` |
| 19 | `UIDatePicker` (`.compact`, `.inline`) | Missing | `<ui-date-picker>` compact capsule with popover calendar, inline calendar, min / max dates |
| 20 | `undoManager.registerUndo(withTarget:handler:)`, ⌘Z | Missing | `UndoManager` per window, reached from every view and controller; grouping by event; named undo / redo; ⌘Z / ⇧⌘Z |
| 21 | `override var keyCommands`, the ⌘ HUD | Missing | `UIKeyCommand`, routed through the key window's responder chain (focus first, then visible controllers); holding ⌘ shows the HUD |
| 22 | `performPrimaryActionForItemAt`, `allowsSelection`, `UIDeferredMenuElement.uncached` | Missing | Primary action on tap; selection flags with UIKit's defaults (editing included); deferred menu elements resolved when a menu opens |
| 23 | `accessibilityLabel` / `Traits` / `CustomActions`, `UIAccessibility.post(.announcement)` | Components used ARIA internally; apps had no UIKit-named API | UIKit accessibility properties on every view, mapped to ARIA; custom actions as a keyboard-opened menu; announcements through a live region |
| 24 | `UICollectionViewCompositionalLayout(sectionProvider:)` with orthogonal paging (the board), `UICollectionViewCell` + `UIContentConfiguration`, `UIBackgroundConfiguration` | Only list layouts | Layout model (sizes, items, groups, sections, decoration background) rendered with CSS grid / flex / snap scrolling; generic subclassable cells with content and background configurations |
| 25 | `dragDelegate` / `dropDelegate` with `UIDragItem` and drop proposals; `reorderingHandlers` | Missing | In-app drag and drop across collection views: long-press lift (mouse: drag on move), preview copy, collapsing source, insertion gap, auto-scroll; reordering within a list through the data source |
| 26 | `UITabBarController.sidebar` delegate (item tint, context menus, visibility) and footer | Missing; context menus from shadow-DOM lists mounted outside the window | Sidebar API; `closestComposed` for every window lookup |
| 27 | `registerForTraitChanges`, `interactivePopGestureRecognizer.isEnabled`, child containment, `backgroundView`, `UIContentUnavailableView(configuration:)` | Missing, or the view took only a preset string | Added with UIKit names; child view controllers inherit the parent's bar insets |
| 28 | The Swift `RootTabBarController` (M1): `UITab` / `UITabGroup` / `UISearchTab` initializers, `selectedTab` as a tab, per-level `displayedViewControllersFor`, `compactTabIdentifiers`, `UITabSidebarItem` with `itemFor` / `update` / `reconfigureItem`, footer after the list, sidebar animator | Identifier-based selection, `[root, child]` stacks fixed by the kit, a simplified item hook, footer pinned to the bottom | The tab API rebuilt on the Swift object model; selection pill inset fixed against the probe (16 pt, was 32) and explicit image tints survive selection |
| 29 | `ProjectTile` (Swift): `UIGraphicsImageRenderer`, `UIBezierPath`, `UIImageAsset` variants, `UIColor.setFill()`; editor grids reading `NSCollectionLayoutSection.list(…).contentInsets` | Missing; `UIColor.systemBlue` untyped in TS (only `SystemColor`); list content took image strings only | Drawing records SVG; image views resolve asset variants per appearance; `UIColor` statics typed (`UIColor(white:alpha:)` is `UIColor.withWhite`); list content takes `UIImage` |
| 30 | Auto Layout in the Swift M1 cells (`ProjectSummaryCell`, `TextFieldCell`, `SymbolGridCell`, `ProjectPreviewCell`); `UIListContentView(configuration:)`, `UIProgressView(progressViewStyle:)` | No constraints at all; cells built with `createElement`, so an initializer adding subviews failed (custom-element rule); list content view's `configuration` was a style name | `NSLayoutConstraint` / anchors / guides with a built-in prioritised solver; `intrinsicContentSize`; cells built with `new`; registrations take the cell class; `configuration` takes the configuration object. A third-party solver (kiwi.js) was considered; adding the dependency needs the user's go-ahead |
| 31 | Swift M2 (in progress): `.popUpMenu` cells with single-selection menus, `insertSegment(action:at:animated:)`, `setToolbarHidden(_:animated:)` | The pop-up accessory only drew its title; segments were a fixed `items` list; no toolbar / bar hiding methods | Pop-up cells present their menu and report the change; the segment-editing API with UIAction segments; `setToolbarHidden` / `setNavigationBarHidden` |
| 32 | `UISearchController` (Swift Search and Labels Picker): `navigationItem.searchController`, `hidesSearchBarWhenScrolling`, `preferredSearchBarPlacement`, `scopeBarActivation`, `searchResultsUpdater`, `obscuresBackgroundDuringPresentation` | Only a search bar slotted under the navigation bar; field inset 8 pt | Search controller with activation, Cancel, scope bar, results updating, results controller and dimming, and the bar hiding on iPhone; the field lines up with the large title (16 pt) |
| 33 | Appearance callbacks on tab switches (the Swift `RecentViewController` applies store changes in `viewDidAppear`) | Tab switches and split detail replacement called none; stacks in hidden tabs "appeared" at creation | Tab bar controller forwards will / did disappear / appear in UIKit's order (old will-disappear, new load, new will-appear, old did-disappear, new did-appear); navigation controllers forward to their top controller; split detail replacement calls them too |
| 34 | Pages tree (M4, ahead of the Swift build): `NSDiffableDataSourceSectionSnapshot`, `sectionSnapshotHandlers` | Outline cells toggled on any row tap and selected too; no hierarchical snapshots | Section snapshots with expansion, indentation by level, lazy children; chevron / arrow keys toggle, rows select, header-style rows toggle |
| 35 | Last partial catalog rows: readable-content insets, fonts on arbitrary content, `UIBarButtonItem(primaryAction:menu:)` | No `contentInsetsReference` / `readableContentGuide`; `monospacedDigitSystemFont` was a plain system font and views took font names only; tap ran the action and opened the menu | `contentInsetsReference` and `readableContentGuide` (672 pt scaled with Dynamic Type); tabular digits and `UIFont` on every text view; tap performs, long press shows the menu |
| 36 | Swift M2 / M3 (backlog, issue editor, board): `visibleItemsInvalidationHandler`, `scrollToItem`, `effectiveContentSize`; `updateConfiguration(using:)` with traits in the state; `itemsForAddingTo`, drop enter / exit, preview parameters; responder actions (`undo:` / `redo:`, `canPerformAction`, screens becoming first responder); `accessibilityContainerType`; pop-up accessory shows only chevrons | All missing; orthogonal insets clipped neighbours; item insets and full-height groups ignored; the drag preview lost property-set content; `scrolls = false` in code didn't apply (attribute only), so a full-screen board grew without bound | Added with UIKit names; the lifted preview is the cell itself; ⌘Z goes to the first responder that can perform `undo`; `scrolls` reflects; non-scrolling controllers give content a definite height; Auto Layout self-sizes with min-height so stretched cells fill |

## Open gaps

- **Symbols**: the kit bundles 54 stand-in glyphs. Apps need a symbol provider for everything else. The simulator
  registers Lucide icons (ISC) under SF Symbol names through `UIImage.registerSymbolProvider()`, and that API worked
  as intended.
- **Subtitle cell with a large leading image** (the Settings account row): there's no way to size a symbol image
  beyond the default.

## Developer-experience notes

- View controllers are classes with constructor-injected dependencies (`new GeneralViewController(system)`), as in
  UIKit. Each subclass also needs a custom-element name: `define('settings-general-view-controller', …)`.
- Content is a lit template rendered into the controller's light DOM. Re-rendering after a state change plays the role
  of applying a new diffable snapshot.
- Delegates are plain objects: `collectionView.delegate = { didSelectItemAt: (cv, indexPath) => … }`. Method names
  follow the Swift selector after the collection-view argument. Swift argument labels become option objects:
  `snapshot.insertItems(ids, { beforeItem })`.
- Value-type configurations (`UIListContentConfiguration`) are copied on assignment, so the Swift pattern of mutating
  then reassigning carries over unchanged.
- Events replace delegates for controls: `@didSelectItem` on a cell where UIKit has `collectionView(_:didSelectItemAt:)`, and
  `@valueChanged` on controls where UIKit uses target–action.
