# Projects (web) — mapping to the UIKit build

The TypeScript mirror of `examples/projects/uikit`, built on uikit-lit, file for file against the Swift sources.
It covers M0 (store and seed) and M1 (shell and navigation) at **b17778d**, M2 (issues) at **9a4d918** and M3 (board) at
**57ba335**, M4 (pages) at **60a78da**, M5 (search) at **2b14c0a** and the M6 core at **6024901**, including each milestone's edits to earlier files (launch-route steps, issue rows, swipe actions, rank
helpers, screens taking first responder, the issue menu's status hook).

```
npm run projects:test        # the ported unit tests (node:test via tsx)
npm run projects:check-css   # plan.md rule 2: no app CSS outside the allowlist below
npm run typecheck            # the kit; the app: npx tsc -p examples/projects/web/tsconfig.json
```

The simulator (`examples/simulator`, `npm run dev` there) registers the app as `com.example.projects`. The app
imports the kit as `uikit-lit`: in the simulator through Vite's alias, and in `tsconfig.json` / tsx through `paths`.
`?launch=com.example.projects` opens it directly, and `&route=…` / `&resetStore=YES` are the Swift launch arguments
(see LaunchRoute below).

## Files

Every Swift file has a TypeScript file of the same name and folder. The notes list what reads differently.

