# Projects (UIKit reference build): notes

Programmatic UIKit, iOS 18.0 deployment target, built with Xcode 27.2 and run on the iOS 18.2 simulator runtime.

```sh
cd examples/projects/uikit
xcodegen generate
xcodebuild -project Projects.xcodeproj -scheme Projects -sdk iphonesimulator \
  -destination 'platform=iOS Simulator,name=Projects iPhone' -derivedDataPath build test
```

`-route "<steps>"` and `-resetStore YES` are development launch arguments (`App/LaunchRoute.swift`). They drive the
app into documented states for screenshots and UI tests through the same calls a tap makes.

## Milestones

| | Status |
|---|---|
| M0 store and seed | Done: `Store` (one JSON document in `Application Support/Projects/store.json`, atomic writes debounced by 0.5 s, flushed on background, one `Store.didChangeNotification` with a `StoreChange` of IDs), `Rank` (§2.8, with rebalance), undoable commands through `Store.perform(_:undoManager:_:)`, `SeedData` (§9, relative dates). Unit tests in `Tests/`. The markdown renderer arrived with M4. |
| M1 shell and navigation | Done: root tab bar (§3.1), Projects List, Project Home, Recent, Settings (People, Labels, Archived Projects), Project Editor sheet. UI tests in `UITests/` tap through the §3 paths. |
| M2 issues | Done: IssueRow, Backlog (reorder, quick add, swipes, context menus with previews, filter, multi-select edit mode with toolbar and tab-bar hiding), Issue Detail (pop-ups, compact date picker, plain-text description until the M4 renderer), Issue Editor (segmented controls, inline date, dirty protection), Labels Picker (popover ⇄ sheet, push in the editor). Store commands for every field, rank moves and batches. `IssueCommandTests` and `IssueUITests` cover create, edit, rank, status and delete with undo. |
| M3 board | Done: `BoardViewController` with the §4.9 compositional layout (compact paging `.groupPagingCentered` with a segmented title that tracks the centred column; three columns side by side in regular; 260 pt columns scrolling when three don't fit; 340 pt at accessibility sizes). `BoardColumnCell` hosts its own vertical collection view, and `IssueCardCell` carries the custom `IssueCardContentConfiguration` / `IssueCardContentView`. Cross-column drag and drop, plus the Status menu, VoiceOver custom actions and ⌥⌘← / ⌥⌘→. `BoardMoveTests` shows every route gives the same data. `BoardUITests` drags a card between columns on iPad and uses the menu route on iPhone. Edge auto-paging (cut line) is not built. |
| M4 pages | Done: `MarkdownRenderer` (the §4.14.4 subset, `MarkdownRendererTests` row by row), also used for issue descriptions and previews. `PagesViewController` is an outline (`NSDiffableDataSourceSectionSnapshot`) with Recent, expansion kept per project, swipes (New Child, Delete), the page menu with previews, and reorder and nest by drag. `PageViewController` swaps `PageReaderViewController` ⇄ `PageEditorViewController` (`transition(from:to:)`): breadcrumb, child pages, internal links through `LinkRouter`, edit in place with discard protection, and the iPad Pages popover. Also `MovePageViewController` and the New Page alert. `PageCommandTests` and `PageUITests` cover reorganising by drag and by menu, edits persisting across launches, and links navigating. |
| M5 search | Done: `SearchEngine` (AND over words, case- and diacritic-insensitive `localizedStandardRange(of:)`; tiers exact key › title prefix › title contains › label › description or body, then `updatedAt`; snippets; Go To for a typed key; active projects only). `SearchViewController` has a stacked search bar with All / Issues / Pages scopes, typing debounced by 150 ms, Recent Searches (8, deduplicated, `UserDefaults`), Go To, Issues (n) / Pages (n) capped at 20 with a Show All row, and "No Results" through `UIContentUnavailableConfiguration.search()`. Title matches are bold, and description and body matches show a snippet. ⌘F focuses the field from anywhere. Tokens and suggestions (cut line) are not built. `SearchEngineTests` and `SearchUITests` reach every §4.16 state. |

How undo works: `perform` diffs the document before and after a change. It registers an inverse that restores only the
entities the step touched, so a non-undoable change made in between (such as `lastViewedAt`) survives an undo. The
inverse runs through `perform` again, so redo needs no extra code.

## §10.1 SDK checks (iOS 18.0 SDK headers, iOS 18.2 runtime)

1. **Tab API.** `UITab`, `UITabGroup`, `UISearchTab`, `UITabBarController.mode = .tabSidebar`, `tabs`,
   `customizationIdentifier` and all five placements (`.default`, `.optional`, `.pinned`, `.sidebarOnly`, `.fixed`) exist
   as iOS 18.0 API. `.automatic` and `.movable` exist too.
   - `UISearchTab` takes no identifier. The system assigns `com.apple.UIKit.Search`, not `"search"`.
     `UISearchTab.identifier` only arrives in iOS 26.4.
   - **`.sidebarOnly` doesn't keep Settings out of the iPhone bottom tab bar.** It does keep it out of the iPad floating
     bar. `compactTabIdentifiers` (iOS 18.0) filters the compact bar to Projects · Recent · Search.
   - The sidebar lists the root tabs first, in array order (Recent, Search, Settings), then the Projects section, then
     **+ New Project** and the footer. §3.3 puts Search first and Settings last. Search can't move without changing the
     bottom-bar order, and Settings can't sit below the section without becoming a group.
2. **Managing navigation controller.** The group builds its stack from one view controller per level of the selected
   tree: `[ProjectsListViewController, ProjectHomeViewController]`. Selecting a project tab while the list is showing
   pushes Project Home with the standard animation and a "Projects" back button.
   `tabBarController(_:displayedViewControllersFor:proposedViewControllers:)` is called **once per level**, not with
   the whole stack. Returning `[]` for the group level while the sidebar shows makes Project Home the root, as §3.3 A
   wants, so there's no "minor deviation". The app adds the list back, or drops it again, on sidebar visibility and
   size-class changes, keeping the same instances. Updating the same `UITab` instances in place keeps their view
   controllers alive across store changes.
   - The iPad sidebar is **hidden** on first launch by default. The app sets `sidebar.isHidden = false` and remembers it
     in `UserDefaults` (§3.3, §2.9).
   - In portrait (13-inch), the sidebar is an overlay that dims the content and closes after a selection, which leaves
     the floating-bar layout (§3.3 B).
3. **Sidebar extras.** `UITabGroup.sidebarActions` renders **+ New Project** after the projects.
   `sidebar.footerContentConfiguration` exists and renders after the list, not pinned to the bottom. The item hook is
   `tabBarController(_:sidebar:update:)` in Swift (renamed from `updateItem:`). It runs only on state changes and
   `reconfigureItem(for:)`, so first display also needs `tabBarController(_:sidebar:itemFor:)` to tint the project
   symbols. The context-menu hook `tabBarController(_:sidebar:contextMenuConfigurationFor:)` exists.
4. **Tab bar hiding.** `setTabBarHidden(_:animated:)` and `isTabBarHidden` are iOS 18.0 API. They get exercised in M2.
5. **iOS 18 renames.** `UIListContentConfiguration.header()` / `.footer()` and `UIBackgroundConfiguration.listCell()`
   are iOS 18.0 API, and `groupedHeader()`, `groupedFooter()` and `listGroupedCell()` are deprecated in 18.0. The app
   uses the new names.
6. **Pop-up accessory.** `UICellAccessory.popUpMenu(_:displayed:options:selectedElementDidChangeHandler:)` is
   iOS 16.0 API. With a `.singleSelection` menu it shows **only the ⌃⌄ indicator**, not the selected title, and opens
   the menu from anywhere on the row. The current value goes in `valueCell()`'s secondary text, refreshed after each
   change. Issue Detail and the Issue Editor do that.
7. **Search suggestions.** `UISearchController.searchSuggestions` is iOS 16.0 API. M5 (tokens and suggestions are a cut
   line in §0).

Also found:
- **Large titles:** on iPadOS 18 with `.tabSidebar`, `largeTitleDisplayMode = .automatic` on a stack's root gives an
  inline title even with `prefersLargeTitles = true`. iPhone shows a large title. Tab roots (Recent, Search, Settings
  and Project Home, which is the root with the sidebar) use `.always` to keep the §4 large titles. Pushed screens keep
  `.automatic`.
- **⌘Z on iPad goes through the main menu.** iPadOS routes ⌘Z to the system Edit ▸ Undo command, which sends the
  standard `undo:` action to the first responder. A `UIKeyCommand` with a custom selector never fires, and with no
  first responder the action goes nowhere. The root implements `undo(_:)` / `redo(_:)` (plus ⌘Z / ⇧⌘Z key commands
  for iPhone), and every screen becomes first responder in `viewDidAppear`, so the chain is screen → navigation
  controller → root → window. That chain also carries the screens' own key commands (⌘N, ⌥⌘↑ and so on) and
  shake to undo.
- **Pages tree drag and drop.** With `reorderingHandlers` set, the collection view commits a local drop between rows
  as an interactive reorder through the diffable data source, and `performDrop` isn't called. When `canReorderItem`
  returned false outside edit mode, that commit threw. Changing the store inside `didReorder` re-entered `apply` and
  also threw. Now `canReorderItem` is always true for pages, and `didReorder` works out "sibling before the row below
  the gap" from the final visible order, then writes the move on the next run-loop turn. Drops onto the middle of a row
  (`.insertIntoDestinationIndexPath`) reach `performDrop` and nest the page.
- **XCUITest gestures with context menus.** From a long press, a downward drag scrolls the context menu that sits under
  the preview instead of lifting the row. Upward drags lift, so the drag tests drag upward. On the iPad simulator the
  synthesized drag stays on the source row once the menu appears, so the nest-by-drag test runs on iPhone. The
  between-rows drag test runs on both.
- **Search "No Results".** `UIContentUnavailableConfiguration.search()` gives the magnifying glass and "Check the
  spelling or try a new search."; the title is set to "No Results for “…”".
- **XCUITest drops ⌘ on the iPad simulator.** `typeKey("z", modifierFlags: .command)` arrives with empty modifier
  flags on the iPad (iOS 18.2 runtime, Xcode 27.2), but with ⌘ on the iPhone. The UI tests check ⌘Z / ⇧⌘Z on iPhone.
  On iPad, `-route "…,undo"` sends `undo:` to the first responder exactly as Edit ▸ Undo does. The chain handles it
  and the data comes back (checked with archive then undo).
- Only programmatic orientation is unavailable: iPad apps that support multitasking can't force orientation
  (`UISceneErrorDomain` 101), and this Xcode has no Simulator.app. The iPad screenshots are therefore portrait.

## Deviations from the spec

- `.always` instead of `.automatic` on tab roots (above).
- The sidebar order is the system's (above).
- Tab customization comes free with `customizationIdentifier` and the `.optional` and `.default` placements (sidebar
  **Edit**), although §0 defers it for parity.
- Until their milestones: New Page is present but disabled (M4), and pages in Recent get Open and Remove from Recent
  until the page menu (M4). Long-press drag reordering in the Projects list and the Backlog is wired through drag and
  drop delegates and `reorderingHandlers`, but XCUITest can't drive a reorder drag. Edit-mode reordering is the path
  available. Export Data copies the JSON to the pasteboard (§0 defers the share sheet).
- **M5 cut line:** search tokens and suggestions (`UISearchTextField.tokens`, `searchSuggestions`) aren't built.
  A typed issue key still offers Go To.
- **Cut by §0 in M4:** `titleMenuProvider` and `renameDelegate` (Rename… is an alert in the page's ⋯ menu), the iPad
  `.editor` style with centre undo, the formatting bar, Find in Page (`UIFindInteraction`), Share… (Copy as Markdown),
  Open in New Window, and spring loading (cut line).
- The markdown renderer has no cache: it's a pure function, fast at this data size, and issue-key links depend on
  live store state.
- The page tree's first expansion state (before the user toggles anything) expands the parents of recently viewed
  pages. That reproduces the §5.2.7 wireframe: Product Brief and Architecture open, Meeting Notes closed.
- **Cut by §0 in M2:** the formatting bar (plain markdown editing), Share… (the issue menu has **Copy as Markdown**
  instead), Open in New Window, the multi-item context menu, drag in from and out to other apps, and haptics.
- The board's keyboard moves (⌥⌘← / ⌥⌘→ / ⌥⌘↑ / ⌥⌘↓) follow the focused card. They can't be UI-tested here: XCUITest
  drops ⌘ on the iPad simulator. They call the same move functions as the VoiceOver custom actions.
- Backlog edit mode puts "3 Selected" in the navigation title (the Mail pattern), not in a toolbar label. The toolbar
  has no title area, and on iPhone four items plus a label don't fit.
- The Issue Editor's Project row (create outside a project) waits for the global ⌘N in M6. Every M2 entry point is
  inside a project.

## Awkward to mirror on the web

- `displayedViewControllersFor:proposedViewControllers:` per level, `sidebarVisibilityWillChange`, and the managing
  navigation controller's stack rebuilding. The kit's `UITabGroup` lacks `managingNavigationController` (CATALOG.md).
- Sidebar item hooks (`itemFor` + `update`), `sidebarActions`, `footerContentConfiguration` and
  `compactTabIdentifiers`.
- The Project Editor grids read the horizontal insets of an inset-grouped list section built for the same layout
  environment (`NSCollectionLayoutSection.list(using:layoutEnvironment:).contentInsets`), so their decoration
  background lines up with the cards. The kit needs that value.
- `UIImageAsset` with registered light, dark and high-contrast variants for the project tiles and avatars, so image
  views switch with appearance and nothing re-renders.
- `UIListContentView` used on its own in the Project Home summary cell.
- `UndoManager` with `registerUndo(withTarget:)`, `setActionName` and redo-during-undo semantics.
- The board's layout: an orthogonal `.groupPagingCentered` section with `visibleItemsInvalidationHandler` driving
  the segmented title, `scrollToItem(at:at:.centeredHorizontally:)` into an orthogonal section, and item and group
  sizes from `environment.container.effectiveContentSize`.
  `NSCollectionLayoutGroup.horizontal(layoutSize:repeatingSubitem:count:)` did **not** size items to fit (each took
  the full group width), so the side-by-side columns use `.fractionalWidth(1/3)` items with half-gap content insets.
- Collection views inside collection-view cells (a column per cell, each with its own diffable data source,
  delegates and drag and drop), all routed to one view controller.
- Drag and drop between collection views: `itemsForAddingTo` (multi-card drags), `session.localContext` to accept
  only the board's own cards, `dropSessionDidEnter` / `DidExit` / `DidEnd` for the column tint, preview parameters
  with a rounded `visiblePath`, and `coordinator.drop(_:toItemAt:)` after the store change.
- A custom `UIContentConfiguration` whose `updated(for:)` reads the trait collection (accessibility sizes stack the
  footer), and a `UICollectionViewCell` that rebuilds its background configuration in
  `updateConfiguration(using:)` for highlight.
- `UIContentUnavailableView` as a column's `backgroundView`, `accessibilityContainerType = .semanticGroup` with
  positional announcements, and `focusGroupIdentifier` per column.
- The markdown renderer's output: `NSParagraphStyle` hanging indents with tab stops, U+2028 line breaks inside a
  paragraph, `NSTextAttachment` symbol images with accessibility labels, `.accessibilityTextHeadingLevel`, `.link`
  runs, and symbolic font traits.
- `UITextView` link handling through `textView(_:primaryActionFor:defaultAction:)` and
  `textView(_:menuConfigurationFor:defaultMenu:)` with `UITextItem.MenuConfiguration(preview: .view(...), menu:)`.
- `NSDiffableDataSourceSectionSnapshot`: `append(_:to:)`, `expand` / `collapse`, `level(of:)`, `visibleItems`,
  `sectionSnapshotHandlers.willExpandItem` / `willCollapseItem`, `reorderingHandlers` with `sectionTransactions`,
  `.outlineDisclosure(options: .init(style: .cell))`, and `indentationLevel` / `indentationWidth`.
- Drop proposals that switch between `.insertAtDestinationIndexPath` and `.insertIntoDestinationIndexPath` by the
  location within a row.
- Child view controller swapping with `transition(from:to:duration:options:)`, `editButtonItem` driving
  `setEditing(_:animated:)`, `hidesBackButton`, `leftItemsSupplementBackButton` and
  `interactivePopGestureRecognizer.isEnabled`.
- `navigationItem.prompt` (Move Page) and sheets with `[.medium(), .large()]` plus a grabber.
- Search: `UISearchController` with `scopeButtonTitles`, `scopeBarActivation = .onSearchActivation`,
  `preferredSearchBarPlacement = .stacked`, `searchResultsUpdater`, activation on appear (`isActive` then
  `becomeFirstResponder`), `selectedScopeButtonIndexDidChange`, `UIContentUnavailableConfiguration.search()`, and
  bold match runs inside `UIListContentConfiguration.attributedText` / `secondaryAttributedText`.
- The responder chain for actions: `undo:` / `redo:` from ⌘Z, `canPerformAction(_:withSender:)`, and screens becoming
  first responder so key commands reach them.
- `UICellAccessory.popUpMenu` (single-selection menus anchored to a row), `.detail()` (Backlog quick add),
  `.multiselect` and `.reorder` while editing, and `.customView` with `reservedLayoutWidth: .actual` (compact date
  picker and remove button).
- `UIDeferredMenuElement.uncached` (Assignee and Filter menus), `.keepsMenuPresented` (Type filter toggles),
  `UIBarButtonItem(primaryAction:menu:)` (Backlog plus: tap = quick add, long press = menu).
- The context-menu preview commit: `willPerformPreviewActionForMenuWith:animator:` with `animator.addCompletion`.
- `UICollectionView.selfSizingInvalidation = .enabledIncludingConstraints` (the editor's growing text view) and
  `view.keyboardLayoutGuide` (Backlog and editor bottoms).
- `allowsMultipleSelectionDuringEditing` with the two-finger pan hooks, and `setTabBarHidden(_:animated:)` with the
  navigation toolbar.
- `UIPopoverPresentationController.adaptiveSheetPresentationController` detents (Labels Picker: popover on iPad, sheet
  on iPhone).
