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
| M6 core | Done, the §0 core only. **Keys:** the §4.2 commands as `UIKeyCommand`s on the root (⌘, ⌘N anywhere, ⇧⌘N, ⌃⌘N, ⌘0–⌘3, ⌘[, ⌘F, ⇧⌘R). They're validated per screen, left out while a sheet is up or a page is being edited, and deduplicated against the commands of the screen on show. The Board gains ⌥⌘1–⌥⌘3, ⌘E and ⌘⌫ for the focused card, the Backlog gains ⌘E, and a page gains ⌘⌫. The global ⌘N opens the Issue Editor with its Project row, which defaults to the last project used. Esc commands ask for priority over system behaviour. **VoiceOver:** Move Up / Move Down twin the Backlog and Projects list reorder drags (the Board and Pages tree had theirs), and every keyboard or VoiceOver move is announced with its new position. **Text:** Insert Issue Link ▸ in both editors' edit menus. **Scroll to top:** only the centred board column has `scrollsToTop`. **AX5 fixes from the audit and screenshots:** board column headers wrap the count under the title instead of truncating; card avatars scale with `.footnote` metrics; on iPhone, issue rows move the priority symbol and avatar to the start of the metadata line, so the title keeps the row's width. **Tests:** `AccessibilityAuditUITests` runs Xcode's accessibility audit on 13 screens at the default size and at AX5 on both devices, and again with Increase Contrast and dark. `KeyCommandUITests` drives the shortcuts on iPhone. `InsertIssueLinkMenuTests` covers the menu. Per-row results are in the §6 table below. |
| Parity set | Done (Phase 1 exit): `examples/projects/parity/uikit/` holds 91 documented states (85 on iPhone, 87 on iPad) in light and dark, at iOS's default settings (the web kit has no Dynamic Type, Bold Text or Increase Contrast, so the AX5 and Increase Contrast captures were dropped). `manifest.json` gives each state's id, description, DESIGN.md section, launch route and gestures; `capture.py` regenerates the set through `UITests/ParityCaptureUITests.swift`, which replaces the M2–M4 `ScreenshotStatesUITests`. Next to each PNG, `<id>.json` lists the frames of the visible elements for the 1 pt anchor comparison (local only, like the PNGs). Every state runs at a pinned clock (`-clock`, `-timeZone`, `App/AppClock.swift`) and locale, so dates match on any day. New route steps for it: `new-project`, `add-issue`, `filter`, `clear`, `detent`, `scroll`. |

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
- **Esc and ⌘↩ through XCUITest.** `typeKey` with Escape, or Return with ⌘ (as a string or an `XCUIKeyboardKey`),
  never reaches the app on the iOS 18.2 simulator. The responder chain's `keyCommands` are queried for the press, but
  neither the matching command nor the first responder's `pressesBegan` runs. ⌘ with printable keys works on iPhone.
  The tests tap Cancel, Done and Add instead.
- **The ⌘ HUD can't be shown here.** It needs ⌘ held on a hardware keyboard. This Xcode has no Simulator.app to send
  one, and XCUITest drops ⌘ on iPad (below). `KeyCommandUITests` sends each command on iPhone instead.
- **A sheet's responder chain reaches the presenting controller.** Commands on the root (⌘N, ⌘0…) stay live inside a
  presented sheet unless the root checks `presentedViewController`. It does, and keeps only Undo and Redo there.
- **Esc needs priority.** Esc commands set `wantsPriorityOverSystemBehavior`, as the tree's arrow keys do, so a text
  view or the system doesn't take Esc first. That can't be confirmed here (above).
- **Accessibility audit** (`XCUIApplication.performAccessibilityAudit`, Xcode 27.2). Over 13 screens, both devices,
  default size and AX5, it finds no Dynamic Type, contrast, description or trait problems in app code. The test
  ignores these findings, each named in `AccessibilityAuditUITests.isKnownSystemIssue`:
  - Clipped text in single-line text and search fields: they scroll horizontally.
  - Clipped row text at the default size, where §4.1.2 limits titles to 2 lines and metadata to 1. At AX5 titles
    are unlimited, so that run still fails on clipped text other than metadata and snippets.
  - A trait warning on an issue whose title contains the word "button".
  - Contrast of a navigation bar title against content scrolled under the system's translucent bar. This happens in
    the iPad page editor at AX5 with Increase Contrast and dark, and the title stays readable.
  - On iPad, two element-less Dynamic Type warnings per screen from the floating tab bar.
  - On iPad, element-less "potentially inaccessible text" behind form sheets: the dimmed screen VoiceOver skips.
  - On iPad, the clipped-text check flags rows that render in full and changes between runs, so the iPad run leaves
    it out.
- **Capturing gesture states.** `press(forDuration:thenDragTo:withVelocity:thenHoldForDuration:)` keeps a lifted card
  over its target for the hold, which is long enough for `simctl io screenshot` from the host: the board drag state is
  captured that way on both devices. A swipe that starts on a pop-up menu row opens the menu instead of scrolling, so
  scrolled states use the `scroll=bottom` route step.
- **The iPad sidebar in portrait** (iPad Pro 13-inch, iPadOS 18.2) slides over the dimmed content instead of sitting
  beside it; the §5.3 wireframes are landscape. Orientation can't be forced (below), so the parity set's sidebar states
  show the overlay.
- **Element frames from XCUITest.** One `XCUIApplication.snapshot()` per state, walked in memory, takes 0.05–0.15 s
  and gives every element's accessibility frame in screen points. List rows expose their children (symbol image,
  title, secondary text, accessories) as well as the cell. A `UITextView` reports itself and then one `textView`
  element per paragraph with its own frame, which gives the reader paragraph-level anchors. Frames are view bounds,
  not glyph bounds. The status bar belongs to SpringBoard and isn't in the app's snapshot. Nothing can be read while
  a held gesture blocks the test thread, so `board-drag`'s frames are from just before the lift.
