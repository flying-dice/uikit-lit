# UIKit catalog: Projects app vs uikit-lit

Every UIKit API the Projects app uses within the frozen parity scope ([DESIGN.md §0](DESIGN.md)), with its status
in uikit-lit. It comes from the design's component inventory (§7). Phase 2 of [plan.md](../../plan.md) is done when
every row the Swift build uses is ✅.

**Status:** ✅ present with UIKit semantics · 🟡 partial (the gap is noted) · ❌ missing · ⏸ deferred by §0 ·
➖ platform concern, not a kit API (persistence, date formatting, pasteboard) · 🚫 left out of the kit by decision

Screen codes follow DESIGN.md §7: PL Projects List · PE Project Editor · PH Project Home · RC Recent · ST Settings ·
BL Backlog · BD Board · ID Issue Detail · IE Issue Editor · LP Labels Picker · PT Pages Tree · PG Page · MP Move Page ·
SR Search · SB sidebar · ALL app-wide.

## Summary

| Area | ✅ | 🟡 | ❌ | ⏸ | 🚫 |
|---|---|---|---|---|---|
| App, scenes, state | 3 | 0 | 0 | 3 | 0 |
| Containers and presentation | 15 | 0 | 0 | 1 | 0 |
| Bars and menus | 12 | 0 | 0 | 3 | 0 |
| Collection views and cells | 20 | 0 | 0 | 1 | 0 |
| Controls, text and services | 18 | 0 | 0 | 1 | 2 |
| **Total** | **68** | **0** | **0** | **9** | **2** |

No ❌ or 🟡 rows remain. ⏸ rows are deferred on both platforms by DESIGN.md §0. The 🚫 rows are Dynamic Type, Bold Text and
Increase Contrast: the kit leaves them out by decision and renders iOS at its default settings, so the Swift app's
handling of those settings has no web counterpart.


## App, scenes and state (§7.1)

| UIKit API | Used in | Status | Notes / work |
|---|---|---|---|
| `UIKeyCommand` / `UICommand`, discoverability HUD | ALL, PT, editors | ✅ | `UIKeyCommand({ title, input, modifierFlags, action })` with `inputEscape` / arrows, `discoverabilityTitle`, `isEnabled`, `wantsPriorityOverSystemBehavior`; `keyCommands` on views and controllers, routed through the key window's responder chain; while a text input is editing it keeps plain keys and ⌘Z ⇧⌘Z ⌘X ⌘C ⌘V ⌘A unless a command `wantsPriorityOverSystemBehavior`; holding ⌘ shows the shortcuts HUD |
| `UndoManager` (responder chain, ⌘Z / ⇧⌘Z) | ALL | ✅ | `UndoManager` per window (`undoManager` on every view and controller): `registerUndo(target, handler)`, `setActionName`, grouping by event or explicit, undo / redo stacks with names, `levelsOfUndo`; ⌘Z / ⇧⌘Z go to the first responder that can perform `undo` / `redo`; `UIApplication.shared.sendAction(action, { to, from, for })` sends an action to a target or up the key window's responder chain |
| `registerForTraitChanges(_:handler:)` | BD, PG, ID, IE | ✅ | `view.registerForTraitChanges(['horizontalSizeClass'], (view, previous) => …)` on every view and view controller, `unregisterForTraitChanges` |
| `UIMenuBuilder` main menu | ALL | ⏸ | §0 |
| `UIWindowScene` state restoration, `NSUserActivity` | ALL | ⏸ | §0 |
| Multiple scenes | ALL (iPad) | ⏸ | §0 |
| `UserDefaults`, `Codable` JSON store | ALL | ➖ | Swift: `FileManager` atomic write. Web: IndexedDB, same JSON shape |

## Containers and presentation (§7.2)

