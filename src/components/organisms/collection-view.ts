/**
 * <ui-collection-view> — UICollectionView with
 * UICollectionViewCompositionalLayout.list(using: UICollectionLayoutListConfiguration)
 * <ui-list-section> — one NSCollectionLayoutSection of that list (header/footer supplementaries).
 *
 *   <ui-collection-view list-appearance="insetGrouped">
 *     <ui-list-section header="Network" footer="…">
 *       <ui-collection-view-list-cell text="Wi-Fi" accessories="label:Home disclosureIndicator"></…>
 *     </ui-list-section>
 *   </ui-collection-view>
 *
 * Header/footer content uses the UIListContentConfiguration UIKit picks for the appearance
 * (groupedHeader/groupedFooter, plainHeader/plainFooter, sidebarHeader), or
 * prominentInsetGroupedHeader / extraProminentInsetGroupedHeader via `header-style`.
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { ContextConsumer, ContextProvider } from '@lit/context';
import { UIView, define, closestComposed, closestKind } from '../../foundation/view.js';
import { cssColor, type UIColor } from '../../foundation/color.js';
import { ContinuousCorners } from '../../foundation/continuous-corners.js';
import { CGRectMake, CGRectContainsPoint, CGRectGetMidX, CGRectGetMidY, type CGPoint, type CGRect, type CGSize } from '../../foundation/geometry.js';
import { listInsetForWidth } from '../../tokens/metrics.js';
import { listContext, defaultListEnvironment, listBackgroundColor, type ListEnvironment, type UICollectionLayoutListAppearance } from '../molecules/list-context.js';
import '../molecules/list-content-view.js';
import '../molecules/collection-view-list-cell.js';
import { UICollectionViewListCell } from '../molecules/collection-view-list-cell.js';
import type { UISwipeActionsConfiguration } from '../molecules/swipe-actions.js';
import { beginDrag, dragHostFor, liftedItemSlot, type UICollectionViewDragDelegate, type UICollectionViewDropDelegate } from './drag-and-drop.js';
import { contentInsetsReferenceCSS, type NSCollectionLayoutSection, type NSCollectionLayoutEnvironment, type UICollectionViewCompositionalLayoutSectionProvider } from './compositional-layout.js';
import { UICollectionViewInteractionController, type UISpringLoadedInteraction } from '../../foundation/spring-loading.js';
import type { UIContextMenuConfiguration, UIContextMenuInteractionCommitAnimator } from '../../foundation/menu.js';
import type { UIContextMenuView } from './context-menu.js';
import './context-menu.js';
import {
  IndexPath, UICollectionViewCellRegistration, UICollectionViewSupplementaryRegistration, elementKindSectionHeader, elementKindSectionFooter,
  type UICollectionViewDataSource,
} from './diffable-data-source.js';

/** UICollectionLayoutListConfiguration (UICollectionLayoutList.h) */
export class UICollectionLayoutListConfiguration {
  headerMode: 'none' | 'supplementary' | 'firstItemInSection' = 'none';
  footerMode: 'none' | 'supplementary' = 'none';
  showsSeparators = true;
  backgroundColor: string | UIColor | null = null;
  /** leadingSwipeActionsConfigurationProvider: actions revealed by swiping toward the trailing edge. */
  leadingSwipeActionsConfigurationProvider: ((indexPath: IndexPath) => UISwipeActionsConfiguration | null) | null = null;
  /** trailingSwipeActionsConfigurationProvider: actions revealed by swiping toward the leading edge. */
  trailingSwipeActionsConfigurationProvider: ((indexPath: IndexPath) => UISwipeActionsConfiguration | null) | null = null;
  constructor(public appearance: UICollectionLayoutListAppearance) {}
}

/** UICollectionViewCompositionalLayout (list layouts; section providers come with the board's custom layout). */
export class UICollectionViewCompositionalLayout {
  listConfiguration: UICollectionLayoutListConfiguration | null = null;
  /** init(sectionProvider:): the layout of each section, evaluated again when the collection view resizes. */
  constructor(public sectionProvider: UICollectionViewCompositionalLayoutSectionProvider | null = null) {}
  /** init(section:): one section layout for every section. */
  static withSection(section: NSCollectionLayoutSection) { return new UICollectionViewCompositionalLayout(() => section); }
  /** Decoration view classes by element kind (register(_:forDecorationViewOfKind:)). */
  readonly decorationViewClasses = new Map<string, new () => HTMLElement>();
  /** UICollectionViewLayout.collectionView: the collection view using this layout. */
  collectionView: UICollectionView | null = null;
  /**
   * invalidateLayout() — lays the sections out again: a section provider runs again for every section (say, after
   * the state it reads changed), as on a size or trait change.
   */
  invalidateLayout() {
    (this.collectionView?.dataSource as { invalidateLayout?: () => void } | null | undefined)?.invalidateLayout?.();
  }
  /**
   * register(_:forDecorationViewOfKind:) — the view class drawn for an NSCollectionLayoutDecorationItem of that kind
   * (e.g. a UICollectionReusableView subclass with a background colour and corner radius). Unregistered kinds
   * draw the grouped-style rounded background.
   */
  register(viewClass: new () => HTMLElement, forDecorationViewOfKind: string) { this.decorationViewClasses.set(forDecorationViewOfKind, viewClass); }
  /** +[UICollectionViewCompositionalLayout layoutWithListConfiguration:] */
  static list(configuration: UICollectionLayoutListConfiguration): UICollectionViewCompositionalLayout {
    const layout = new UICollectionViewCompositionalLayout();
    layout.listConfiguration = configuration;
    return layout;
  }
}