- **Status bar time.** `simctl status_bar override --time 9:41` renders "09:41" with the simulator's 24-hour region,
  but leaves the iPad status bar's date on the real day. Passing the time as an ISO date pins the date too, and simctl
  only accepts `2026-11-29T09:41:00.000Z` (fractional seconds and a Z). `…:00Z` and `…:00+00:00` are rejected.
- **XCUITest drops ⌘ on the iPad simulator.** `typeKey("z", modifierFlags: .command)` arrives with empty modifier
  flags on the iPad (iOS 18.2 runtime, Xcode 27.2), but with ⌘ on the iPhone. The UI tests check ⌘Z / ⇧⌘Z on iPhone.
  On iPad, `-route "…,undo"` sends `undo:` to the first responder exactly as Edit ▸ Undo does. The chain handles it
  and the data comes back (checked with archive then undo).
- Only programmatic orientation is unavailable: iPad apps that support multitasking can't force orientation
  (`UISceneErrorDomain` 101), and this Xcode has no Simulator.app. The iPad screenshots are therefore portrait.

## §6 checklist (M6)

Checked on the two simulators this build has: **Projects iPhone** (iPhone 16 Pro) and **Projects iPad** (iPad Pro
13-inch, M4), iOS 18.2 runtime, full screen. §10's iPhone SE, iPhone 16 Pro Max, iPad mini in ⅓ Split View and
iPad Pro in Stage Manager aren't available, so rows that need them are marked **not verifiable**. Screenshots for
AX5, Increase Contrast and dark are in `scratchpad/swift-shots/m6/`.