| UIKit API | Used in | Status | Notes / work |
|---|---|---|---|
| `UITabBarController` `mode = .tabSidebar`, `tabs`, `selectedTab`, `isTabBarHidden` | root | ✅ | `tabs` (get / set), `selectedTab` (a `UITab`; markup `selected-tab`), `tab(forIdentifier:)`, `compactTabIdentifiers`, `isTabBarHidden` / `setTabBarHidden`, `delegate` (`shouldSelectTab`, `didSelectTab(_:previousTab:)`, `displayedViewControllersFor` per level, `displayOrderDidChangeFor`) |
| `UITab` identifier, title, image, subtitle, badgeValue, `preferredPlacement` | Recent, Settings, projects | ✅ | `new UITab({ title, image, identifier, viewControllerProvider })`, subtitle (shown in sidebar rows), badgeValue, `preferredPlacement` (`.sidebarOnly` leaves the floating bar only, as on iOS 18.2). `UISearchTab(viewControllerProvider)` has the system identifier `com.apple.UIKit.Search` |
| `UITabGroup` | Projects | ✅ | `new UITabGroup({ …, children, viewControllerProvider })`; `childTabs` (Swift `children`, renamed for the DOM), `selectedChild`, `displayOrder` / `displayOrderIdentifiers`, `managingNavigationController` (settable; the stack is built level by level from the group's view controller and the selected child's, through `displayedViewControllersFor`; popping to the group's screen reselects the group), `sidebarActions`. Dragging to reorder group children in the sidebar isn't wired yet |
| `UISearchTab` | Search | ✅ | |
| Sidebar delegate hooks (item tint, context menu), footer | SB | ✅ | `tabBarController.sidebar`: `delegate.itemFor` → `UITabSidebarItem` (`content`, `contentConfiguration` / `defaultContentConfiguration()`, `accessories`), `delegate.updateItem` (Swift `update:`; the Objective-C name avoids LitElement's `update`) on selection changes and `reconfigureItem(for:)`, `contextMenuConfigurationFor`, `sidebarVisibilityWillChange(_:animator:)` with `addCompletion`; `isHidden`; `footerContentConfiguration` as a row after the list; an overlaying sidebar closes after a selection |
| `UINavigationController` push / pop / large titles / toolbar / appearance callbacks | each tab, sheets | ✅ | Appearance callbacks added during dogfooding |
| `interactivePopGestureRecognizer.isEnabled` | PG edit | ✅ | `navigationController.interactivePopGestureRecognizer.isEnabled = false` turns the edge swipe off |
| `UIViewController.present(_:animated:)` / `dismiss(animated:)` | IE, PE, LP, MP, alerts | ✅ | `present(vc)` / `dismiss()` on view, navigation and tab bar controllers, configured by `modalPresentationStyle`, `sheetPresentationController`, `popoverPresentationController`, `isModalInPresentation`. `presentedViewController` / `presentingViewController`. Sheets and popovers reset safe areas for their content |
| `UISheetPresentationController` detents, grabber, selected detent | IE, PE, LP, MP | ✅ | `prefersScrollingExpandsWhenScrolledToEdge` to verify |
| `modalPresentationStyle` `.pageSheet` / `.formSheet` | IE, PE, MP | ✅ | |
| `UIPopoverPresentationController` (source view / item, adaptive sheet in compact) | LP, action sheets | ✅ | `sourceView` / `sourceItem` / `sourceRect`, `permittedArrowDirections`, sized by the presented controller's `preferredContentSize`; in compact width the popover presents as a sheet configured by `adaptiveSheetPresentationController` (`detents`, `prefersGrabberVisible`, `prefersScrollingExpandsWhenScrolledToEdge`) |
| `isModalInPresentation` | IE, PE | ✅ | |
| `presentationControllerDidAttemptToDismiss(_:)` | IE, PE | ✅ | Sheets dispatch `didAttemptToDismiss` when a swipe or tap outside is blocked by `isModalInPresentation` |
| `UIAlertController` `.alert` with text field, `preferredAction`; `.actionSheet` as a popover on iPad | ST, PT, ID, IE | ✅ | `new UIAlertController({ title, message, preferredStyle })`, `addAction(new UIAlertAction({ title, style, handler }))`, `addTextField(configurationHandler)`, `preferredAction` (Return triggers it), `popoverPresentationController.sourceView` / `sourceItem`; presented with `present(alert)` |
| Child view-controller containment (reader ⇄ editor cross-dissolve) | PG | ✅ | `addChild`, `removeFromParent`, `willMove` / `didMove(toParent:)`, `childViewControllers` / `parentViewController` (`children` / `parent` collide with DOM names), `transition(from:to:duration:options:)` with cross-dissolve; children take the parent's bar insets |
| `UIActivityViewController` | share, export | ⏸ | §0 |
| `UISplitViewController` | — | ➖ | Not used by the design (D3). Present in the kit; the simulator's Settings uses it |

## Bars and menus (§7.3)

| UIKit API | Used in | Status | Notes / work |
|---|---|---|---|
| `UINavigationItem` title, `largeTitleDisplayMode`, `hidesBackButton`, `prompt`, `titleView` | all | ✅ | |
| `UINavigationItem.searchController`, `hidesSearchBarWhenScrolling`, stacked placement | SR, LP | ✅ | `new UISearchController(resultsController)`: `searchBar` (placeholder, scopeButtonTitles), `isActive`, `searchResultsUpdater`, `delegate`, `obscuresBackgroundDuringPresentation`, `hidesNavigationBarDuringPresentation`, `automaticallyShowsCancelButton`, `scopeBarActivation`, results controller over the content; `navigationItem.searchController`, `hidesSearchBarWhenScrolling` (false pins it), `preferredSearchBarPlacement` (integrated placements fall back to stacked). Search suggestions and tokens not yet |
| `UIBarButtonItem` system items | PL, PT, ID, editors | ✅ | |
| `UIBarButtonItem` image + `menu` (tap shows the menu) | PL, PH, ID, PG, BL, BD | ✅ | |
| `UIBarButtonItem(primaryAction:menu:)` (tap acts, long-press shows the menu) | BL | ✅ | `new UIBarButtonItem({ primaryAction, menu })`: a tap performs the action, a 0.5 s press shows the menu; with only a menu, a tap shows it |
| `editButtonItem` + `setEditing(_:animated:)` | PT, PG, BL | ✅ | `editButtonItem` (Edit ⇄ Done), `isEditing`, `setEditing(_:animated:)` to override and propagate (e.g. `collectionView.isEditing`); `navigationItem` facade (`rightBarButtonItems`, `leftBarButtonItems`, `titleView`, …) and `toolbarItems` / `setToolbarItems` |
| Title-only items, `flexibleSpace` | BL, PG | ✅ | |
| `UIToolbar` (navigation toolbar) | BL edit | ✅ | |
| `UIMenu` / `UIAction`: inline, single selection, destructive, disabled, `keepsMenuPresented`, `state` | ALL | ✅ | `UIMenu.replacingChildren(_:)`, `UIAction.performWithSender(_:target:)` |
| `UIDeferredMenuElement.uncached` | assignee menus | ✅ | `new UIDeferredMenuElement(provider)` (cached) and `UIDeferredMenuElement.uncached(provider)`, resolved when the menu opens ("Loading…" while an asynchronous provider is pending) |
| `UIContextMenuConfiguration` (`previewProvider`, `actionProvider`, commit) | PL, PH, RC, BL, BD, PT, SR, SB | ✅ | `delegate.contextMenuConfigurationForItemsAt` on long-press (0.5 s) or right-click; `UIContextMenuConfiguration` with `previewProvider` and `actionProvider`; blurred backdrop with the preview card, or the source kept sharp; tapping the preview calls `willPerformPreviewActionForMenuWith` and the animator's completions run after dismissal. Multi-item menus are deferred (§0); the preview controller loads in place and sizes the preview with its `preferredContentSize` |
| `UISegmentedControl` with actions | IE, BD compact title | ✅ | `UISegmentedControl({ items | actions })`, `insertSegment({ withTitle | with | action, at, animated })`, `removeSegment`, `setTitle(_:forSegmentAt:)`, `setEnabled`, `setAction`; an action segment's handler runs on selection |
| `titleMenuProvider`, `renameDelegate`, `.editor` centre items | PG | ⏸ | §0 |
| Formatting bar (`inputAccessoryView`, `inputAssistantItem`) | IE, PG | ⏸ | §0 |
| `UIBarButtonItemGroup` | PG | ⏸ | Only for deferred centre items |

## Collection views and cells (§7.4)

| UIKit API | Used in | Status | Notes / work |
|---|---|---|---|
| `UICollectionViewDiffableDataSource` + `NSDiffableDataSourceSnapshot` (`reconfigureItems`, `reorderingHandlers`) | all | ✅ | Data source, snapshots (append / insert / move / delete, `reconfigureItems`, `reloadItems`), ID-keyed apply that keeps the cells of unchanged items, `reorderingHandlers`. Differences don't animate yet |
| `UICollectionView.CellRegistration` / `SupplementaryRegistration` | all | ✅ | `new UICollectionView.CellRegistration(handler)`, `dequeueConfiguredReusableCell`, header and footer registrations (rendered as section header / footer text) |
| `NSDiffableDataSourceSectionSnapshot` (hierarchical, expand / collapse) | PT, MP | ✅ | `NSDiffableDataSourceSectionSnapshot` (append to parent, insert, delete, expand / collapse, level, parent, visibleItems, snapshot(of:)), `dataSource.apply(sectionSnapshot, { to })`, `snapshot({ for })`, `sectionSnapshotHandlers` (should / will expand and collapse, `snapshotForExpandingParent`); cells indent by level; the chevron (and ← / →) toggles, the row selects; header-style rows toggle |
| `UICollectionViewCompositionalLayout(sectionProvider:)` | all, BD | ✅ | `new UICollectionViewCompositionalLayout((index, environment) => section)`, re-evaluated on resize; list sections (`NSCollectionLayoutSection.list`) and grid / column / orthogonal sections mixed per section; `invalidateLayout()` runs the provider again, `collectionView` |
| `UICollectionLayoutListConfiguration` `.insetGrouped` / `.plain`, header and footer modes, separators | lists | ✅ | `collectionView.collectionViewLayout = UICollectionViewCompositionalLayout.list(config)`; `headerMode` / `footerMode` drive the supplementary provider. `delegate.didSelectItemAt` / `shouldSelectItemAt` / `didDeselectItemAt`, `indexPathForCell`, `selectItem(indexPath, { animated, scrollPosition })` (alias `selectItemAt`), `indexPathsForVisibleItems`, `cellForItem(at:)` (alias `cellForItemAt`), `deselectItem(at:animated:)`, `indexPathForItem(at:)`, `layoutAttributesForItem(at:)` (`.frame` in the collection view's coordinate space, as `session.location(in:)` reports) |
| `leadingSwipeActionsConfigurationProvider` / `trailing…` + `UISwipeActionsConfiguration` / `UIContextualAction` | PL, PH, RC, BL, SR, PT, ST | ✅ | Providers on `UICollectionLayoutListConfiguration`; drag to reveal, snap open, full swipe performs the first action, tap outside closes; `UIContextualAction` style, image, background colour, completion handler |
| `NSCollectionLayoutSection` readable-content insets, `interGroupSpacing`, orthogonal scrolling | inset-grouped screens, BD | ✅ | `orthogonalScrollingBehavior` (continuous, paging, groupPaging, groupPagingCentered with snap), `interGroupSpacing`, `contentInsets`, `contentInsetsReference` on list and compositional sections (`layoutMargins`: the collection view's 8 pt margins; `readableContent`: a centred 672 pt column, at least 8 pt in; measured against the Swift build); `UIView.readableContentGuide` for constraints. `visibleItemsInvalidationHandler` (visible items with frames in the scrolling content, offset, environment; alpha / transform settable), `scrollToItem(indexPath, { at, animated })`, `environment.container.effectiveContentSize`; orthogonal insets scroll with the content so neighbours peek; item `contentInsets`; `fractionalHeight` groups fill the collection view |
| `NSCollectionLayoutItem` / `Group` / `Size` | BD, PE | ✅ | Fractional / absolute / estimated dimensions; horizontal groups (grid rows, `count`), vertical groups; `interItemSpacing`, `interGroupSpacing`, `contentInsets` |
| `NSCollectionLayoutDecorationItem.background` | PE grids | ✅ | A grouped rounded background behind the section, with insets |
| `UICollectionViewListCell` accessories, `indentationLevel` | lists | ✅ | |
| `UICellAccessory` disclosure, outline, delete, multiselect, checkmark, label, detail, popUpMenu, customView | lists | ✅ | `UICellAccessory.disclosureIndicator()`, `.label(text)`, `.popUpMenu(menu)`, … factories. Interactions are separate rows (reorder, delete-when-editing). `.popUpMenu(menu, { selectedElementDidChangeHandler })`: tapping the cell shows the menu from the accessory; single-selection menus show their selection |
| `.reorder` accessory + reordering interaction | PL, BL, PT | ✅ | `dataSource.reorderingHandlers` (`canReorderItem`, `didReorder` with initial / final snapshots and `sectionTransactions`; a move within an outline section keeps its tree) reorder by dragging, in or out of edit mode |
| `allowsMultipleSelectionDuringEditing`, multiselect batch actions | BL | ✅ | `allowsSelection`, `allowsSelectionDuringEditing`, `allowsMultipleSelectionDuringEditing` with UIKit's defaults; multiselect accessories; the batch-action toolbar is `setToolbarItems` + `setEditing` |
| `UICollectionViewCell` + custom `UIContentConfiguration` | BD cards, PE | ✅ | `<ui-collection-view-cell>` (subclassable) with `contentConfiguration` (`UIContentConfiguration.makeContentView()` → `UIContentView`, reused per configuration type) or subviews in `contentView`; tap selection and context menus. `UICellConfigurationState` carries `traitCollection`; `updateConfiguration(using:)`, `configurationUpdateHandler`, `setNeedsUpdateConfiguration()`; content configurations follow `updated(for:)`; `UIBackgroundConfiguration.updated(for:)` |
| `UIListContentConfiguration` styles, image properties, `textProperties` overrides | lists | ✅ | `cell.defaultContentConfiguration()` / `cell.contentConfiguration`: text, secondary text and image properties (font, colour, lines, transform; tint, corner radius, maximum and reserved size, `preferredSymbolConfiguration`), `attributedText` / `secondaryAttributedText` (runs and image attachments), text `alignment` (natural / center / justified), paddings, side by side |
| `UIListContentView` standalone | PH | ✅ | |
| `UIBackgroundConfiguration` (`cornerRadius`, `.clear()`) | BD cards | ✅ | `UIBackgroundConfiguration.listCell()` / `.clear()` with `backgroundColor`, `cornerRadius`, stroke, insets |
| `UICollectionViewDragDelegate` / `DropDelegate`, `UIDragItem`, `localContext`, drop proposals | BL, BD, PT | ✅ | `dragDelegate.itemsForBeginning`, `dropDelegate.dropSessionDidUpdate` / `performDrop` / `canHandle`, `UIDragItem.localObject`, `NSItemProvider`, `UICollectionViewDropProposal` (move / copy / forbidden; insert at / into), coordinator with source index paths; lifted preview, collapsing source, insertion gap, auto-scroll, Esc cancels; across collection views (board columns). Dragging to other apps is deferred (§0). Also `itemsForAddingTo` (a second pointer adds cards), `dropSessionDidEnter` / `DidExit`, `dropSessionDidEnd` to every view entered, `UIDragPreviewParameters` (`visiblePath` clips the lifted cell); the preview is the cell itself |
| `collectionView(_:performPrimaryActionForItemAt:)` | lists, BD | ✅ | Fires on tap outside editing, also with `allowsSelection = false` |
| Single selection by default | lists | ✅ | Added during dogfooding |
| Spring loading, multiple-selection pan | PT, BL | ⏸ | §0 |

## Controls, text and system services (§7.5)

| UIKit API | Used in | Status | Notes / work |
|---|---|---|---|
| `UIContentUnavailableConfiguration` `.empty()` / `.search()` with button; `contentUnavailableConfiguration` on controllers | PL, RC, BL, BD, PT, PG, SR, ST, LP | ✅ | `UIContentUnavailableConfiguration.empty()` / `.search()` with image, text, secondary text, `button` (style) and `buttonProperties.primaryAction`; `contentUnavailableConfiguration` on view controllers overlays the content area; `textProperties` / `secondaryTextProperties` (font, colour) |
| `UIContentUnavailableView` as a collection view's `backgroundView` | BD | ✅ | `collectionView.backgroundView = new UIContentUnavailableView(config)`; `UIContentUnavailableView.configuration` takes a `UIContentUnavailableConfiguration` (`.empty()`, `.loading()`, `.search()`) |
| `UISearchBar` scopes | SR | ✅ | `scope-button-titles`, `selectedScopeButtonIndexDidChange`; `delegate: UISearchBarDelegate` (`textDidChange`, `searchBarSearchButtonClicked`, cancel, begin / end editing, scope), `autocapitalizationType` |
| `UITextView` (editable / selectable, attributed text, links, non-scrolling in cells) | ID, IE, PG | ✅ | `<ui-text-view>`: plain-text editing (self-sizing when `isScrollEnabled = false`), read-only `attributedText` with paragraph styles, fonts, colours, backgrounds, headings and links; delegate `textViewDidChange` / begin / end and `primaryActionFor` for links. Find interaction deferred (§0). `UITextItem.content` (`link`, `textAttachment`), `primaryActionFor`, `menuConfigurationFor` → `UITextItemMenuConfiguration` (long press / right click on a link), inline attachments; `textContainerInset` and `textContainer.lineFragmentPadding`; `UITextInput` positions and `selectedTextRange` (`beginningOfDocument`, `endOfDocument`, `textRange(from:to:)`, `position(from:offset:)`, `replace(_:withText:)`); `editMenuForTextIn` through `UIEditMenuInteraction` (secondary click / long press: the vertical menu at the pointer) with Cut / Copy / Paste / Select All suggested |
| `UITextField` placeholder, autocapitalization, return key, clear button | PE, IE, BL, alerts | ✅ | `UITextFieldDelegate`: `textFieldShouldReturn`, begin / end editing, `shouldChangeCharactersIn(textField, range, string)` (typing, pasting and deleting; false keeps the text) |
| `UIDatePicker` `.compact` and `.inline`, `.date` mode | ID, IE | ✅ | `<ui-date-picker>` date mode: `.compact` (capsule → popover calendar) and `.inline` (month calendar), `minimumDate` / `maximumDate`, `valueChanged` |
| `UISwitch`, `UIButton.Configuration` (`.plain`, `.filled`), `UIProgressView` | IE, BD, ID, PH | ✅ | |
| `UILabel` text style, colour, lines | ALL | ✅ | `attributedText` (runs, paragraph styles, attachments; links drawn but not interactive) |
| `UIImageView`, `UIImage(systemName:)` + `SymbolConfiguration` | ALL | ✅ | UIKit's SF Symbols geometry for every weight and scale (`UIImage.size` / `baselineOffsetFromBottom` exact against the probe); Apple's outlines locally (apple-assets/), open glyphs fitted to the same geometry elsewhere. Hierarchical rendering 🟡 (renders monochrome) |
| `UIStackView` | BD cards, PE, PH | ✅ | `new UIStackView([views])`, `axis`, `spacing`, `alignment` (incl. baselines), `distribution` (fill, fillEqually, fillProportionally, equalSpacing, equalCentering), layout-margins-relative arrangement; hidden subviews drop out; `setCustomSpacing(_:after:)` / `customSpacing(after:)` |
| Semantic and system colours, text styles (at the default size) | ALL | ✅ | |
| `UIFont.preferredFont`, monospaced digits | ALL | ✅ | `UIFont.preferredFont(forTextStyle:)`, `systemFont`, `monospacedSystemFont`, `monospacedDigitSystemFont` / `withMonospacedDigits()` (tabular figures), `withWeight` / `withDesign` / `withSize`; labels, text fields, text views, buttons and list content take a `UIFont` or a font name. Apple's iOS 18 fonts locally (apple-assets/), at CoreText's wght / opsz / trak; a measured open fallback (Inter, Nunito, Roboto Mono, Source Serif 4) elsewhere |
| Dynamic Type: `preferredContentSizeCategory`, `UIFontMetrics`, `adjustsFontForContentSizeCategory` | — | 🚫 | Not supported, by decision: text styles are fixed at UIKit's default size. The Swift app's accessibility-size layouts have no web counterpart |
| Increase Contrast and Bold Text: `accessibilityContrast`, `legibilityWeight`, high-contrast colour variants | — | 🚫 | Not supported, by decision: the kit renders iOS at its default settings, in light and dark |
| Auto Layout: `NSLayoutConstraint.activate`, layout anchors, `layoutMarginsGuide` / `safeAreaLayoutGuide` / `keyboardLayoutGuide`, priorities, hugging / compression, `intrinsicContentSize` | PE cells, PH summary, QuickAdd | ✅ | Cassowary (kiwi.js) per layout host, priorities as exponential strengths; intrinsic sizes measured (or declared); self-sizing cells; constant sizes inside stack views size in place; `addSubview` / `superview`. Cells are built with `new`, so their initializers can add subviews; `CellRegistration` takes the cell class; `systemLayoutSizeFitting(_:withHorizontalFittingPriority:verticalFittingPriority:)` with `UIView.layoutFittingCompressedSize` / `ExpandedSize`; a collection view constrained under its controller's bars gets them as its `adjustedContentInset` (`contentInsetAdjustmentBehavior`) |
| `UIGraphicsImageRenderer`, `UIBezierPath`, `UIColor.setFill()`, `UIImage.draw(in:)` / `withTintColor` / `size` | project tiles, avatars | ✅ | Records vector drawing into an SVG image (symbols draw synchronously); colours resolve against the format's traits; `UITraitCollection { traits in … }` mutations closure |
| `UIImageAsset` (variants per appearance) | project tiles, avatars | ✅ | `register(_:with:)`, `image(with:)`; image views and list content switch variants when their appearance changes |
| `NSCollectionLayoutSection.list(using:layoutEnvironment:).contentInsets` | PE grids | ✅ | Inset-grouped sections report the width-stepped layout-margin inset (probe: list-width-* fixtures) |
| Accessibility API: `accessibilityLabel` / `Value` / `Traits`, `UIAccessibilityCustomAction`, announcements | ALL | ✅ | `accessibilityLabel` / `Value` / `Hint` / `Traits`, `isAccessibilityElement`, `accessibilityCustomActions` (menu from the ContextMenu key or ⇧F10), `UIAccessibility.post('announcement', …)`, reduce-motion / transparency / contrast queries |
| `NSAttributedString` markdown rendering (text styles, links, code background) | ID, PG | ✅ | `NSAttributedString` / `NSMutableAttributedString` / `NSParagraphStyle` with font, colours, link, underline / strikethrough, paragraph indents and spacing, heading level. Both apps build it from markdown; `UITextView` renders it. Ranged edits (`addAttribute(_:value:range:)`, `setAttributes`, `replaceCharacters`, `attributedSubstring`, `enumerateAttribute`), `NSTextAttachment` (`new NSAttributedString({ attachment })`), `NSMutableParagraphStyle` with `tabStops` (hanging indents), `UIFontDescriptor.withSymbolicTraits` (bold, italic, monospace) |
| `UIPasteboard`, `UIApplication.open`, `RelativeDateTimeFormatter` / `Date.FormatStyle` | ID, PG, ALL | ➖ | `UIPasteboard.general.string` is a kit API (writes `navigator.clipboard`). Web: `window.open`, `Intl` (`string`, `strings`, `url`, `changeCount`; reads return the page's own last write) |
| `UIKeyboardLayoutGuide`, `keyboardDismissMode` | BL, IE, PG | ➖ | No software keyboard in the simulator |
| `UIFindInteraction`, search tokens, `UIFeedbackGenerator`, `UIPointerInteraction`, focus system | PG, SR, BD, ALL | ⏸ | §0 |
