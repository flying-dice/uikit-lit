# Plan: uikit-lit dogfooding parity

## Goal

The Projects app exists twice, built from `examples/projects/DESIGN.md`:

- `examples/projects/uikit`: Swift / UIKit (programmatic, SwiftData), running in the iOS 18 simulator.
- `examples/projects/web`: TypeScript / uikit-lit, running in the simulator at `examples/simulator`.

The web version is a file-for-file mirror of the Swift version, uses only kit APIs, and behaves the same. Every UIKit
API the Swift app uses exists in uikit-lit with the same name and meaning.

## Decisions

- **Custom layout only where Swift has it.** Custom layout or appearance code is allowed in the web app only where the
  Swift app has the equivalent explicit call. The kanban board is the expected case: Swift uses a custom compositional
  layout, so the kit provides the compositional layout API and the web app still writes no CSS.
- **Swift first.** Each feature is built in Swift, then mirrored on the web. The Swift app is the reference.
- **Kit first.** If the web app needs something UIKit has, it goes into the kit, never into an app-level workaround.
- **Commits** are attributed to `fd-shockwave-bot <shockwave@flying-dice.com>`.

## Definition of done

1. **No app styling.** `examples/projects/web` has no `<style>`, `css\``, or `style=` outside an allowlist. Each
   allowlist entry points at the Swift line that makes the same call. A CI check enforces it.
2. **Same shape.**
   - Every Swift file and type has a web counterpart with the same name
     (`IssueDetailViewController.swift` ↔ `issue-detail-view-controller.ts`).
   - Methods mirror UIKit: `viewDidLoad`, `configureDataSource`, `applySnapshot`, delegate and target–action
     handlers.
   - `examples/projects/MAPPING.md` lists the pairs.
3. **Same catalog.**
   - `examples/projects/CATALOG.md` maps every UIKit API the Swift app uses to its kit equivalent. Each one exists
     with UIKit semantics.
   - Every item on the design's iOS baseline UX checklist is covered or explicitly deferred with a reason.
4. **Same behaviour.** The parity checklist below passes in both apps on iPhone 16 Pro and iPad Pro 13", in light,
   dark, and one accessibility Dynamic Type size.
5. **Measured parity.**
   - The same documented states are captured from both apps (`xcrun simctl io screenshot` / Playwright) and shown
     side by side.
   - Text and control anchors are within 1 pt.
   - Pixel mismatch is reported per screen but doesn't gate. Icons differ, since SF Symbols can't be bundled.
6. **Kit stays honest.**
   - New kit APIs mirror UIKit, with a probe fixture wherever they can be measured.
   - Harness fidelity doesn't regress.
   - Typecheck, the bezier test and the Probe workflow pass.
   - `examples/DOGFOODING.md` lists every gap as closed or deferred.

## Phases

### 0. Spec → catalog
- [x] Independent design round, from Apple's guidelines, written to `examples/projects/DESIGN.md`
- [x] Review and freeze the spec: DESIGN.md §0 freezes M0–M5 without cut-line items, plus the core of M6, and lists
      what's deferred on both platforms
- [x] Turn the design's component inventory into `examples/projects/CATALOG.md`: 27 present, 19 partial, 18 missing,
      9 deferred

**Exit:** spec frozen; catalog lists every API with its status.

### 1. Swift reference app
- [ ] XcodeGen project in `examples/projects/uikit` (same toolchain as `probe/`), SwiftData store, seed data
- [ ] iPhone: tab bar → navigation stacks. iPad: sidebar / split view, with size-class transitions
- [ ] Projects, issues (create / edit / status / delete), board (drag between columns, plus a non-drag alternative),
      backlog (reorder), pages (tree, markdown reader / editor), search
- [ ] Context menus, swipe actions, sheets with detents, keyboard shortcuts, undo
- [ ] Parity screenshot set captured from the iOS simulator

**Exit:** all MVP features work; screenshots captured for every documented state.

### 2. Close kit gaps
Expected work, confirmed against the catalog in phase 0:
- [ ] `UICollectionViewDiffableDataSource` with cell registrations (snapshots, section identifiers, reconfigure)
- [ ] `UICollectionViewCompositionalLayout`, including orthogonal (horizontal) sections for the board
- [ ] `UISwipeActionsConfiguration` / `UIContextualAction` (leading and trailing, full swipe)
- [ ] `UIContextMenuConfiguration` with previews and `UIMenu` / `UIAction` trees, and menus on bar button items
- [ ] Drag and drop: `UICollectionViewDragDelegate` / `DropDelegate`, list reordering
- [ ] `UITextView` (multi-line editing), text fields in cells, `UIDatePicker` (compact / inline)
- [ ] `UISearchController` with scope buttons, integrated into the navigation bar (field aligned with the large title)
- [ ] Sheet presentation: form sheets, custom detents, `isModalInPresentation`, sheet toolbars
- [ ] `UIKeyCommand` plus the shortcut discoverability overlay; `UndoManager`
- [ ] Appearance callbacks from `UITabBarController` and `UISplitViewController`
- [ ] `UILabel` / text style API so content can use Dynamic Type without inline styles
- [ ] Probe fixtures for whatever above can be measured; harness fidelity holds

**Exit:** every catalog entry the Swift app uses is present.

### 3. Web mirror
- [ ] `examples/projects/web`, mirroring the Swift app file by file; IndexedDB store with the same model and seed data
- [ ] Registered as an app in the simulator
- [ ] No-app-CSS check in CI, with its allowlist
- [ ] `MAPPING.md` complete

**Exit:** check passes; mapping complete; every feature works in the simulator.

### 4. Parity verification
- [ ] Capture both apps in the same states (iPhone and iPad × light and dark × default and accessibility text sizes)
- [ ] Run the parity checklist in both apps
- [ ] DX write-up: lines of code per screen, API name mismatches, friction log, what's still awkward

**Exit:** checklist passes; anchors within 1 pt; write-up published.

### 5. Simulator built-ins to the same bar
- [ ] Settings drops its inline styles (sample text, slider width), using the kit APIs from phase 2
- [ ] More built-ins if time allows (Files, Reminders, Contacts), held to the same rules

## Parity checklist

| Behaviour | Swift | Web |
|---|---|---|
| Large-title collapse, back button, swipe-back | | |
| iPhone tab bar ↔ iPad sidebar; size-class change keeps selection | | |
| List selection; deselects when you come back | | |
| Swipe actions (leading and trailing, full swipe) | | |
| Context menu with preview; bar button menus | | |
| Board: drag between columns; non-drag move | | |
| Backlog: reorder | | |
| Sheets: detents, form sheet, dismiss confirmation | | |
| Search with scopes; empty and no-results states | | |
| Issue editor: text fields, text view, date picker, pickers via menus | | |
| Pages: tree, read ↔ edit, markdown rendering | | |
| Keyboard shortcuts and discoverability overlay (iPad) | | |
| Undo / redo | | |
| Dark mode, Increase Contrast, Bold Text | | |
| Dynamic Type up to accessibility sizes | | |
| VoiceOver labels and actions on custom views | | |

## Status

- Simulator shell (`examples/simulator`): device frames, home screen, app launch / home gesture, and a Settings app
  that drives appearance and Dynamic Type.
- Kit fixes from dogfooding so far (see `examples/DOGFOODING.md`): `viewDidLoad` and appearance callbacks, container
  accessors, `showDetailViewController`, cell image properties, single selection, and the spring easing bug that broke
  every navigation push.
- Phase 0 done: spec frozen (DESIGN.md §0), catalog written (CATALOG.md). Next: phase 1, the Swift reference app.
