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
| M0 store and seed | Done: `Store` (one JSON document in `Application Support/Projects/store.json`, atomic writes debounced by 0.5 s, flushed on background, one `Store.didChangeNotification` with a `StoreChange` of IDs), `Rank` (§2.8, with rebalance), undoable commands through `Store.perform(_:undoManager:_:)`, `SeedData` (§9, relative dates). Unit tests in `Tests/`. **The markdown renderer is deferred to M4**, with its tests. |
| M1 shell and navigation | Done: root tab bar (§3.1), Projects List, Project Home, Recent, Settings (People, Labels, Archived Projects), Project Editor sheet. Board, Backlog, Pages, Issue Detail, Page and Search are placeholders that navigate. UI tests in `UITests/` tap through the §3 paths. |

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
   iOS 16.0 API. Its behaviour with `.singleSelection` gets checked in M2.
7. **Search suggestions.** `UISearchController.searchSuggestions` is iOS 16.0 API. M5 (tokens and suggestions are a cut
   line in §0).

Also found:
- **Large titles:** on iPadOS 18 with `.tabSidebar`, `largeTitleDisplayMode = .automatic` on a stack's root gives an
  inline title even with `prefersLargeTitles = true`. iPhone shows a large title. Tab roots (Recent, Search, Settings
  and Project Home, which is the root with the sidebar) use `.always` to keep the §4 large titles. Pushed screens keep
  `.automatic`.
- Only programmatic orientation is unavailable: iPad apps that support multitasking can't force orientation
  (`UISceneErrorDomain` 101), and this Xcode has no Simulator.app. The iPad screenshots are therefore portrait.

## Deviations from the spec

- `.always` instead of `.automatic` on tab roots (above).
- The sidebar order is the system's (above).
- **Due Soon** follows the §4.5 rule (open issues overdue or due within 7 days), so Mobile App reads "3 of 9 done ·
  1 due soon" and lists MOB-5 only. The §5 wireframes and §9's resulting state say "2 due soon", which would need
  MOB-4 (due in 13 days). The spec contradicts itself here. Change the window in `dueSoonIssues()` if 14 days is what's
  meant.
- Tab customization comes free with `customizationIdentifier` and the `.optional` and `.default` placements (sidebar
  **Edit**), although §0 defers it for parity.
- Until their milestones: New Issue and New Page menu items are present but disabled (M2, M4), and issue and page
  context menus are absent (M2). Long-press drag reordering in the Projects list is wired through drag and drop
  delegates and `reorderingHandlers` but couldn't be gesture-tested headless. Edit List reordering is the verified
  path. Export Data copies the JSON to the pasteboard (§0 defers the share sheet). Shake-to-undo and ⌘Z need a first
  responder and key commands, which land with the M6 key commands. The commands already register undo.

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