| Swift (`uikit/`) | TypeScript (`web/`) | Notes |
|---|---|---|
| `Sources/App/AppDelegate.swift` | `Sources/App/AppDelegate.ts` | `@main` is `static main()`, which the simulator's app registry calls: it asks `configurationForConnecting()` for the scene delegate class and connects the scene |
| `Sources/App/SceneDelegate.swift` | `Sources/App/SceneDelegate.ts` | The host owns the window, so `sceneWillConnect()` returns the root instead of setting `window.rootViewController`. The tint goes on the root, `levelsOfUndo = 50` is set once the root is in its window, and `sceneDidEnterBackground` observes `UIScene.didEnterBackgroundNotification` (which UIKit also posts) |
| `Sources/App/RootTabBarController.swift` | `Sources/App/RootTabBarController.ts` | Same tabs, sidebar delegate, trait registration and store observation. `customizationIdentifier` is omitted (customization deferred, DESIGN §0). The undo section (`canBecomeFirstResponder`, `viewDidAppear` → `becomeFirstResponder()`, `keyCommands`, `canPerformAction`, `undo` / `redo`) is mirrored from main. The §4.2 commands (M6) dedupe against the top screen's by a `shortcut` key: the kit's modifier flags are an array, sorted before joining where Swift uses the bitmask's raw value; `ProjectSection` is an enum class in a merged namespace |
| `Sources/App/ProjectsNavigationController.swift` | `Sources/App/ProjectsNavigationController.ts` | |
| `Sources/App/LaunchRoute.swift` | `Sources/App/LaunchRoute.ts` | `-route` / `-resetStore` come from the query string through `UserDefaults` (the argument domain). The 0.8 s / 0.6 s step timing is kept. The `undo` step sends `undo` up the responder chain with `UIApplication.shared.sendAction` (from main) |
| `Sources/App/AppClock.swift` | `Sources/App/AppClock.ts` | `?clock=` pins `AppClock.now` as `-clock` does. A page can't set its own time zone, so `applyLaunchTimeZone()` only reads `?timeZone=`; the parity capture sets the zone, locale and instant through Playwright (`timezoneId`, `locale`, `clock`) |
| `Sources/Model/*.swift` (13 files) | `Sources/Model/*.ts` | See "Language mapping": structs become classes with `copy()`, enums with behaviour become enum classes, `Codable` becomes `encode` / `decode` |
| `Sources/Store/Store.swift` | `Sources/Store/Store.ts` | One `localStorage` key instead of `Application Support/Projects/store.json`. Same API: lazy `Store.shared`, `new Store({ storageKey, now })` / `new Store({ document })`, queries, commands, `perform` with undo, 0.5 s debounced save, `flush()`. Keys are sorted and nil fields omitted, as `JSONEncoder` with `.sortedKeys` does |
| `Sources/Store/StoreChange.swift` | `Sources/Store/StoreChange.ts` | |
| `Sources/Store/Rank.swift` | `Sources/Store/Rank.ts` | `place(_:in:values:)` takes a `Map` for the Swift dictionary |
| `Sources/Store/SeedData.swift` | `Sources/Store/SeedData.ts` | Dates relative to `now` through the kit's `Calendar` |
| `Sources/Shared/DateText.swift` | `Sources/Shared/DateText.ts` | `Date.FormatStyle` / `RelativeDateTimeFormatter` become `Intl` (CATALOG: web, ➖) |
| `Sources/Shared/InitialsAvatar.swift` | `Sources/Shared/InitialsAvatar.ts` | `UIGraphicsImageRenderer` and `NSAttributedString.draw(at:)` as in Swift |
| `Sources/Shared/IssueRow.swift` | `Sources/Shared/IssueRow.ts` | The `Context` enum with an associated value becomes `'projectHome' \| { recent: { viewedAt } }` |
| `Sources/Shared/IssueSwipeActions.swift` | `Sources/Shared/IssueSwipeActions.ts` | |
| `Sources/Shared/PageRow.swift` | `Sources/Shared/PageRow.ts` | |
| `Sources/Shared/ProjectTile.swift` | `Sources/Shared/ProjectTile.ts` | |
| `Sources/Shared/SheetPresentation.swift` | `Sources/Shared/SheetPresentation.ts` | |
| `Sources/Shared/TextInputAlert.swift` | `Sources/Shared/TextInputAlert.ts` | |
| `Sources/Screens/ProjectsList/ProjectsListViewController.swift` | `…/ProjectsListViewController.ts` | |
| `Sources/Screens/ProjectHome/ProjectHomeViewController.swift` | `…/ProjectHomeViewController.ts` | `Item` (an enum with associated values) is a `case:value` string with `Item.match()` (diffable identifiers must be primitives) |
| `Sources/Screens/ProjectHome/ProjectSummaryCell.swift` | `…/ProjectSummaryCell.ts` | Auto Layout constraints written exactly as in Swift |
| `Sources/Screens/Recent/RecentViewController.swift` | `…/RecentViewController.ts` | |
| `Sources/Screens/Settings/SettingsViewController.swift` | `…/SettingsViewController.ts` | `init(showsDoneButton:)` is `new SettingsViewController({ showsDoneButton })` |
| `Sources/Screens/People/PeopleViewController.swift` | `…/PeopleViewController.ts` | |
| `Sources/Screens/Labels/LabelsViewController.swift` | `…/LabelsViewController.ts` | |
| `Sources/Screens/ArchivedProjects/ArchivedProjectsViewController.swift` | `…/ArchivedProjectsViewController.ts` | |
| `Sources/Screens/ProjectEditor/ProjectEditorViewController.swift` | `…/ProjectEditorViewController.ts` | |
| `Sources/Screens/ProjectEditor/GroupedBackgroundView.swift` | `…/GroupedBackgroundView.ts` | A `UICollectionReusableView` registered with `layout.register(_:forDecorationViewOfKind:)` |
| `Sources/Shared/TextFieldCell.swift` (moved from ProjectEditor in M2) | `Sources/Shared/TextFieldCell.ts` | Auto Layout |
| `Sources/Screens/ProjectEditor/SymbolGridCell.swift` | `…/SymbolGridCell.ts` | Auto Layout |
| `Sources/Screens/ProjectEditor/ProjectPreviewCell.swift` | `…/ProjectPreviewCell.ts` | Auto Layout |
| `Sources/Model/IssueDraft.swift` | `Sources/Model/IssueDraft.ts` | `init(type:title:status:)` and `init(issue:)` are one constructor taking `{ type, title, status }` or `{ issue }` |
| `Sources/Model/IssueFilter.swift` | `Sources/Model/IssueFilter.ts` | `Assignee` (an enum with an associated value) is `'anyone' \| 'unassigned' \| { person: id }`. `UserDefaults` has no `Data`, so `save` / `load` store the same JSON (Swift's synthesized shape) as a string |
| `Sources/Shared/IssueMenu.swift`, `IssueFilterMenu.swift` | same names | `Handlers` is `IssueMenu.Handlers` (an interface); `UIDeferredMenuElement.uncached` as in Swift |
| `Sources/Screens/Backlog/BacklogViewController.swift`, `QuickAddCell.swift` | same names | The two `presentEditor(draft:)` / `presentEditor(issueID:)` overloads are one `presentEditor({ draft } \| { issueID })`; `DispatchQueue.main.async` is `setTimeout`. `focusedIssueID` is kept but stays null (the focus system is deferred), so the focus-driven key commands (⌥⌘↑/↓, ⌥⌘1–3, ⌘E, ⌘⌫) don't appear |
| `Sources/Screens/IssueDetail/IssueDetailViewController.swift`, `DescriptionTextCell.swift` | same names | `navigationController.viewControllers.removeAll { $0 === self }` is a filter assigned back |
| `Sources/Screens/IssueEditor/*.swift` (4 files) | same names | `init(projectID:issueID:draft:focus:)` is `new IssueEditorViewController({ projectID, issueID, draft, focus })`. The stored `focus` is `#focus`: a view controller is an HTML element, and `focus` is its `focus()` method |
| `Sources/Screens/IssuePreview/IssuePreviewViewController.swift` | same name | The screen width comes from `view.window.bounds` (`<ui-window>` is the window, its scene and its screen; there's no `UIScreen.main`) |
| `Sources/Screens/LabelsPicker/LabelsPickerViewController.swift` | same name | `localizedStandardContains` is a local case- and diacritic-folding helper |
| `Sources/Screens/Board/*.swift` (5 files) | same names | `BoardViewController`, `BoardColumnCell` (a column per cell, each with its own collection view), `IssueCardCell` with the custom `IssueCardContentConfiguration` / `IssueCardContentView`. The board's diffable items are `IssueStatus` raw values (identifiers must be primitives). `didMove(_:)` is `#didMove`: it would clash with `UIViewController.didMove(toParent:)`. `focusedIssueID` stays null (focus system deferred), so the ⌥⌘ arrow moves, ⌥⌘1–3, ⌘E and ⌘⌫ don't appear; the menu, VoiceOver actions and drag and drop are the move routes. `centeredStatus`'s `didSet` is a private accessor over `#centeredStatus`; `scrollsToTop` is a documented no-op on the web |
| `Sources/Shared/MarkdownRenderer.swift`, `LinkRouter.swift` | same names | The renderer builds the same `NSAttributedString` (fonts, paragraph styles, attachments, `projects://` links) |
| `Sources/Shared/PageMenu.swift`, `PageTreeExpansion.swift` | same names | |
| `Sources/Screens/Pages/PagesViewController.swift` | same name | The tree is an `NSDiffableDataSourceSectionSnapshot` with expansion, as in Swift |
| `Sources/Screens/Page/*.swift` (3 files), `PagePreview/…`, `MovePage/…` | same names | |
| `Sources/Store/SearchEngine.swift` | `Sources/Store/SearchEngine.ts` | `Scope` / `Tier` are string unions (`SearchScope` holds the scope's titles and raw values; `SearchEngine.tierOrder` the tier order). `localizedStandardRange(of:)` is a local case- and diacritic-folding match that maps offsets back to the text |
| `Sources/Shared/RecentSearches.swift` | same name | `UserDefaults.stringArray(forKey:)` as in Swift |
| `Sources/Screens/Search/SearchViewController.swift` | same name | |
| `Sources/Shared/KeyCommands.swift`, `InsertIssueLinkMenu.swift` | same names | `KeyCommands.escape({ title, action })`; `InsertIssueLinkMenu.menu(textView, { range, store })` inserts through `position(from:offset:)` and `replace(_:withText:)` |
| `Tests/RankTests.swift` | `Tests/RankTests.test.ts` | XCTest → `node:test` + `node:assert/strict`, one `test()` per `func test…` |
| `Tests/StoreTests.swift` | `Tests/StoreTests.test.ts` | The temporary-directory store is an in-memory `localStorage` (`MemoryStorage`) for the disk round trip. Model and store import no DOM |
| `Tests/IssueCommandTests.swift`, `BoardMoveTests.swift`, `PageCommandTests.swift`, `MarkdownRendererTests.swift`, `SearchEngineTests.swift`, `InsertIssueLinkMenuTests.swift` | same names (`.test.ts`) | `setUp()` returns the store, undo manager and helpers each test destructures |

Every `UIView` subclass also calls `define('projects-…', Class)`: custom elements need a tag name, and Swift has no
equivalent line.

## Language mapping

| Swift | TypeScript | Why |
|---|---|---|
| `struct Project { … }` (value type, memberwise init) | `class Project` with `constructor(fields: Fields<Project>)` and `copy(changes)` | JS has no value types. Mutations go through `copy()` and the store never shares instances. Types with computed properties use `Omit<Fields<T>, 'initials'>` |
| `Equatable` | `isEqual(other)` (dates by time, enum cases by identity) | `===` compares references |
| `enum IssueStatus: String { case … ; var title: String { switch self … } }` | enum class: static singleton cases, `rawValue`, `fromRawValue`, `toJSON`, `switch (this)` | Keeps `status.title`, `IssueStatus.allCases` and `switch` readable |
| plain `enum` without behaviour | string union (`'projectHome' \| …`) | |
| `enum Item: Hashable { case summary, page(UUID) … }` (diffable identifier) | a template-literal union (`` 'summary' \| `page:${UUID}` ``) with makers (`Item.page(id)`) and `const { case: name, id } = Item.match(item)` before a `switch (name)` | Diffable identifiers must be primitives |
| caseless `enum SeedData` (namespace) | `abstract class SeedData` with statics | |
| `UUID` / `Date` / `[K: V]` | `type UUID = string` (`crypto.randomUUID()`) / `Date` / `Map<K, V>` | |
| `Codable` | `encode()` / `static decode(json)` with sorted keys | No reflection |
| `store.perform("…", undoManager:) { document in document.x = … }` (`inout`) | `store.perform('…', { undoManager }, (document) => { document.x = … })` | The closure mutates a copy. Returning a document replaces it, which is what reassigning an `inout` does |
| argument labels `f(_ a:, b:, c:)` | first argument positional, the rest in an options object: `f(a, { b, c })` | Single-label initializers stay positional (`new UINavigationController(root)`, `new UIImageView(image)`); multi-label ones take an object (`new UITab({ title, image, identifier, viewControllerProvider })`) |
| `#selector(storeDidChange(_:))` | `this.storeDidChange` (method reference) | NotificationCenter selector observers are held weakly and called with the observer as `this`, so this is safe without `[weak self]` |
| `[weak self] in` closures | arrow functions | No retain cycles to break in a GC runtime |
| `@objc func undo(_ sender: Any?)` / `#selector(undo(_:))` | `undo(_sender: unknown)` / `'undo'` | Responder actions are named by string: `canPerformAction('undo', sender)`, `sendAction('undo', …)` |
| `override init(frame:)` / `required init?(coder:)` | `constructor()`; `init(coder:)` dropped | |

## API shapes that differ from UIKit

Kit API names follow UIKit. These are the places where the TypeScript call reads differently from the Swift:

| Swift | TypeScript |
|---|---|
| `UIImage(systemName: "x")` | `UIImage.systemImage('x')`. `UIAction`, `UIMenu`, `UIContextualAction`, `UIBarButtonItem`, `UITab` and `UITabGroup` take the symbol name as a string (`image: 'pencil'`); see the symbol card, `boards/uikit-parity/059-uiimageview-uiimage-systemname-symbolcon.md` |
| `.systemBlue`, `.secondaryLabel` | `UIColor.systemBlue`, `UIColor.secondaryLabel` |
| `UIFont.preferredFont(forTextStyle: .body)` | `UIFont.preferredFont('body')` |
| `UIFontMetrics(forTextStyle: .title2).scaledFont(for: font)` | `font`: the kit has no Dynamic Type, so the base font is used as is |
| `registerForTraitChanges([UITraitHorizontalSizeClass.self]) { (self: Self, _) in … }` | `registerForTraitChanges(['horizontalSizeClass'], (self) => …)` |
| `NotificationCenter.default.addObserver(self, selector:, name:, object:)` | `NotificationCenter.default.addObserver(this, { selector, name, object })` |
| `UICollectionView.CellRegistration<Cell, Item> { cell, indexPath, item in … }` | `new UICollectionView.CellRegistration<Cell, Item>((cell, indexPath, item) => …)`. A custom cell class follows the handler (`…, ProjectSummaryCell)`), because TypeScript generics don't exist at run time |
| `dataSource.apply(snapshot, animatingDifferences: false)` | `dataSource.apply(snapshot, false)` |
| `UIAction(title:image:) { _ in … }` (trailing closure) | `new UIAction({ title, image, handler: () => … })` |
| `UIAlertController(title:message:preferredStyle:)` | `new UIAlertController({ title, message, preferredStyle })` |
| `button.addTarget(self, action: #selector(f), for: .editingChanged)` | `button.addTarget(this, { action: this.f, for: 'editingChanged' })` |
| `anchor.constraint(equalTo: other, constant: 8)` | `anchor.constraint({ equalTo: other, constant: 8 })` |
| `UIApplication.shared.sendAction(#selector(undo(_:)), to: nil, from: nil, for: nil)` | `UIApplication.shared.sendAction('undo', { to: null, from: null, for: null })` |
| `UIDevice.current.userInterfaceIdiom == .pad` | `UIDevice.current.userInterfaceIdiom === 'pad'` |
| `UserDefaults.standard.bool(forKey:)` / `set(_:forKey:)` | `UserDefaults.standard.bool(key)` / `set(value, { forKey })` |
| `Calendar.current.date(byAdding: .day, value: -1, to: now)` | `Calendar.current.date({ byAdding: 'day', value: -1, to: now })` |
| `UIPasteboard.general.string = text` | the same |
| `IndexPath(item: i, section: s)` | `new IndexPath(s, i)`: the kit's constructor takes the section first |

## Differences and why

- **Persistence.** The Swift store writes `store.json` atomically, debounced by 0.5 s. The web store writes one
  `localStorage` key on the same 0.5 s debounce, and `flush()` runs on `UIScene.didEnterBackgroundNotification`, which
  the kit posts when the page hides or closes and when the simulator's home gesture backgrounds the app. A
  `localStorage` write replaces the value whole, so it's atomic as the file write is.
- **Window and scene.** The simulator owns `<ui-window>` and puts the root returned by `sceneWillConnect()` in it. Swift
  sets `window.rootViewController` and calls `makeKeyAndVisible()`. The kit's root tab bar controller gets
  `viewWillAppear` / `viewDidAppear` the first time it is on screen, which is where the Swift root becomes first
  responder.
- **Launch arguments.** `-route project=MOB` in the Xcode scheme becomes `?route=project%3DMOB`. `-resetStore YES`
  becomes `&resetStore=YES`. Both are read through `UserDefaults`, as in Swift.
- **Symbols.** SF Symbols resolve through the simulator's symbol provider (Lucide plus a few hand-drawn glyphs). The
  app code names symbols exactly as the Swift does.
- **Lines left out.** `autoresizingMask` (kit content views fill their controller), the focus-system properties and
  delegate methods (`allowsFocus`, `selectionFollowsFocus`, `remembersLastFocusedIndexPath`, `didUpdateFocusIn`; the
  focus system is deferred by DESIGN §0), `keyboardDismissMode` and `keyboardDidShowNotification` observers (no software
  keyboard), and `init(coder:)`.
- **No keyboard.** The simulator has no software keyboard, so the editor shows its full grid where the Swift shots
  show the keyboard.

## CSS allowlist

Explicit style calls in the app that mirror an explicit Swift call. `check-no-app-css.mjs` reads this table: every
match of `<style`, `` css` ``, `style=`, `.style`, `setProperty('--`, `adoptedStyleSheets` and similar in `Sources/`
or `Tests/` must be listed here as `path:line`, and every entry must still match.

| Where | Mirrors (Swift) |
|---|---|

None: the M0–M1 app has no CSS of its own. Every look comes from kit APIs (configurations, `backgroundColor`,
`layer`, Auto Layout), as in the Swift build.