| # | Behaviour | Result |
|---|---|---|
| 1 | Large-title collapse | Pass (M1). Board, Issue Detail and Page are inline |
| 2 | Interactive swipe back | Pass. Off in Page edit mode (M4) |
| 3 | Tab bar adapts | Pass. ⌃⌘S is the system's, and XCUITest can't send ⌘ on iPad |
| 4 | Tab customization | Deferred (§0). It works anyway through sidebar Edit |
| 5 | Badges, sidebar actions | Pass |
| 6 | Bar button menus | Pass |
| 7 | Title menu, inline rename | Deferred (§0): Rename is an alert |
| 8 | iPad editor style | Deferred (§0) |
| 9 | Sheets and detents | Pass |
| 10 | Dismiss protection | Pass (M2 UI tests) |
| 11 | Popover → sheet | Pass for the Labels Picker and the Pages popover. Changing size mid-presentation needs Split View: not verifiable. Share sheet deferred |
| 12 | Context menus with previews | Pass |
| 13 | Multi-item context menu | Deferred (§0) |
| 14 | Swipe actions | Pass |
| 15 | In-app drag and drop | Pass on Board and Pages tree (UI tests). The Projects list and Backlog reorder drags work by hand but XCUITest can't drive them; the edit-mode path is tested |
| 16 | Multi-item drag | Board only (`itemsForAddingTo`). The Backlog drags one row |
| 17 | Drag between apps | Deferred (§0) |
| 18 | Spring-loaded expand | Deferred (§0) |
| 19 | Edit mode | Pass |
| 20 | Two-finger pan multi-select | Built (M2). XCUITest can't perform it |
| 21 | Toolbar replaces tab bar | Pass (M2) |
| 22 | Undo and redo | Pass: ⌘Z / ⇧⌘Z on iPhone, and the `undo:` route on iPad. Shake and three-finger gestures are system gestures XCUITest can't send |
| 23 | Shortcuts and HUD | Every shortcut passes on iPhone (`KeyCommandUITests`), enabled and disabled per screen. The HUD is one flat list, because §0 defers the main menu that would group it. Showing the HUD is not verifiable here (no hardware ⌘) |
| 24 | Focus navigation | Deferred (§0). The lists keep the default focus behaviour |
| 25 | Esc and ⌘↩ | Built on every sheet and editor. Not verifiable: XCUITest's Esc and ⌘↩ presses never reach the app (below) |
| 26 | Dynamic Type xS–AX5 | Pass at AX5 on both devices: audit plus screenshots. Editor segments become pop-up rows, card footers stack, grids drop to 4 columns, board columns widen and the board scrolls sideways, headers wrap. Single-line text fields (the editors' titles, as specified) scroll their text |
| 27 | Large content viewer | System-provided for bar items. Not checked separately |
| 28 | Dark mode, Increase Contrast | Pass: the audit's contrast check runs in light, and in dark with Increase Contrast; screenshots. Only semantic and system colours; the tile glyph is white on the project colour, as specified |
| 29 | Reduce Motion, Reduce Transparency | Built: board paging and the page mode swap go instant. Not verifiable (simctl has no Reduce Motion switch). Materials are system ones |
| 30 | VoiceOver | Pass: labels and values (audit); custom-action twins for every drag (Board, Backlog, Pages tree, Projects list); headers and markdown heading levels; announcements after moves; columns as semantic groups. Spoken output is not verifiable without VoiceOver on the simulator |
| 31 | VoiceOver drag and drop | Deferred (§0) |
| 32 | Voice Control | Pass on the audit's element-description check. Visible titles are the accessibility labels |
| 33 | Full Keyboard Access | Deferred (§0) |
| 34 | Multitasking sizes | Not verifiable: no Split View, Slide Over or Stage Manager here. Sidebar ⇄ floating bar keeps the stack (M1) |
| 35 | Multiple windows | Deferred (§0) |
| 36 | State restoration | Deferred (§0). Drafts live in memory and survive size-class changes because the sheet stays presented |
| 37 | Haptics | Deferred (§0). Only system-provided feedback |
| 38 | Scroll to top | Built: only the centred board column has `scrollsToTop`. XCUITest can't tap the status bar |
| 39 | Search | Pass (M5). Tokens and suggestions: cut line |
| 40 | Content-unavailable states | Pass |
| 41 | Text | Links route internally (M4 tests). Insert Issue Link ▸ in the edit menu (unit test). The keyboard layout guide keeps the caret visible. Find and replace deferred (§0) |
| 42 | Input accessory, shortcuts bar | Deferred (§0) |
| 43 | Pointer | Deferred (§0). Only the system button highlight |
| 44 | Date pickers | Pass (M2) |
| 45 | Share sheet | Deferred (§0): Copy as Markdown; Export Data copies the JSON |
| 46 | Copy and paste | Pass (M2) |
| 47, 48 | Pull to refresh, split view controller | Not used |

## Deviations from the spec

- `.always` instead of `.automatic` on tab roots (above).
- The sidebar order is the system's (above).
- Tab customization comes free with `customizationIdentifier` and the `.optional` and `.default` placements (sidebar
  **Edit**), although §0 defers it for parity.
- Until their milestones: New Page is present but disabled (M4), and pages in Recent get Open and Remove from Recent
  until the page menu (M4). Long-press drag reordering in the Projects list and the Backlog is wired through drag and
  drop delegates and `reorderingHandlers`, but XCUITest can't drive a reorder drag. Edit-mode reordering is the path
  available. Export Data copies the JSON to the pasteboard (§0 defers the share sheet).
- **Deferred by §0 in M6:**
  - The main menu (`UIMenuBuilder`): the HUD lists the commands of the screen on show as one group, not as File,
    Edit, View, Go and Issue. Filter ▸ has no shortcut, so it isn't a command.
  - Focus groups, the Full Keyboard Access audit and `UIFocusHaloEffect`: lists keep `allowsFocus` and the default
    behaviour.
  - `NSUserActivity` state restoration, multiple windows and window titles.
  - The haptics map (`UIFeedbackGenerator`).
  - Pointer effects (`UIPointerInteraction`).
  - Export Data's share sheet: it copies the JSON, as in M1.
- At accessibility sizes in compact width, IssueRow moves the priority symbol and avatar from trailing accessories into
  attachments at the start of the metadata line. With three trailing accessories the AX5 title wrapped a word per line.
  VoiceOver is unchanged: the value still reads priority and assignee.
- ⌘0–⌘3 moved from Project Home to the root, so they work from any screen in a project: they pop to Project Home,
  then push the section.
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
- The Issue Editor's Project row (create outside a project) arrived with the global ⌘N in M6. Every other entry
  point is inside a project.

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
- Key commands are collected along the responder chain at press time. `keyCommands` is re-read for every press, the
  first responder wins, and a sheet's chain includes the presenting controller. `wantsPriorityOverSystemBehavior`
  decides who gets Esc and arrows, and the ⌘ HUD is built from the same lists.
- Content size categories up to AX5 with `isAccessibilityCategory` layout switches: editor segments become pop-up
  rows, card footers stack, grids go from 6 to 4 columns, board columns from 260 to 340 pt, tree indentation from 20
  to 10 pt. `UIFontMetrics` scales custom sizes.
- `UIAccessibility.post(notification: .announcement, …)` is an aria-live region. `accessibilityCustomActions` has no
  ARIA equivalent: VoiceOver offers them in the Actions rotor. Also `.semanticGroup` containers, `.header` traits,
  and `.accessibilityTextHeadingLevel` runs inside one text view, which feed the headings rotor.
- `textView(_:editMenuForTextIn:suggestedActions:)` adds a submenu to the system edit menu. The web has no API for
  the native edit menu.
- `scrollsToTop` exclusivity: a status-bar tap scrolls only the single scroll view that has it. The web has no
  equivalent.
- Xcode's `performAccessibilityAudit` has no kit counterpart. The web build needs its own audit (axe-core or
  similar) to compare row by row.
