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
4. **Same behaviour.** The parity checklist below passes in both apps on iPhone 16 Pro and iPad Pro 13", in light and
   dark, at the default Dynamic Type size. Accessibility sizes are deferred by the user's decision (2026-11-29): they're
   captured and reported, but they don't gate.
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
- [x] XcodeGen project in `examples/projects/uikit` (same toolchain as `probe/`), JSON store, seed data (M0)
- [x] iPhone: tab bar → navigation stacks. iPad: sidebar with a managing navigation controller, with size-class
      transitions (M1)
- [x] Projects, issues (create / edit / status / delete), board (drag between columns, plus a non-drag alternative),
      backlog (reorder) (M2, M3); pages (tree, markdown reader / editor) (M4); search (M5)
- [x] Context menus, swipe actions, sheets with detents, keyboard shortcuts, undo; M6 core (key commands, Dynamic Type
      layouts, Increase Contrast, VoiceOver actions, accessibility audit UI tests)
- [x] Parity screenshot set captured from the iOS simulator: 91 states in `examples/projects/parity/uikit/` (`manifest.json`)

**Exit:** all MVP features work; screenshots captured for every documented state.

### 2. Close kit gaps
Expected work, confirmed against the catalog in phase 0:
- [x] `UICollectionViewDiffableDataSource` with cell registrations (snapshots, section identifiers, reconfigure)
- [x] `UICollectionViewCompositionalLayout`, including orthogonal (horizontal) sections for the board
- [x] `UISwipeActionsConfiguration` / `UIContextualAction` (leading and trailing, full swipe)
- [x] `UIContextMenuConfiguration` with previews and `UIMenu` / `UIAction` trees, and menus on bar button items
- [x] Drag and drop: `UICollectionViewDragDelegate` / `DropDelegate`, list reordering
- [x] `UITextView` (multi-line editing), text fields in cells, `UIDatePicker` (compact / inline)
- [x] `UISearchController` with scope buttons, integrated into the navigation bar (field aligned with the large title)
- [ ] Sheet presentation: form sheets, custom detents, `isModalInPresentation`, sheet toolbars
- [x] `UIKeyCommand` plus the shortcut discoverability overlay; `UndoManager`
- [x] Appearance callbacks from `UITabBarController` and `UISplitViewController`
- [ ] `UILabel` / text style API so content can use Dynamic Type without inline styles
- [x] Found while mirroring M1: the iOS 18 tab API on the Swift object model, sidebar items, Auto Layout
      (`NSLayoutConstraint`, anchors, guides; built-in solver), `UIGraphicsImageRenderer` / `UIImageAsset`, child
      containment, `registerForTraitChanges`, pop-up menu cells, segment editing
- [ ] Probe fixtures for whatever above can be measured; harness fidelity holds

**Exit:** every catalog entry the Swift app uses is present.

### 3. Web mirror
- [x] `examples/projects/web`, mirroring the Swift app file by file; localStorage store with the same model and seed data
      (M0–M6 on main)
- [x] Registered as an app in the simulator
- [x] No-app-CSS check in CI, with its allowlist (`.github/workflows/projects.yml`; 0 entries so far)
- [ ] `MAPPING.md` complete

**Exit:** check passes; mapping complete; every feature works in the simulator.

### 4. Parity verification
- [x] Capture both apps in the same states (iPhone and iPad × light and dark × default and accessibility text sizes; only
      the default size gates)
- [ ] Run the parity checklist in both apps
- [ ] DX write-up: lines of code per screen, API name mismatches, friction log, what's still awkward

**Exit:** checklist passes; anchors within 1 pt at the default text size; write-up published.

### 5. Simulator built-ins to the same bar
- [x] Settings drops its inline styles (sample text, slider width), using the kit APIs from phase 2
- [ ] More built-ins if time allows (Files, Reminders, Contacts), held to the same rules

## Parity checklist