/** UICollectionViewDelegate: method names follow the Swift selector after the collection view argument. */
export interface UICollectionViewDelegate {
  /** collectionView(_:shouldBeginMultipleSelectionInteractionAt:) — a drag across cells (two-finger pan) selects them. */
  shouldBeginMultipleSelectionInteractionAt?(collectionView: UICollectionView, indexPath: IndexPath): boolean;
  /** collectionView(_:didBeginMultipleSelectionInteractionAt:) — typically turns on editing. */
  didBeginMultipleSelectionInteractionAt?(collectionView: UICollectionView, indexPath: IndexPath): void;
  /** collectionViewDidEndMultipleSelectionInteraction(_:) */
  collectionViewDidEndMultipleSelectionInteraction?(collectionView: UICollectionView): void;
  /** collectionView(_:shouldHighlightItemAt:): false gives the item no touch-down highlight, and so no selection. */
  shouldHighlightItemAt?(collectionView: UICollectionView, indexPath: IndexPath): boolean;
  /** collectionView(_:shouldSelectItemAt:) */
  shouldSelectItemAt?(collectionView: UICollectionView, indexPath: IndexPath): boolean;
  /** collectionView(_:didSelectItemAt:) */
  didSelectItemAt?(collectionView: UICollectionView, indexPath: IndexPath): void;
  /** collectionView(_:didDeselectItemAt:) */
  didDeselectItemAt?(collectionView: UICollectionView, indexPath: IndexPath): void;
  /** collectionView(_:canPerformPrimaryActionForItemAt:): false keeps an item from acting on tap (default true). */
  canPerformPrimaryActionForItemAt?(collectionView: UICollectionView, indexPath: IndexPath): boolean;
  /** collectionView(_:performPrimaryActionForItemAt:): tap or keyboard activation, whether or not selection changes. */
  performPrimaryActionForItemAt?(collectionView: UICollectionView, indexPath: IndexPath): void;
  /** collectionView(_:contextMenuConfigurationForItemsAt:point:): long-press or right-click on items. */
  contextMenuConfigurationForItemsAt?(collectionView: UICollectionView, indexPaths: IndexPath[], point: { x: number; y: number } | null): UIContextMenuConfiguration | null;
  /** collectionView(_:willPerformPreviewActionForMenuWith:animator:): the preview was tapped. */
  willPerformPreviewActionForMenuWith?(collectionView: UICollectionView, configuration: UIContextMenuConfiguration, animator: UIContextMenuInteractionCommitAnimator): void;
}

/** UICollectionView.ScrollPosition */
export type UICollectionViewScrollPosition = 'top' | 'centeredVertically' | 'bottom' | 'left' | 'centeredHorizontally' | 'right';

/** UICollectionViewLayoutAttributes: an item's place in the layout (`attributes.frame`). */
export class UICollectionViewLayoutAttributes {
  readonly representedElementCategory = 'cell' as const;
  constructor(readonly indexPath: IndexPath, readonly frame: CGRect) {}
  get size(): CGSize { return { ...this.frame.size }; }
  get center(): CGPoint { return { x: CGRectGetMidX(this.frame), y: CGRectGetMidY(this.frame) }; }
}