| Behaviour | Swift | Web |
|---|---|---|
| Large-title collapse, back button, swipe-back | ✅ Swipe-back is off in Page edit mode, as specified | ⚠️ Back titles and pops ✅. While a page is edited, the back button hides and ⌘[ is off ✅. The suites don't drive large-title collapse or the swipe-back gesture; the shots cover expanded and inline titles |
| iPhone tab bar ↔ iPad sidebar; size-class change keeps selection | ⚠️ Tab bar, sidebar and floating bar ✅; the sidebar toggle keeps the stack. A live size-class change (Split View, Stage Manager) isn't available on these simulators | ✅ Tab bar, sidebar, floating bar and the portrait overlay sidebar. Compact ↔ regular keeps the same controller instances and stack: the simulator can resize the window, so this one is tested live |
| List selection; deselects when you come back | ✅ Rows push through the primary action, so no selection lingers (§4.1.1); selection is only for edit-mode multi-select | ✅ Rows push through the primary action. Selection is edit-mode multi-select (2 Selected, batch Done) |
| Swipe actions (leading and trailing, full swipe) | ✅ | ✅ Archive, Delete and Top on projects, backlog and pages, driven by touch swipes |
| Context menu with preview; bar button menus | ✅ Single-item menus; the multi-item menu is deferred (§0) | ✅ Issue previews, link previews and bar button menus. On iPhone, link previews were 0 pt wide until UIScreen.main (Phase 4). The menu sits 16 pt below the preview, as measured; previews are a few points taller than UIKit's |
| Board: drag between columns; non-drag move | ✅ Drag between columns is UI-tested on iPad. On iPhone, cards move between columns through the menu, VoiceOver actions and keys (edge auto-paging is a cut line) | ✅ Drag between columns on iPad (mouse drag). On iPhone, Status ▸ moves keep rank and the board pages to the card |
| Backlog: reorder | ✅ Edit-mode reorder is UI-tested; long-press drag reorder works but XCUITest can't drive it | ✅ Swipe Top, Move to Bottom and VoiceOver Move Down, each undoable. Drag reorder works but isn't in the suites |
| Sheets: detents, form sheet, dismiss confirmation | ✅ | ✅ Editors, Settings and the labels picker as sheets on iPhone and as form sheets or popovers on iPad. Discard Changes is captured. The suites don't drag the grabber between detents. Large sheets on iPhone recede the presenting app over the black window |
| Search with scopes; empty and no-results states | ✅ Tokens and suggestions are a cut line | ✅ Scopes, snippets, Go To, No Results, recents and Show All, on both devices |
| Issue editor: text fields, text view, date picker, pickers via menus | ✅ The formatting bar is deferred (§0) | ⚠️ Fields, the status pop-up and ⌘Z restoring every field ✅. The date picker starts its week on Monday in en-GB ✅; its calendar opens in an arrowed popover where UIKit uses an arrowless overlay (open) |
| Pages: tree, read ↔ edit, markdown rendering | ✅ | ✅ The tree with menu moves and drops, read ↔ edit surviving a relaunch, links, and subtree delete with undo |
| Keyboard shortcuts and discoverability overlay (iPad) | ⚠️ Shortcuts ✅ (UI-tested on iPhone). The HUD is a flat list, because the main menu is deferred, and can't be shown here: no hardware ⌘ in these simulators, and XCUITest drops ⌘ on iPad | ⚠️ Shortcuts ✅ on both devices (⌘, ⇧⌘R ⌃⌘N ⌘1–3 ⌘[ ⌘0 ⌘N), following the screen. The HUD shows while ⌘ is held but isn't checked |
| Undo / redo | ✅ ⌘Z / ⇧⌘Z on iPhone, and the `undo:` route on iPad. Shake and three-finger gestures can't be driven | ✅ ⌘Z / ⇧⌘Z through the responder chain on both devices, and the undo: route step. While typing, ⌘Z belongs to the field |
| Dark mode, Increase Contrast, Bold Text | ⚠️ Dark and Increase Contrast ✅ (audit plus screenshots). Bold Text isn't checked: simctl has no switch for it | ⚠️ Every suite runs light and dark ✅, and Increase Contrast is in the screenshot set. Bold Text is wired (legibility weight) but not checked |
| Dynamic Type up to accessibility sizes | ✅ AX5 on both devices (audit plus screenshots) | ⚠️ AX5 is captured on both devices, and the suite checks the AX5 issue rows. AX5 gaps remain open (list image wrap, large title); see DOGFOODING |
| VoiceOver labels and actions on custom views | ✅ Labels, values and custom actions pass the audit. Spoken output isn't verified | ⚠️ Custom actions and announcements ✅ (Move Down / Move to Top). Labels come from the UIKit accessibility properties as ARIA. No screen-reader audit, and spoken output isn't checked |

## Status

- Phase 0 done: spec frozen (DESIGN.md §0), catalog written (CATALOG.md).
- Phase 1 done: Swift M0–M6 are on main (store and seed, shell and navigation, issues, board, pages, search, and the M6
  core). The parity reference set is captured: 91 states × devices × variants, 738 screenshots, with a pinned clock.
  The screenshots stay local (git-ignored; `capture.py` regenerates them); the manifest is committed. The Swift build's
  SDK findings are in `examples/projects/uikit/NOTES.md`.
- Phase 2: the catalog has no missing or partial rows (68 present, 9 deferred). The Swift M2 / M3 build surfaced
  more (board layout callbacks, cell configuration state, drag-and-drop extras, the responder chain); all added. Every kit change found by mirroring is
  logged in `examples/DOGFOODING.md`.
- Phase 3 done: the web mirror's M0–M6 are on main. Acceptance passes on iPhone 16 Pro and iPad Pro 13" in light and
  dark: M1 69, M2 48, M3 17, M4 59, M5 38, M6 64. There's no app CSS.
- Phase 4 in progress: the web capture of the same 91 states, the comparison against the Swift set, the checklist's
  Web column, and the DX write-up.
- Fidelity: SF Symbols draw at UIKit's exact geometry (UIImage.size and baseline match the probe 714/714). Locally
  they use Apple's outlines from the iOS 18 runtime (apple-assets/, git-ignored); on GitHub, open glyphs fitted to the same
  geometry. The SF fonts follow the same split: Apple's iOS 18 fonts locally, at CoreText's weights, optical size and
  tracking; elsewhere a measured open fallback (Inter, Nunito, Roboto Mono, Source Serif 4). Probe-measured fixes since
  then cover the label line pitch, subtitle cells and list section spacing.
- Phase 5: Settings meets the no-app-CSS bar.