export class UICollectionView extends UIView {
  static override properties = {
    ...UIView.properties,
    listAppearance: { attribute: 'list-appearance' },
    showsSeparators: { type: Boolean, attribute: 'shows-separators', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    listBackgroundColor: { attribute: 'list-background-color' },
    isEditing: { type: Boolean, attribute: 'editing' },
    // Reflected, so `view.scrolls = false` set in code applies the same styles as the attribute.
    scrolls: { type: Boolean, reflect: true, converter: { fromAttribute: (v: string | null) => v !== 'false', toAttribute: (v: boolean) => (v ? null : 'false') } },
    allowsMultipleSelection: { type: Boolean, attribute: 'allows-multiple-selection' },
    allowsSelection: { type: Boolean, attribute: 'allows-selection', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    allowsSelectionDuringEditing: { type: Boolean, attribute: 'allows-selection-during-editing' },
    allowsMultipleSelectionDuringEditing: { type: Boolean, attribute: 'allows-multiple-selection-during-editing' },
  };
  listAppearance: UICollectionLayoutListAppearance = 'insetGrouped';
  showsSeparators = true;
  listBackgroundColor: string | UIColor | null = null;
  isEditing = false;
  scrolls = true;
  /** UICollectionView.allowsMultipleSelection: when false (the default), selecting a cell deselects the others. */
  allowsMultipleSelection = false;
  /** UICollectionView.allowsSelection: when false, taps don't select (performPrimaryActionForItemAt still fires). */
  allowsSelection = true;
  /** UICollectionView.allowsSelectionDuringEditing / allowsMultipleSelectionDuringEditing */
  allowsSelectionDuringEditing = false;
  allowsMultipleSelectionDuringEditing = false;

  /**
   * UICollectionView(frame:collectionViewLayout:). There is no frame: a collection view added to a view controller
   * fills it (what `frame: view.bounds` with a flexible autoresizing mask does in UIKit).
   */
  constructor(init: { collectionViewLayout?: UICollectionViewCompositionalLayout | null } = {}) {
    super();
    if (init.collectionViewLayout) this.collectionViewLayout = init.collectionViewLayout;
  }

  private performPrimaryAction(indexPath: IndexPath) {
    if (this.delegate?.canPerformPrimaryActionForItemAt?.(this, indexPath) === false) return;
    this.delegate?.performPrimaryActionForItemAt?.(this, indexPath);
  }

  static CellRegistration = UICollectionViewCellRegistration;
  static SupplementaryRegistration = UICollectionViewSupplementaryRegistration;
  static elementKindSectionHeader = elementKindSectionHeader;
  static elementKindSectionFooter = elementKindSectionFooter;

  /** UICollectionView.dataSource (set by UICollectionViewDiffableDataSource). */
  dataSource: UICollectionViewDataSource | null = null;
  /** UICollectionView.delegate */
  delegate: UICollectionViewDelegate | null = null;
  /** UICollectionView.dragDelegate / dropDelegate */
  dragDelegate: UICollectionViewDragDelegate | null = null;
  dropDelegate: UICollectionViewDropDelegate | null = null;
  /** UICollectionView.dragInteractionEnabled (false by default here, as on iPhone; set true to drag). */
  dragInteractionEnabled = false;
  #layout: UICollectionViewCompositionalLayout | null = null;
  /** UICollectionView.collectionViewLayout: a list layout sets the appearance, separators and background. */
  get collectionViewLayout(): UICollectionViewCompositionalLayout | null { return this.#layout; }
  set collectionViewLayout(layout: UICollectionViewCompositionalLayout | null) {
    if (this.#layout && this.#layout.collectionView === this) this.#layout.collectionView = null;
    this.#layout = layout;
    if (layout) layout.collectionView = this;
    this.requestUpdate();
    const c = layout?.listConfiguration;
    if (c) { this.listAppearance = c.appearance; this.showsSeparators = c.showsSeparators; this.listBackgroundColor = c.backgroundColor; }
  }
  /** @internal Set by the data source while reconfiguring, so dequeue hands back the item's existing cell. */
  reusableCellForNextDequeue: HTMLElement | null = null;
  /**
   * @internal Set by the data source for an item in a hierarchical section: dequeue gives the cell its outline level
   * before the registration handler runs, so the handler can still change it (`cell.indentationLevel = min(level, 6)`).
   */
  indentationLevelForNextDequeue: number | null = null;

  /** -[UICollectionView dequeueConfiguredReusableCellWithRegistration:forIndexPath:item:] */
  dequeueConfiguredReusableCell<C extends HTMLElement, I>(registration: UICollectionViewCellRegistration<C, I>, indexPath: IndexPath, item: I): C {
    const reuse = this.reusableCellForNextDequeue;
    this.reusableCellForNextDequeue = null;
    const cell = (reuse && registration.accepts(reuse) ? reuse : registration.makeCell()) as C;
    const level = this.indentationLevelForNextDequeue;
    this.indentationLevelForNextDequeue = null;
    if (level !== null && 'indentationLevel' in cell) (cell as C & { indentationLevel: number }).indentationLevel = level;
    if (cell instanceof UIView) cell.inheritTraitEnvironment(this.traitEnvironment);
    registration.handler(cell, indexPath, item);
    return cell;
  }
  /** -[UICollectionView dequeueConfiguredReusableSupplementaryViewWithRegistration:forIndexPath:] */
  dequeueConfiguredReusableSupplementary<V extends HTMLElement>(registration: UICollectionViewSupplementaryRegistration<V>, indexPath: IndexPath): V {
    const view = registration.makeView();
    if (view instanceof UIView) view.inheritTraitEnvironment(this.traitEnvironment);
    registration.handler(view, registration.elementKind, indexPath);
    return view;
  }
  /** UICollectionView.numberOfSections */
  get numberOfSections(): number { return this.sectionViews.length; }
  /** numberOfItems(inSection:) — `collectionView.numberOfItems(section)`. */
  numberOfItems(inSection: number): number {
    const ds = this.dataSource as (UICollectionViewDataSource & { snapshot?: () => { sectionIdentifiers: unknown[]; numberOfItemsInSection(s: unknown): number } }) | null;
    const snapshot = ds?.snapshot?.();
    if (snapshot) { const s = snapshot.sectionIdentifiers[inSection]; return s === undefined ? 0 : snapshot.numberOfItemsInSection(s); }
    const section = this.sectionViews[inSection];
    return section ? this.cells.filter((c) => c.parentElement === section).length : 0;
  }
  /** The section elements, in section order. */
  private get sectionViews(): Element[] {
    return [...this.children].filter((c) => c.localName === 'ui-list-section' || c.localName === 'ui-collection-layout-section');
  }
  /** -[UICollectionView supplementaryViewForElementKind:atIndexPath:]: a section's header or footer view. */
  supplementaryView(forElementKind: string, at: IndexPath): HTMLElement | null {
    const slot = forElementKind === elementKindSectionHeader ? 'header' : forElementKind === elementKindSectionFooter ? 'footer' : null;
    return slot ? this.sectionViews[at.section]?.querySelector<HTMLElement>(`:scope > [slot=${slot}]`) ?? null : null;
  }
  /** -[UICollectionView visibleSupplementaryViewsOfKind:] */
  visibleSupplementaryViews(ofKind: string): HTMLElement[] {
    return this.sectionViews.map((_, section) => this.supplementaryView(ofKind, new IndexPath(section, 0))).filter((v): v is HTMLElement => !!v);
  }
  /**
   * indexPath(forSupplementaryView:) — `collectionView.indexPathForSupplementaryView(header)`: the section of a header
   * or footer view (item 0), or null when the view isn't one of this collection view's supplementary views.
   */
  indexPathForSupplementaryView(view: HTMLElement): IndexPath | null {
    const section = this.sectionViews.indexOf(view.parentElement as HTMLElement);
    const slot = view.getAttribute('slot');
    return section >= 0 && (slot === 'header' || slot === 'footer') ? new IndexPath(section, 0) : null;
  }
  /**
   * layoutAttributesForItem(at:) — the item's frame in the collection view's coordinate space (points, with the
   * scrolled content's origin, as UIKit's bounds origin is the content offset), or null when it has no cell.
   */
  layoutAttributesForItem(indexPath: IndexPath): UICollectionViewLayoutAttributes | null {
    // A lifted item's slot is the gap where it will land.
    const lifted = liftedItemSlot(this);
    if (lifted && lifted.indexPath.section === indexPath.section && lifted.indexPath.item === indexPath.item) {
      return new UICollectionViewLayoutAttributes(indexPath, this.#frameInContent(lifted.element));
    }
    const cell = this.cellForItemAt(indexPath);
    return cell ? new UICollectionViewLayoutAttributes(indexPath, this.#frameInContent(cell)) : null;
  }
  /** indexPathForItem(at:) — the item whose cell contains a point in the collection view's coordinate space. */
  indexPathForItem(point: CGPoint): IndexPath | null {
    const cell = this.cells.find((c) => c.offsetWidth > 0 && CGRectContainsPoint(this.#frameInContent(c), point));
    if (cell) return this.indexPathForCell(cell);
    const lifted = liftedItemSlot(this);
    return lifted && CGRectContainsPoint(this.#frameInContent(lifted.element), point) ? lifted.indexPath : null;
  }
  #frameInContent(el: HTMLElement): CGRect {
    const r = this.getBoundingClientRect(), e = el.getBoundingClientRect();
    const k = r.width && this.offsetWidth ? r.width / this.offsetWidth : 1;
    return CGRectMake((e.left - r.left) / k + this.scrollLeft, (e.top - r.top) / k + this.scrollTop, e.width / k, e.height / k);
  }
  /** -[UICollectionView indexPathForCell:] */
  indexPathForCell(cell: HTMLElement): IndexPath | null {
    const id = this.dataSource?.itemForCell(cell);
    return id === undefined || id === null ? null : this.dataSource!.indexPath(id);
  }
  /** cellForItem(at:) — the visible cell for an item, or null. */
  cellForItem(indexPath: IndexPath): HTMLElement | null { return this.cellForItemAt(indexPath); }
  /** -[UICollectionView cellForItemAtIndexPath:] (the earlier name, kept as an alias of cellForItem(at:)). */
  cellForItemAt(indexPath: IndexPath): HTMLElement | null {
    const id = this.dataSource?.itemIdentifier(indexPath);
    return id === undefined || id === null ? null : this.dataSource!.cellForItem(id);
  }
  /** UICollectionView.indexPathsForSelectedItems */
  get indexPathsForSelectedItems(): IndexPath[] {
    return this.selectedCells.map((c) => this.indexPathForCell(c)).filter((p): p is IndexPath => !!p);
  }
  /**
   * selectItem(at:animated:scrollPosition:) — `collectionView.selectItem(indexPath, { animated: false, scrollPosition: [] })`.
   * Selects without calling the delegate, as in UIKit. Without multiple selection (in or out of editing, as set) it
   * deselects the others first; null clears the selection. A scroll position scrolls the item there (scrollToItem).
   */
  selectItem(indexPath: IndexPath | null, o: { animated?: boolean; scrollPosition?: UICollectionViewScrollPosition | UICollectionViewScrollPosition[] } = {}) {
    const multiple = this.isEditing ? this.allowsMultipleSelectionDuringEditing : this.allowsMultipleSelection;
    if (!multiple || indexPath === null) for (const c of this.selectedCells) c.isSelected = false;
    const cell = indexPath ? (this.cellForItemAt(indexPath) as UICollectionViewListCell | null) : null;
    if (cell) cell.isSelected = true;
    const positions = o.scrollPosition === undefined ? [] : Array.isArray(o.scrollPosition) ? o.scrollPosition : [o.scrollPosition];
    if (indexPath && positions.length) this.scrollToItem(indexPath, { at: positions, animated: o.animated });
  }
  /** The earlier name of selectItem(at:animated:scrollPosition:), kept as an alias. */
  selectItemAt(indexPath: IndexPath | null) { this.selectItem(indexPath); }

  /** UICollectionView.indexPathsForVisibleItems: the items whose cells are at least partly inside the visible bounds. */
  get indexPathsForVisibleItems(): IndexPath[] {
    const scroller = (this.scrollHeight > this.clientHeight + 1 ? this
      : (this.closest('ui-view-controller') as (HTMLElement & { contentScrollView?: HTMLElement | null }) | null)?.contentScrollView) ?? this;
    const bounds = scroller.getBoundingClientRect();
    return this.cells.filter((cell) => {
      const r = cell.getBoundingClientRect();
      // A cell in a horizontally scrolling section is visible only inside its row too.
      const row = (cell.parentElement as HTMLElement | null)?.shadowRoot?.querySelector('.items.row') as HTMLElement | null;
      const rb = row?.getBoundingClientRect() ?? bounds;
      return r.width > 0 && r.bottom > bounds.top && r.top < bounds.bottom && r.right > rb.left && r.left < rb.right;
    }).map((cell) => this.indexPathForCell(cell)).filter((p): p is IndexPath => !!p)
      .sort((a, b) => a.section - b.section || a.item - b.item);
  }

  /** Cells that belong to this collection view (not to one nested inside it). */
  get cells(): UICollectionViewListCell[] {
    // instanceof, not the tag: a UICollectionViewListCell subclass has its own tag name.
    return [...this.querySelectorAll('*')].filter((c): c is UICollectionViewListCell => c instanceof UICollectionViewListCell && c.closest('ui-collection-view') === this);
  }
  /** UICollectionView.indexPathsForSelectedItems, as cells. */
  get selectedCells(): UICollectionViewListCell[] { return this.cells.filter((c) => c.isSelected); }
  /**
   * scrollToItem(at:at:animated:) — `collectionView.scrollToItem(indexPath, { at: 'centeredHorizontally', animated })`.
   * Scrolls an orthogonal section's row for horizontal positions, and the vertical scroll container for vertical ones.
   */
  scrollToItem(indexPath: IndexPath, o: { at: UICollectionViewScrollPosition | UICollectionViewScrollPosition[]; animated?: boolean }) {
    const cell = this.cellForItemAt(indexPath);
    if (!cell) return;
    const positions = Array.isArray(o.at) ? o.at : [o.at];
    const behavior: ScrollBehavior = o.animated === false ? 'instant' : 'smooth';
    const scale = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return r.width && el.offsetWidth ? r.width / el.offsetWidth : 1; };
    const section = cell.parentElement as HTMLElement | null;
    const row = section?.shadowRoot?.querySelector('.items.row') as HTMLElement | null;
    const horizontal = positions.find((p) => p === 'left' || p === 'centeredHorizontally' || p === 'right');
    if (row && horizontal) {
      const k = scale(row), rr = row.getBoundingClientRect(), cr = cell.getBoundingClientRect();
      const x = (cr.left - rr.left) / k + row.scrollLeft, w = cr.width / k;
      const left = horizontal === 'left' ? x : horizontal === 'right' ? x + w - row.clientWidth : x + w / 2 - row.clientWidth / 2;
      row.scrollTo({ left: Math.max(0, left), behavior });
    }
    const vertical = positions.find((p) => p === 'top' || p === 'centeredVertically' || p === 'bottom');
    if (vertical) {
      const scroller = (this.scrollHeight > this.clientHeight + 1 ? this
        : (this.closest('ui-view-controller') as (HTMLElement & { contentScrollView?: HTMLElement | null }) | null)?.contentScrollView) ?? null;
      if (scroller) {
        const k = scale(scroller), sr = scroller.getBoundingClientRect(), cr = cell.getBoundingClientRect();
        // The last item of a section scrolls its trailing footer into view with it (the section's frame ends there).
        let next = cell.nextElementSibling;
        while (next && next.getAttribute('slot') === 'footer') next = next.nextElementSibling;
        const last = section && !next;
        const bottomEdge = last && section ? Math.max(cr.bottom, section.getBoundingClientRect().bottom) : cr.bottom;
        const y = (cr.top - sr.top) / k + scroller.scrollTop, h = (bottomEdge - cr.top) / k;
        // The visible area is the scroller less its content inset (the bars, or the keyboard's frame over the bottom).
        const pad = scroller.querySelector('.inset') ?? scroller.firstElementChild;
        const ps = pad ? getComputedStyle(pad) : null;
        const insetTop = ps ? parseFloat(ps.paddingTop) || 0 : 0, insetBottom = ps ? parseFloat(ps.paddingBottom) || 0 : 0;
        const visible = scroller.clientHeight - insetTop - insetBottom;
        const top = vertical === 'top' ? y - insetTop : vertical === 'bottom' ? y + h - insetTop - visible : y + h / 2 - insetTop - visible / 2;
        scroller.scrollTo({ top: Math.max(0, top), behavior });
      }
    }
  }

  /**
   * UIScrollView.contentInsetAdjustmentBehavior: with .automatic (the default), a collection view that Auto Layout
   * places under its controller's bars or the window's insets pads its content by the overlap, so the first row starts
   * below the navigation bar and the last clears the toolbar, as in UIKit. .never keeps the content at the edges.
   */
  contentInsetAdjustmentBehavior: 'automatic' | 'scrollableAxes' | 'never' | 'always' = 'automatic';
  #safeAreaOverlap = { top: 0, bottom: 0 };
  /** UIScrollView.adjustedContentInset: the content inset including the safe-area adjustment. */
  get adjustedContentInset(): { top: number; left: number; bottom: number; right: number } {
    const o = this.contentInsetAdjustmentBehavior === 'never' ? { top: 0, bottom: 0 } : this.#safeAreaOverlap;
    return { top: o.top, left: 0, bottom: o.bottom, right: 0 };
  }
  /** @internal Auto Layout reports how much of the safe area (bars, window insets) the collection view's frame covers. */
  adjustContentInsetForSafeArea(overlap: { top: number; bottom: number }) {
    if (overlap.top === this.#safeAreaOverlap.top && overlap.bottom === this.#safeAreaOverlap.bottom) return;
    this.#safeAreaOverlap = overlap;
    this.requestUpdate();
  }

  /**
   * UIScrollView.alwaysBounceVertical / alwaysBounceHorizontal: whether a scroll view rubber-bands on that axis when its
   * content fits. Browsers never rubber-band content that fits, which is UIKit's behaviour with false (the board sets
   * false so its paging row doesn't bounce vertically); true can't be shown here and changes nothing.
   */
  alwaysBounceVertical = false;
  alwaysBounceHorizontal = false;
  /**
   * UIScrollView.scrollsToTop: in UIKit a status-bar tap scrolls the one scroll view that has it. The web has no
   * status-bar tap, so it's kept for parity and does nothing.
   */
  scrollsToTop = true;

  /** UICollectionView.selfSizingInvalidation (cells always size to their content here; kept for parity). */
  selfSizingInvalidation: 'disabled' | 'enabled' | 'enabledIncludingConstraints' = 'enabled';

  /** @internal Context menus for template-rendered lists (no data source), e.g. a tab bar controller's sidebar. */
  contextMenuProvider: ((cell: HTMLElement) => UIContextMenuConfiguration | null) | null = null;

  /** Whether a cell of this collection view can be dragged (drag delegate + dragInteractionEnabled, or reordering handlers). */
  canBeginDrag(cell: HTMLElement): boolean { return dragHostFor(cell) === this; }
  /** Starts dragging a cell once its gesture is recognised (called by cells). */
  beginDrag(cell: HTMLElement, start: PointerEvent): boolean { return beginDrag(cell, start); }

  /**
   * Shows the context menu the delegate configures for a cell (UIContextMenuInteraction on collection views).
   * Called by list cells on long-press and right-click; returns false when there is no menu.
   */
  presentContextMenu(cell: HTMLElement, point: { x: number; y: number } | null = null): boolean {
    const indexPath = this.indexPathForCell(cell);
    const config = this.contextMenuProvider ? this.contextMenuProvider(cell)
      : indexPath ? this.delegate?.contextMenuConfigurationForItemsAt?.(this, [indexPath], point) : null;
    if (!config) return false;
    const view = document.createElement('ui-context-menu') as UIContextMenuView;
    view.configuration = config;
    view.source = cell;
    view.onCommit = (animator) => this.delegate?.willPerformPreviewActionForMenuWith?.(this, config, animator);
    const highlight = cell as HTMLElement & { isHighlighted?: boolean };
    highlight.isHighlighted = true;
    view.addEventListener('didDismiss', () => { highlight.isHighlighted = false; }, { once: true });
    (closestComposed(cell, 'ui-window') ?? document.body).append(view);
    requestAnimationFrame(() => view.present());
    return true;
  }

  /** deselectItem(at:animated:) — `collectionView.deselectItem(indexPath, { animated: false })` (also accepts the cell). */
  deselectItem(at: UICollectionViewListCell | IndexPath, _o: { animated?: boolean } = {}) {
    const cell = at instanceof IndexPath ? (this.cellForItemAt(at) as UICollectionViewListCell | null) : at;
    if (cell) cell.isSelected = false;
  }

  /** Whether a touch on this cell highlights it: selection allowed and collectionView(_:shouldHighlightItemAt:). */
  shouldHighlightCell(cell: HTMLElement): boolean {
    const selects = this.isEditing ? (this.allowsSelectionDuringEditing || this.allowsMultipleSelectionDuringEditing) : this.allowsSelection;
    if (!selects && !this.delegate?.canPerformPrimaryActionForItemAt && !this.delegate?.performPrimaryActionForItemAt) return false;
    const indexPath = this.indexPathForCell(cell);
    return !(indexPath && this.delegate?.shouldHighlightItemAt && !this.delegate.shouldHighlightItemAt(this, indexPath));
  }

  private onSelect = (e: Event) => {
    const cell = (e as CustomEvent<{ cell?: UICollectionViewListCell }>).detail?.cell;
    if (!cell || cell.closest('ui-collection-view') !== this) return;
    const indexPath = this.indexPathForCell(cell);
    const selects = this.isEditing ? (this.allowsSelectionDuringEditing || this.allowsMultipleSelectionDuringEditing) : this.allowsSelection;
    if (!selects || (indexPath && this.delegate?.shouldSelectItemAt && !this.delegate.shouldSelectItemAt(this, indexPath))) {
      cell.isSelected = false;
      if (indexPath && !this.isEditing) this.performPrimaryAction(indexPath);
      return;
    }
    const multiple = this.isEditing ? this.allowsMultipleSelectionDuringEditing : this.allowsMultipleSelection;
    if (!multiple) for (const c of this.cells) if (c !== cell && c.isSelected) c.isSelected = false;
    if (indexPath) {
      this.delegate?.didSelectItemAt?.(this, indexPath);
      if (!this.isEditing) this.performPrimaryAction(indexPath);
    }
  };

  /** Spring loading and the multiple-selection pan (foundation/spring-loading.ts), wired to this view's cells and delegate. */
  private cvInteractions = new UICollectionViewInteractionController<UICollectionViewListCell>({
    cells: () => this.cells,
    shouldBeginMultipleSelection: (cell) => { const p = this.indexPathForCell(cell); return !!p && this.delegate?.shouldBeginMultipleSelectionInteractionAt?.(this, p) === true; },
    didBeginMultipleSelection: (cell) => { const p = this.indexPathForCell(cell); if (p) this.delegate?.didBeginMultipleSelectionInteractionAt?.(this, p); },
    didEndMultipleSelection: () => this.delegate?.collectionViewDidEndMultipleSelectionInteraction?.(this),
    didSelect: (cell) => { const p = this.indexPathForCell(cell); if (p) this.delegate?.didSelectItemAt?.(this, p); },
    didDeselect: (cell) => { const p = this.indexPathForCell(cell); if (p) this.delegate?.didDeselectItemAt?.(this, p); },
  });
  /** addInteraction(UISpringLoadedInteraction): a drag held over a cell activates it (`handler` gets the cell as `context.target`). */
  get springLoadedInteraction(): UISpringLoadedInteraction | null { return this.cvInteractions.springLoaded; }
  set springLoadedInteraction(v: UISpringLoadedInteraction | null) { this.cvInteractions.springLoaded?.dragExit(); this.cvInteractions.springLoaded = v; }
  /** @internal A drag is over `cell`, or left (null); the HTML drag events below and the kit's own drag session call this. */
  springLoadHover(cell: UICollectionViewListCell | null) { this.cvInteractions.springHover(cell); }

  private cellFromEvent(e: Event): UICollectionViewListCell | null {
    const cells = this.cells;
    for (const el of e.composedPath()) if (el instanceof UICollectionViewListCell && cells.includes(el)) return el;
    return null;
  }
  private onDragOver = (e: Event) => { if (this.cvInteractions.springLoaded) this.springLoadHover(this.cellFromEvent(e)); };
  private onDragEnd = () => { if (this.cvInteractions.springLoaded) this.springLoadHover(null); };
  private touches = new Set<number>();
  private onPanDown = (e: Event) => {
    const pe = e as PointerEvent;
    if (pe.pointerType === 'touch') this.touches.add(pe.pointerId);
    // Shift-drag with a mouse, or two touches (UIKit's two-finger pan), start the multiple-selection pan.
    if (!this.delegate?.shouldBeginMultipleSelectionInteractionAt || !(pe.shiftKey || this.touches.size >= 2)) return;
    const cell = this.cellFromEvent(e);
    if (!cell || !this.cvInteractions.panBegin(cell)) return;
    // The pan owns this touch: the cell must not also start its own drag, swipe or tap.
    pe.stopPropagation(); pe.preventDefault();
    const move = (m: PointerEvent) => {
      const hit = this.cells.find((c) => { const r = c.getBoundingClientRect(); return m.clientY >= r.top && m.clientY <= r.bottom; });
      if (hit) this.cvInteractions.panMove(hit);
    };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      this.cvInteractions.panEnd();
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  private onTouchEnd = (e: Event) => { this.touches.delete((e as PointerEvent).pointerId); };

  private onDeselect = (e: Event) => {
    const cell = (e as CustomEvent<{ cell?: UICollectionViewListCell }>).detail?.cell;
    if (!cell || cell.closest('ui-collection-view') !== this) return;
    const indexPath = this.indexPathForCell(cell);
    if (indexPath) this.delegate?.didDeselectItemAt?.(this, indexPath);
  };

  private listProvider = new ContextProvider(this, { context: listContext, initialValue: defaultListEnvironment });

  static override styles = [UIView.baseStyles, css`
    :host { display: block; overflow: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
    :host([scrolls=false]) { overflow: visible; }
    .content { padding-bottom: var(--_bottom, 0); padding-top: var(--_top, 0); }
    /* backgroundView: behind the cells, filling the collection view; taps outside the cells reach it. */
    :host([has-background-view]) { position: relative; }
    :host([has-background-view]) .content { position: relative; z-index: 1; pointer-events: none; }
    :host([has-background-view]) .content ::slotted(*) { pointer-events: auto; }
    .background { position: absolute; inset: 0; z-index: 0; display: flex; flex-direction: column; }
    .background ::slotted(*) { flex: 1; }
  `];

  /** A scroll view has no intrinsic size (UIScrollView.intrinsicContentSize is noIntrinsicMetric on both axes). */
  override get intrinsicContentSize() { return { width: -1, height: -1 }; }

  private widthObserver?: ResizeObserver;
  private observedWidth = 0;

  override connectedCallback() {
    super.connectedCallback();
    this.addEventListener('didSelectItem', this.onSelect);
    this.addEventListener('didDeselectItem', this.onDeselect);
    this.addEventListener('dragover', this.onDragOver); this.addEventListener('dragleave', this.onDragEnd); this.addEventListener('drop', this.onDragEnd);
    this.addEventListener('pointerdown', this.onPanDown, true); this.addEventListener('pointerup', this.onTouchEnd); this.addEventListener('pointercancel', this.onTouchEnd);
    this.widthObserver ??= new ResizeObserver(([entry]) => {
      this.observedWidth = entry.contentRect.width;
      this.applyWidthInset();
      // Compositional sections size groups against the collection view's height (fractionalHeight).
      this.style.setProperty('--_cv-h', `${entry.contentRect.height}px`);
      this.dataSource?.invalidateLayout?.();
    });
    this.widthObserver.observe(this);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener('didSelectItem', this.onSelect);
    this.removeEventListener('didDeselectItem', this.onDeselect);
    this.removeEventListener('dragover', this.onDragOver); this.removeEventListener('dragleave', this.onDragEnd); this.removeEventListener('drop', this.onDragEnd);
    this.removeEventListener('pointerdown', this.onPanDown, true); this.removeEventListener('pointerup', this.onTouchEnd); this.removeEventListener('pointercancel', this.onTouchEnd);
    this.widthObserver?.disconnect();
  }

  /** The section inset tracks the list's own width (layout margins), not the window's. */
  private applyWidthInset() {
    if (!this.observedWidth) return;
    const inset = listInsetForWidth(this.traitCollection.metricIdiom, this.observedWidth);
    this.style.setProperty('--ui-m-list-inset-grouped-inset', `${inset}px`);
  }

  protected override layoutSubviews() {
    super.layoutSubviews();
    this.applyWidthInset();
  }

  /** -[UICollectionView setEditing:] (UICollectionView.isEditing, iOS 14) */
  setEditing(editing: boolean) { this.isEditing = editing; }

  protected override willUpdate(changed: PropertyValues) {
    super.willUpdate(changed);
    this.listProvider.setValue({ appearance: this.listAppearance, showsSeparators: this.showsSeparators, isEditing: this.isEditing } satisfies ListEnvironment);
  }

  protected override render() {
    // UIView.backgroundColor wins; list layouts use the list's background; other layouts default to systemBackground.
    const compositional = !!this.#layout?.sectionProvider && !this.#layout.listConfiguration;
    const background = this.backgroundColor ? cssColor(this.backgroundColor)
      : compositional ? 'var(--ui-color-system-background)' : cssColor(this.listBackgroundColor, listBackgroundColor(this.listAppearance));
    this.style.background = background;
    // As a view controller's content scroll view, the background also shows under the controller's bars.
    const parent = this.parentElement;
    if (parent && !this.slot && 'viewDidLoad' in parent) parent.style.setProperty('--ui-content-scroll-view-background', background);
    this.setAttribute('role', 'list');
    const grouped = this.listAppearance === 'grouped' || this.listAppearance === 'insetGrouped';
    return html`${this.#backgroundView ? html`<div class="background" part="background"><slot name="background"></slot></div>` : nothing}<div class="content" part="content" style="--_top:${this.adjustedContentInset.top}px;--_bottom:calc(${grouped ? 'var(--ui-m-list-grouped-section-spacing)' : '0px'} + ${this.adjustedContentInset.bottom}px)"><slot></slot></div>`;
  }

  #backgroundView: HTMLElement | null = null;
  /** UICollectionView.backgroundView — e.g. a UIContentUnavailableView for an empty board. */
  get backgroundView(): HTMLElement | null { return this.#backgroundView; }
  set backgroundView(view: HTMLElement | null) {
    if (view === this.#backgroundView) return;
    this.#backgroundView?.remove();
    this.#backgroundView = view;
    if (view) { view.slot = 'background'; this.append(view); }
    this.toggleAttribute('has-background-view', !!view);
    this.requestUpdate();
  }
}
define('ui-collection-view', UICollectionView);

export type ListHeaderStyle = 'automatic' | 'prominent' | 'extraProminent';

export class UIListSection extends UIView {
  static override properties = {
    ...UIView.properties,
    header: {},
    footer: {},
    headerStyle: { attribute: 'header-style' },
    headerMode: { attribute: 'header-mode' },
    collapsible: { type: Boolean },
    isExpanded: { type: Boolean, attribute: 'expanded', reflect: true },
    env: { state: true },
    listConfiguration: { attribute: false },
    layoutSection: { attribute: false },
  };
  header: string | null = null;
  footer: string | null = null;
  headerStyle: ListHeaderStyle = 'automatic';
  /** UICollectionLayoutListConfiguration.HeaderMode */
  headerMode: 'none' | 'supplementary' | 'firstItemInSection' = 'supplementary';
  /** Sidebar sections with an outline disclosure header. */
  collapsible = false;
  isExpanded = true;
  env: ListEnvironment = defaultListEnvironment;
  /**
   * The section's own UICollectionLayoutListConfiguration, when a section provider returned
   * NSCollectionLayoutSection.list(using:layoutEnvironment:): its appearance and separators apply to this section's
   * cells, and its swipe-action providers to their swipes.
   */
  listConfiguration: UICollectionLayoutListConfiguration | null = null;
  /** The NSCollectionLayoutSection a section provider returned (its contentInsetsReference moves the section in). */
  layoutSection: NSCollectionLayoutSection | null = null;
  private sectionListProvider = new ContextProvider(this, { context: listContext, initialValue: defaultListEnvironment });
  /** The list environment of this section's cells: the collection view's, with the section configuration applied. */
  get sectionEnvironment(): ListEnvironment {
    const c = this.listConfiguration;
    return c ? { ...this.env, appearance: c.appearance, showsSeparators: c.showsSeparators } : this.env;
  }
  private corners?: ContinuousCorners;

  constructor() {
    super();
    new ContextConsumer(this, { context: listContext, subscribe: true, callback: (e) => { this.env = e; } });
  }

  static override styles = [UIView.baseStyles, css`
    :host { display: block; }
    .cells { position: relative; }
    :host([appearance=insetGrouped]) .cells { margin-inline: var(--_section-inset, var(--ui-m-list-inset-grouped-inset)); }
    :host([appearance=grouped]) .cells::before, :host([appearance=grouped]) .cells::after {
      content: ''; position: absolute; left: 0; right: 0; height: var(--ui-hairline); background: var(--ui-color-separator); z-index: 1; }
    :host([appearance=grouped]) .cells::before { top: 0; }
    :host([appearance=grouped]) .cells::after { bottom: 0; }
    .header, .footer { padding-inline: var(--_section-inset, var(--ui-m-list-inset-grouped-inset)); }
    :host([appearance=insetGrouped]) .header, :host([appearance=insetGrouped]) .footer { padding-inline: calc(var(--_section-inset, var(--ui-m-list-inset-grouped-inset)) + var(--ui-m-list-inset-grouped-inset)); }
    :host([appearance=insetGrouped]) .header.prominent { padding-inline: calc(var(--_section-inset, var(--ui-m-list-inset-grouped-inset)) + var(--ui-m-list-prominent-header-leading)); }
    :host([appearance=plain]) .header { position: sticky; top: 0; z-index: 2; background: var(--ui-color-system-background); }
    /* headerTopPadding: above every plain section's header (probe: list-plain-sections); a plain list without headers
       starts at the content top. */
    :host([appearance=plain][has-header]) { padding-top: var(--ui-m-list-plain-header-top-padding); }
    /* A (inset-)grouped section with a header, after another section, starts 17.5 pt below it (probe:
       list-inset-grouped-sections); the first section's header starts at the top. */
    :host([appearance=grouped][has-header]:not(:first-of-type)),
    :host([appearance=insetGrouped][has-header]:not(:first-of-type)) { padding-top: var(--ui-m-list-grouped-header-section-spacing); }
    /* A header directly after a footer adds no spacing of its own (Issue editor: footer ends 498, "Details" header at 498). */
    :host([appearance=grouped][has-header][after-footer]:not(:first-of-type)),
    :host([appearance=insetGrouped][has-header][after-footer]:not(:first-of-type)) { padding-top: 0; }
    /* probe (iPad sidebar): a header after another section starts 10 pt below it. */
    :host([appearance^=sidebar][has-header]:not(:first-of-type)) { padding-top: 10px; }
    :host([appearance^=sidebar]) .header { padding-inline: calc(var(--ui-m-sidebar-cell-horizontal-inset) + var(--ui-m-sidebar-header-text-leading)) calc(var(--ui-m-sidebar-cell-horizontal-inset) + 12px); display: flex; align-items: center; cursor: default; }
    /* probe (iPad sidebar, Projects header): the collapse chevron's centre is 2.75 pt closer to the panel edge than the header padding puts it, as the cell outline chevron's */
    .chev { margin-inline-start: auto; margin-inline-end: -2.75px; transition: transform 0.25s; }
    .spacer { height: var(--ui-m-list-grouped-section-spacing); }
    /* After a section footer the footer's own bottom margin is the separation: a header-less section starts 17.67 pt below
       the footer (Settings: footer ends 529, next section starts 546.67), not a further 35 pt. The same after a custom
       (non-list) section, which has no implicit bottom gap of its own (Project editor: avatar section, then Name). */
    :host([after-footer]) .spacer { height: 17.67px; }
    /* A header-less first (in)set-grouped section sits flush with the content top under a large title (the Swift build's
       Projects list and Project Home: 152.3 pt on iPhone 16 Pro) and 35 pt below a standard bar (Issue Detail: 136 pt). */
    :host(:first-child[under-large-title]) .spacer { display: none; }
    /* Header and footer views from a supplementary registration sit where the header and footer text would. */
    ::slotted([slot=header]), ::slotted([slot=footer]) { display: block; padding-inline: var(--_section-inset, var(--ui-m-list-inset-grouped-inset)); }
    :host([appearance=insetGrouped]) ::slotted([slot=header]), :host([appearance=insetGrouped]) ::slotted([slot=footer]) { padding-inline: calc(var(--_section-inset, var(--ui-m-list-inset-grouped-inset)) + var(--ui-m-list-inset-grouped-inset)); }
    :host([appearance=plain]) ::slotted([slot=header]) { position: sticky; top: 0; z-index: 2; background: var(--ui-color-system-background); }
    :host(:not([expanded])) .cells { display: none; }
  `];

  protected override willUpdate(changed: PropertyValues) {
    super.willUpdate(changed);
    this.sectionListProvider.setValue(this.sectionEnvironment);
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.setAttribute('appearance', this.sectionEnvironment.appearance);
    this.toggleAttribute('has-header', (!!this.header && this.headerMode !== 'none') || !!this.querySelector(':scope > [slot=header]'));
    const prev = this.previousElementSibling as (UIListSection | null);
    this.toggleAttribute('after-footer', !!prev && (prev.localName !== 'ui-list-section' || !!prev.footer || !!prev.querySelector(':scope > [slot=footer]')));
    // A previous list section whose bottom contentInset the app set (`section.contentInsets.bottom = 0`): that inset is
    // the space before this section's header, in place of the default section spacing.
    const prevLayout = prev?.localName === 'ui-list-section' ? prev.layoutSection : null;
    if (prevLayout?.contentInsetsSetByApp && this.hasAttribute('has-header')) this.style.paddingTop = `${prevLayout.contentInsets.bottom}px`;
    else this.style.removeProperty('padding-top');
    const controller = closestKind(this, 'viewController') as (HTMLElement & { showsLargeTitle?: boolean; navigationSearchController?: unknown }) | null;
    // In a popover the first header-less grouped section sits flush under the bar too (Pages popover), except under a stacked search bar (Labels picker), which keeps the 35 pt overlap.
    this.toggleAttribute('under-large-title', !!controller?.showsLargeTitle || (!!closestComposed(this, 'ui-popover') && !controller?.navigationSearchController));
    // contentInsetsReference: the section's own inset is the list inset measured from that reference.
    const reference = this.layoutSection?.contentInsetsReference ?? 'automatic';
    if (reference === 'automatic' || reference === 'none' || reference === 'safeArea') this.style.removeProperty('--_section-inset');
    else this.style.setProperty('--_section-inset', `calc(var(--ui-m-list-inset-grouped-inset) + ${contentInsetsReferenceCSS(reference)})`);
    const cells = this.renderRoot.querySelector('.cells') as HTMLElement | null;
    if (cells && this.sectionEnvironment.appearance === 'insetGrouped') {
      if (!this.corners) { this.corners = new ContinuousCorners(cells, 10, 'continuous'); this.corners.attach(); }
    } else if (this.corners) { this.corners.detach(); this.corners = undefined; if (cells) cells.style.clipPath = ''; }
  }

  /** Marks the section's first row (the one a plain list draws a top separator on). */
  #markFirstCell = (e: Event) => {
    const rows = (e.target as HTMLSlotElement).assignedElements();
    // UIKit's .automatic top separator is not drawn at the very top of the list: only under a header or after another section
    // (probe: list-subtitle-lines, a headerless plain list, has none above its first row; list-plain, with a header, has one).
    const atListTop = !this.hasAttribute('has-header') && !this.previousElementSibling;
    rows.forEach((row, n) => row.toggleAttribute('first-in-section', n === 0 && !atListTop));
  };

  private headerConfig() {
    const a = this.sectionEnvironment.appearance;
    if (a === 'sidebar' || a === 'sidebarPlain') return 'sidebarHeader';
    if (a === 'insetGrouped' && this.headerStyle === 'prominent') return 'prominentInsetGroupedHeader';
    if (a === 'insetGrouped' && this.headerStyle === 'extraProminent') return 'extraProminentInsetGroupedHeader';
    if (a === 'plain') return 'plainHeader';
    return 'groupedHeader';
  }

  protected override render() {
    const a = this.sectionEnvironment.appearance;
    const grouped = a === 'grouped' || a === 'insetGrouped';
    const hasHeaderSlot = !!this.querySelector(':scope > [slot=header]');
    const headerCfg = this.headerConfig();
    const prominent = headerCfg.startsWith('prominent') || headerCfg.startsWith('extra');
    const sidebar = a.startsWith('sidebar');
    const header = this.header && this.headerMode !== 'none'
      ? html`<div class="header ${prominent ? 'prominent' : ''}" part="header" role="heading"
            @click=${() => { if (this.collapsible) this.isExpanded = !this.isExpanded; }}>
          <ui-list-content-view configuration=${headerCfg} .text=${this.header}></ui-list-content-view>
          ${sidebar && this.collapsible ? html`<ui-image-view class="chev" image="chevron.forward" point-size="14" symbol-weight="semibold" tint-color="tint"
              style="transform:rotate(${this.isExpanded ? 90 : 0}deg)"></ui-image-view>` : nothing}</div>`
      : grouped && !hasHeaderSlot ? html`<div class="spacer"></div>` : nothing;
    const footer = this.footer
      ? html`<div class="footer" part="footer"><ui-list-content-view configuration=${grouped ? 'groupedFooter' : 'plainFooter'} .text=${this.footer}></ui-list-content-view></div>`
      : nothing;
    return html`<slot name="header" @slotchange=${() => this.requestUpdate()}>${header}</slot>
      <div class="cells" part="cells" role="group"><slot @slotchange=${this.#markFirstCell}></slot></div>
      <slot name="footer">${footer}</slot>`;
  }
}
define('ui-list-section', UIListSection);

declare global {
  interface HTMLElementTagNameMap { 'ui-collection-view': UICollectionView; 'ui-list-section': UIListSection }
}
