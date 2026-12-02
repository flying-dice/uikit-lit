/**
 * <ui-view-controller> — UIViewController + its UINavigationItem + toolbarItems.
 *
 * navigationItem: title, prompt, large-title-display-mode, back-button-title,
 *   back-button-display-mode, hides-back-button, item-style (navigator | browser | editor)
 * Light-DOM slots forwarded into the bars:
 *   slot="leading-items"  → navigationItem.leftBarButtonItems
 *   slot="trailing-items" → navigationItem.rightBarButtonItems
 *   slot="title-view"     → navigationItem.titleView
 *   slot="center-items"   → navigationItem.centerItemGroups
 *   slot="search"         → navigationItem.searchController's search bar (stacked)
 *   slot="toolbar-items"  → toolbarItems
 * Content scrolls under translucent bars with automatic content insets
 * (UIScrollView.contentInsetAdjustmentBehavior = .automatic) and drives the large-title
 * collapse and scroll-edge appearance, like UIKit.
 */
import type { CGSize, NSDirectionalEdgeInsets } from '../../foundation/geometry.js';
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIView, define, closestKind, uikitKind, type UIKitKind } from '../../foundation/view.js';
import type { UITraitCollection } from '../../foundation/trait-collection.js';
import { cssColor, type UIColor } from '../../foundation/color.js';
import type { UINavigationItemLargeTitleDisplayMode, UINavigationItemBackButtonDisplayMode, UINavigationItemStyle } from '../organisms/navigation-bar.js';
import type { UINavigationController } from './navigation-controller.js';
import { UISheetPresentationController, UIPopoverPresentationController, presentController, dismissController, presentedController, presentingController, presentationControllerFor, syncModality, type UIPresentationController, type UIPresentable, type UIPresentableController, type UIViewControllerPresentationStyle } from './presentation-controller.js';
import type { UISplitViewController } from './split-view-controller.js';
import type { UITabBarController } from './tab-bar-controller.js';
import '../organisms/navigation-bar.js';
import '../organisms/toolbar.js';
import { UIBarButtonItem } from '../molecules/bar-button-item.js';
import '../molecules/content-unavailable-view.js';
import type { UIContentUnavailableConfiguration } from '../molecules/content-unavailable-configuration.js';
import { UINavigationItem } from './navigation-item.js';
import type { UISearchController } from './search-controller.js';

/** UIContentUnavailableConfigurationState */
export interface UIContentUnavailableConfigurationState { traitCollection: UITraitCollection; searchText: string | null }

export class UIViewController extends UIView {
  static [uikitKind]: UIKitKind = 'viewController';
  static override properties = {
    ...UIView.properties,
    title: {},
    prompt: {},
    largeTitleDisplayMode: { attribute: 'large-title-display-mode' },
    backButtonTitle: { attribute: 'back-button-title' },
    backButtonDisplayMode: { attribute: 'back-button-display-mode' },
    hidesBackButton: { type: Boolean, attribute: 'hides-back-button' },
    leftItemsSupplementBackButton: { type: Boolean, attribute: 'left-items-supplement-back-button' },
    hidesSearchBarWhenScrolling: { type: Boolean, attribute: 'hides-search-bar-when-scrolling', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    preferredSearchBarPlacement: { attribute: 'preferred-search-bar-placement' },
    itemStyle: { attribute: 'item-style' },
    titleMenuProvider: { attribute: false },
    renamingText: { attribute: false },
    itemGroups: { attribute: false },
    viewBackgroundColor: { attribute: 'view-background-color' },
    // Reflected, so `view.scrolls = false` set in code applies the same styles as the attribute.
    scrolls: { type: Boolean, reflect: true, converter: { fromAttribute: (v: string | null) => v !== 'false', toAttribute: (v: boolean) => (v ? null : 'false') } },
    // Set by containers (navigationController / splitViewController / tabBarController):
    inNavigationController: { type: Boolean, attribute: 'in-navigation-controller' },
    resolvedBackTitle: { attribute: false },
    prefersLargeTitles: { attribute: false },
    isNavigationBarHidden: { attribute: false },
    isToolbarHidden: { attribute: false },
    showsDisplayModeButton: { attribute: false },
    contentOffsetY: { state: true },
    toolbarAtEdge: { state: true },
    contentUnavailable: { state: true },
  };
  override title = '';
  prompt: string | null = null;
  largeTitleDisplayMode: UINavigationItemLargeTitleDisplayMode = 'automatic';
  backButtonTitle: string | null = null;
  backButtonDisplayMode: UINavigationItemBackButtonDisplayMode = 'default';
  hidesBackButton = false;
  /** UINavigationItem.leftItemsSupplementBackButton: false (default) lets left bar items replace the back button. */
  leftItemsSupplementBackButton = false;
  /** UINavigationItem.hidesSearchBarWhenScrolling (false pins the search bar under the navigation bar). */
  hidesSearchBarWhenScrolling = true;
  /** UINavigationItem.preferredSearchBarPlacement (stacked under the bar; the integrated placements fall back to stacked). */
  preferredSearchBarPlacement: 'automatic' | 'inline' | 'stacked' | 'integrated' | 'integratedButton' | 'integratedCentered' = 'automatic';
  #searchController: UISearchController | null = null;
  /**
   * @internal The storage behind UINavigationItem.searchController (set it through `navigationItem`, as in UIKit): its
   * search bar goes under the navigation bar; its results controller over the content. Not named `searchController`,
   * so a subclass can keep its own `searchController` property, as Swift view controllers do.
   */
  get navigationSearchController(): UISearchController | null { return this.#searchController; }
  set navigationSearchController(sc: UISearchController | null) {
    const old = this.#searchController;
    if (old === sc) return;
    if (old) { old.searchBar.remove(); old.searchResultsController?.remove(); old.owner = null; }
    this.#searchController = sc;
    if (sc) {
      sc.owner = this;
      this.append(sc.searchBar);
      if (sc.searchResultsController) { sc.searchResultsController.slot = 'search-results'; this.append(sc.searchResultsController); }
    }
    this.requestUpdate();
  }
  itemStyle: UINavigationItemStyle = 'navigator';
  /** @internal Set through `navigationItem` (titleMenuProvider, renameDelegate, item groups); the bar reads them. */
  titleMenuProvider: (() => import('../../foundation/menu.js').UIMenu | null) | null = null;
  /** @internal */ renamingText: string | null = null;
  /** @internal */ itemGroups: import('../organisms/navigation-bar.js').UINavigationBarItemGroups | null = null;
  viewBackgroundColor: string | UIColor | null = null;
  scrolls = true;
  inNavigationController = false;
  resolvedBackTitle: string | null = null;
  prefersLargeTitles = false;
  isNavigationBarHidden = false;
  isToolbarHidden = true;
  showsDisplayModeButton = false;
  /** contentScrollView.contentOffset.y */
  contentOffsetY = 0;
  /** The content ends above the toolbar, none scrolls under it: UIKit draws the toolbar with its scroll-edge (transparent) appearance. */
  toolbarAtEdge = true;
  private reportedEdge: boolean | null = null;

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: absolute; inset: 0; overflow: hidden; }
    /* A view controller that becomes first responder (for key commands and undo) shows no focus ring. */
    :host(:focus) { outline: none; }
    .scroller { position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
    :host([scrolls=false]) .scroller { overflow: hidden; }
    /* A non-scrolling controller gives its content a definite height (a full-screen board or editor sizes to it). */
    :host([scrolls=false]) .inset { height: 100%; }
    .inset { min-height: 100%; box-sizing: border-box; display: flex; flex-direction: column; }
    /* In a navigation item the search field lines up with the large title (the layout margin), not UISearchBar's own 8 pt. */
    .search { --ui-m-search-bar-field-inset-h: var(--ui-m-layout-margin-horizontal, 16px); }
    /* A search bar stacked in a popover's navigation bar (XCUIElement frames): the 36 pt field 1 pt under the title row, 15 pt above the content, 16 pt in. */
    .search.in-popover ::slotted(*) { padding: 1px 16px 15px; }
    /* ...and the inset-grouped list starts at the bar bottom: its 35 pt first-section spacing is absorbed by the bar. */
    .search.in-popover { margin-bottom: -35px; }
    .search.pinned { position: sticky; z-index: 3; background: var(--_vc-bg, var(--ui-color-system-background)); }
    .body { position: relative; flex: 1 0 auto; display: flex; flex-direction: column; }
    .search-dim { position: absolute; inset: 0; z-index: 2; background: rgba(0, 0, 0, 0.2); }
    ::slotted(:not([slot])) { flex: none; }
    /* The content scroll view (a collection view added to view) fills the content area, as UIKit's fills the view. */
    /* It grows with its content inside .scroller, which scrolls; a finger (or wheel) that starts on it must reach
       .scroller, so its own overscroll-behavior: contain (right for a collection view that scrolls itself) is lifted. */
    ::slotted(ui-collection-view:not([slot])) { flex: 1 0 auto; overscroll-behavior: auto; }
    /* probe: the bar's origin is navigationBarTop (56.33 on iPhone 16 Pro — not the 62 pt safe-area inset); its background extends up behind the status bar */
    ui-navigation-bar { position: absolute; top: 0; left: 0; right: 0; padding-top: var(--ui-m-navigation-bar-top, var(--ui-safe-area-top, 0px)); --ui-safe-area-top-bar: var(--ui-m-navigation-bar-top); }
    ui-toolbar { position: absolute; left: 0; right: 0; bottom: 0; }
    .bar-layer { transition: opacity 0.25s; }
    .unavailable { position: absolute; left: 0; right: 0; }
  `];

  private didLoadView = false;

  /**
   * Called once, the first time the controller is connected (-[UIViewController viewDidLoad]). Subclasses build their
   * content here, e.g. with lit's `render(html`…`, this)` into the light DOM.
   */
  viewDidLoad(): void {}

  /**
   * @internal The safe area Auto Layout uses for this controller's view: its navigation bar (and large title), toolbar
   * and the window's insets, as UIKit's safeAreaInsets include the bars. A scroll view constrained under them gets
   * them as its adjusted content inset.
   */
  override autoLayoutSafeArea(): NSDirectionalEdgeInsets {
    const inset = this.renderRoot?.querySelector('.inset') as HTMLElement | null;
    if (!inset) return super.autoLayoutSafeArea();
    const style = getComputedStyle(inset);
    return { top: parseFloat(style.paddingTop) || 0, leading: 0, bottom: parseFloat(style.paddingBottom) || 0, trailing: 0 };
  }

  /**
   * @internal The layout margins Auto Layout uses for this controller's view: UIKit's systemMinimumLayoutMargins (16 pt
   * on iPhone, 20 pt on iPad, leading and trailing) inset from the safe area (insetsLayoutMarginsFromSafeArea), so
   * layoutMarginsGuide and readableContentGuide line up with the system's content edges.
   */
  override autoLayoutMargins(): NSDirectionalEdgeInsets {
    const own = (this as { directionalLayoutMargins?: NSDirectionalEdgeInsets | null }).directionalLayoutMargins;
    if (own) return own;
    const side = parseFloat(getComputedStyle(this).getPropertyValue('--ui-m-layout-margin-horizontal')) || 16;
    const safe = this.autoLayoutSafeArea();
    return { top: safe.top, leading: side, bottom: safe.bottom, trailing: side };
  }

  override connectedCallback() {
    // The role attribute the containers' slot rules match (a subclass has its own tag name).
    this.toggleAttribute('view-controller', true);
    super.connectedCallback();
    this.addEventListener('scroll', this.onContentScroll, true);
    this.loadViewIfNeeded();
  }
  override disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener('scroll', this.onContentScroll, true);
    this.edgeObserver?.disconnect(); this.edgeObserver = undefined; this.edgeObserved.clear();
  }
  private edgeObserver?: ResizeObserver;
  private edgeObserved = new Set<Element>();
  /** Whether the content ends above the bottom bars (toolbar, tab bar), which then draw their scroll-edge appearance; reported to the tab bar controller. */
  private syncScrollEdge() {
    const sv = this.contentScrollView;
    if (sv) { const edge = sv.scrollTop + sv.clientHeight >= sv.scrollHeight - 1; if (edge !== this.toolbarAtEdge) this.toolbarAtEdge = edge; }
    // A tab bar below this controller draws its scroll-edge (transparent) appearance when the content ends above it, as the toolbar does.
    if (this.toolbarAtEdge !== this.reportedEdge) { this.reportedEdge = this.toolbarAtEdge; this.dispatchEvent(new CustomEvent('scrollEdgeChange', { bubbles: true, composed: true, detail: { atEdge: this.toolbarAtEdge } })); }
  }

  /** loadViewIfNeeded(): runs viewDidLoad now if it hasn't run (it runs on first connect otherwise). */
  loadViewIfNeeded() {
    if (this.didLoadView) return;
    this.didLoadView = true;
    this.viewDidLoad();
    this.setNeedsUpdateContentUnavailableConfiguration();
  }
  /** UIViewController.isViewLoaded */
  get isViewLoaded(): boolean { return this.didLoadView; }

  /** -[UIViewController viewWillAppear:]: called by containers before the controller becomes visible. */
  viewWillAppear(_animated: boolean): void {}
  /** -[UIViewController viewDidAppear:]: called once the transition that showed the controller has finished. */
  viewDidAppear(_animated: boolean): void {}
  /** -[UIViewController viewWillDisappear:] */
  viewWillDisappear(_animated: boolean): void {}
  /** -[UIViewController viewDidDisappear:] */
  viewDidDisappear(_animated: boolean): void {}

  /** UIViewController.navigationItem: title, bar button items and back-button state as one object. */
  readonly navigationItem = new UINavigationItem(this);

  /** UIViewController.toolbarItems: shown in the navigation controller's toolbar (isToolbarHidden = false). */
  get toolbarItems(): HTMLElement[] { return [...this.children].filter((c): c is HTMLElement => c instanceof HTMLElement && c.slot === 'toolbar-items'); }
  set toolbarItems(items: HTMLElement[]) { this.setToolbarItems(items, false); }
  /** -[UIViewController setToolbarItems:animated:] */
  setToolbarItems(items: HTMLElement[], _animated: boolean) {
    for (const old of this.toolbarItems) if (!items.includes(old)) old.remove();
    for (const item of items) { item.slot = 'toolbar-items'; this.append(item); }
  }

  // ── Editing ──
  #editing = false;
  #editButtonItem: UIBarButtonItem | null = null;
  /** UIViewController.isEditing */
  get isEditing() { return this.#editing; }
  set isEditing(v: boolean) { this.setEditing(v, false); }
  /** -[UIViewController setEditing:animated:]: override to propagate (e.g. collectionView.isEditing = editing), calling super. */
  setEditing(editing: boolean, _animated: boolean) {
    this.#editing = editing;
    if (this.#editButtonItem) { this.#editButtonItem.systemItem = editing ? 'done' : 'edit'; }
  }
  /** UIViewController.editButtonItem: Edit ⇄ Done, toggling setEditing(_:animated:). */
  get editButtonItem(): UIBarButtonItem {
    if (!this.#editButtonItem) {
      const item = new UIBarButtonItem({ systemItem: this.#editing ? 'done' : 'edit' });
      item.addEventListener('primaryActionTriggered', () => this.setEditing(!this.#editing, true));
      this.#editButtonItem = item;
    }
    return this.#editButtonItem;
  }

  // ── Empty states ──
  contentUnavailable: UIContentUnavailableConfiguration | null = null;
  /** UIViewController.contentUnavailableConfiguration: an empty state over the content; null hides it. */
  get contentUnavailableConfiguration() { return this.contentUnavailable; }
  set contentUnavailableConfiguration(c: UIContentUnavailableConfiguration | null) { this.contentUnavailable = c; }
  #contentUnavailableUpdatePending = false;
  /**
   * updateContentUnavailableConfiguration(using:) (iOS 17): override to set contentUnavailableConfiguration from the
   * current state. UIKit calls it when the view first lays out, when traits change, and after
   * setNeedsUpdateContentUnavailableConfiguration().
   */
  updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState): void {}
  /** setNeedsUpdateContentUnavailableConfiguration(): asks for an update before the next frame (coalesced). */
  setNeedsUpdateContentUnavailableConfiguration() {
    if (this.#contentUnavailableUpdatePending) return;
    this.#contentUnavailableUpdatePending = true;
    queueMicrotask(() => {
      this.#contentUnavailableUpdatePending = false;
      this.updateContentUnavailableConfiguration(this.contentUnavailableConfigurationState);
    });
  }
  /** contentUnavailableConfigurationState: the traits (and search text) the configuration is updated for. */
  get contentUnavailableConfigurationState(): UIContentUnavailableConfigurationState {
    return { traitCollection: this.traitCollection, searchText: this.navigationItem.searchController?.searchBar.text ?? null };
  }
  protected override traitCollectionDidChange(previous: UITraitCollection) {
    super.traitCollectionDidChange(previous);
    if (this.didLoadView) this.setNeedsUpdateContentUnavailableConfiguration();
  }

  // ── Presentation (UIViewController.h) ──
  /** UIViewController.modalPresentationStyle */
  modalPresentationStyle: UIViewControllerPresentationStyle = 'automatic';
  /** UIViewController.sheetPresentationController: configure detents before presenting. */
  readonly sheetPresentationController = new UISheetPresentationController();
  /** UIViewController.popoverPresentationController: set sourceView before presenting with .popover. */
  readonly popoverPresentationController = new UIPopoverPresentationController();
  /** UIViewController.preferredContentSize: the size a popover shows this controller at (0 = the default for that side). */
  preferredContentSize: CGSize = { width: 0, height: 0 };
  #modalInPresentation = false;
  /** UIViewController.isModalInPresentation: blocks interactive dismissal (the sheet reports didAttemptToDismiss). */
  get isModalInPresentation() { return this.#modalInPresentation; }
  set isModalInPresentation(v: boolean) { this.#modalInPresentation = v; syncModality(this); }
  /** -[UIViewController presentViewController:animated:completion:] */
  present(vc: UIPresentableController, animated = true): Promise<void> { return presentController(this, vc, animated); }
  /** -[UIViewController dismissViewControllerAnimated:completion:] */
  dismiss(animated = true): Promise<void> { return dismissController(this, animated); }
  /** UIViewController.presentedViewController */
  get presentedViewController(): UIPresentable | null { return presentedController(this); }
  /** UIViewController.presentingViewController */
  get presentingViewController(): UIView | null { return presentingController(this); }
  /** UIViewController.presentationController: the presentation's controller (its delegate hears dismiss attempts). */
  get presentationController(): UIPresentationController { return presentationControllerFor(this); }


  // MARK: Child view-controller containment

  #parent: UIViewController | null = null;
  #children: UIViewController[] = [];
  /** UIViewController.children */
  get childViewControllers(): readonly UIViewController[] { return this.#children; }
  /** UIViewController.parent */
  get parentViewController(): UIViewController | null { return this.#parent; }
  /** addChild(_:) — records the relationship (calls willMove(toParent:)); add the child's view yourself, then call didMove(toParent:). */
  addChild(child: UIViewController) {
    if (child.#parent === this) return;
    child.removeFromParent();
    child.willMove(this);
    child.#parent = this;
    this.#children.push(child);
    child.setAttribute('child-view-controller', '');
  }
  /** removeFromParent() — call willMove(toParent: nil) and remove the child's view first, as in UIKit. */
  removeFromParent() {
    const p = this.#parent;
    if (!p) return;
    p.#children = p.#children.filter((c) => c !== this);
    this.#parent = null;
    this.removeAttribute('child-view-controller');
    this.didMove(null);
  }
  /** willMove(toParent:) override point. */
  willMove(_parent: UIViewController | null) {}
  /** didMove(toParent:) override point. */
  didMove(_parent: UIViewController | null) {}

  /**
   * transition(from:to:duration:options:animations:completion:) — swaps two children of this controller: `to`
   * takes `from`'s place in the view hierarchy, with a cross-dissolve when `options` includes it. Appearance
   * callbacks run on both.
   */
  async transition(from: UIViewController, to: UIViewController, duration: number, options: ('transitionCrossDissolve' | 'curveEaseInOut')[] = [], animations?: () => void, completion?: (finished: boolean) => void) {
    if (from.#parent !== this || to.#parent !== this) throw new Error('transition(from:to:) requires both view controllers to be children of the receiver');
    from.viewWillDisappear(true);
    to.viewWillAppear(true);
    from.after(to);
    animations?.();
    if (options.includes('transitionCrossDissolve') && duration > 0) {
      const opts = { duration: duration * 1000, easing: 'ease-in-out' };
      to.style.position = 'absolute'; to.style.inset = '0';
      await Promise.all([to.animate([{ opacity: 0 }, { opacity: 1 }], opts).finished, from.animate([{ opacity: 1 }, { opacity: 0 }], opts).finished]);
      to.style.position = ''; to.style.inset = '';
    }
    from.remove();
    from.viewDidDisappear(true);
    to.viewDidAppear(true);
    completion?.(true);
  }

  /**
   * UIViewController.view. A controller is a custom element and is its own root view, so view calls read as in
   * UIKit: `view.addSubview(collectionView)`, `view.backgroundColor`, `view.window`, `view.traitCollection`.
   */
  get view(): this { return this; }

  /** The nearest ancestor navigation controller (UIViewController.navigationController). */
  get navigationController(): UINavigationController | null { return closestKind(this, 'navigationController'); }
  /** The nearest ancestor split view controller (UIViewController.splitViewController). */
  get splitViewController(): UISplitViewController | null { return closestKind(this, 'splitViewController'); }
  /** The nearest ancestor tab bar controller (UIViewController.tabBarController). */
  get tabBarController(): UITabBarController | null { return closestKind(this, 'tabBarController'); }

  get showsLargeTitle() {
    const m = this.largeTitleDisplayMode;
    return this.inNavigationController && !this.isNavigationBarHidden && (m === 'always' || (m === 'automatic' && this.prefersLargeTitles));
  }

  /**
   * A collection view that scrolls itself (Auto Layout bounded it, e.g. above the keyboard) is the controller's content
   * scroll view: the navigation bar's large title collapses with its offset, as UIKit's does.
   */
  private onContentScroll = (e: Event) => {
    const t = e.target as HTMLElement;
    if (t instanceof HTMLElement && t.tagName === 'UI-COLLECTION-VIEW' && t.closest('[view-controller]') === this) { this.contentOffsetY = t.scrollTop; this.toolbarAtEdge = t.scrollTop + t.clientHeight >= t.scrollHeight - 1; }
  };
  private onScroll = (e: Event) => { const t = e.target as HTMLElement; this.contentOffsetY = t.scrollTop; this.toolbarAtEdge = t.scrollTop + t.clientHeight >= t.scrollHeight - 1; };

  /** The scroll container (UIViewController.contentScrollView). */
  /** The display-mode button's name, as iPadOS gives it: it hides the sidebar from the sidebar, else shows it. */
  #displayModeButtonLabel(): string {
    return (this.navigationController?.slot ?? this.slot) === 'primary' ? 'Hide Sidebar' : 'Show Sidebar';
  }

  get contentScrollView(): HTMLElement | null { return this.renderRoot.querySelector('.scroller'); }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.syncScrollEdge();
    // Content arrives and resizes after the first update (a diffable data source applies later): look again when it does.
    const sv = this.contentScrollView;
    this.edgeObserver ??= new ResizeObserver(() => requestAnimationFrame(() => this.syncScrollEdge()));
    for (const el of [sv, ...this.children]) if (el && !this.edgeObserved.has(el)) { this.edgeObserved.add(el); this.edgeObserver.observe(el); }
    // view.backgroundColor, else the content scroll view's background (it runs under the bars, as a UIKit scroll
    // view filling the view does), else systemBackground.
    const bg = cssColor(this.backgroundColor ?? this.viewBackgroundColor, 'var(--ui-content-scroll-view-background, var(--ui-color-system-background))');
    this.style.background = bg;
    this.style.setProperty('--_vc-bg', bg);
    // A pinned search bar (and its scope bar) is part of the safe area the empty state centres in, as in UIKit, where it
    // sits in the navigation bar.
    const search = this.renderRoot.querySelector('.search.pinned') as HTMLElement | null;
    if (search && !this.#searchObserver && typeof ResizeObserver !== 'undefined') {
      this.#searchObserver = new ResizeObserver(() => this.style.setProperty('--_vc-search-height', `${search.isConnected ? search.offsetHeight + (search.classList.contains('in-popover') ? 50 /* the empty state centres below the 52 pt search row (XCUIElement frames: list top 604 = popover top + 102) */ : parseFloat(getComputedStyle(search).marginBottom) || 0) : 0}px`));
    }
    if (search !== this.#observedSearch) {
      if (this.#observedSearch) this.#searchObserver?.unobserve(this.#observedSearch);
      if (search) this.#searchObserver?.observe(search);
      this.#observedSearch = search;
      if (!search) this.style.removeProperty('--_vc-search-height');
    }
  }
  #searchObserver: ResizeObserver | null = null;
  #observedSearch: HTMLElement | null = null;

  protected override render() {
    const sc = this.#searchController;
    // UISearchController.hidesNavigationBarDuringPresentation: on iPhone the bar slides away and the search bar moves up.
    const compactWidth = this.traitCollection.horizontalSizeClass === 'compact';
    // In regular width (iPad) the navigation bar is replaced, at its own position, by a bar holding the centred search
    // field, the Cancel button and the scope bar (no title).
    // A popover keeps its own navigation bar (UIKit does not replace it while searching), so only full-screen content integrates.
    let inPopover = false;
    for (let n: Node | null = this; n && !inPopover; n = n.parentNode ?? (n.getRootNode() instanceof ShadowRoot ? (n.getRootNode() as ShadowRoot).host : null)) inPopover = (n as Element).localName === 'ui-popover';
    // probe (iPhone): a search field under a sheet's navigation bar sits 9 pt higher (1 pt below the bar's title row) than under a full-screen bar's.
    let inSheet = false;
    for (let n: Node | null = this; n && !inSheet; n = n.parentNode ?? (n.getRootNode() instanceof ShadowRoot ? (n.getRootNode() as ShadowRoot).host : null)) inSheet = (n as Element).localName === 'ui-sheet';
    const searchLift = inSheet && compactWidth;
    const searchIntegrated = !!sc?.isActive && !compactWidth && !inPopover && this.inNavigationController && !this.isNavigationBarHidden;
    sc?.searchBar.toggleAttribute('integrated', searchIntegrated);
    const searchPresented = searchIntegrated || (!!sc?.isActive && sc.hidesNavigationBarDuringPresentation && compactWidth);
    const hasBar = this.inNavigationController && !this.isNavigationBarHidden;
    const showBar = hasBar && !searchPresented;
    const showToolbar = this.inNavigationController && !this.isToolbarHidden;
    const large = this.showsLargeTitle;
    const largeH = 52;
    const progress = large ? Math.min(1, Math.max(0, this.contentOffsetY / largeH)) : 0;
    const hasSearch = !!this.querySelector(':scope > [slot=search]');
    // A child view controller's safe area includes its parent's bars (UIKit propagates safeAreaInsets to children).
    const child = this.hasAttribute('child-view-controller');
    // Under the iPad floating tab bar a pushed screen's title takes its own row (the bar draws it; see ui-navigation-bar).
    const backShown = this.resolvedBackTitle !== null;
    // Compact search presentation (measured from UIKit): the search bar's top edge sits 5.67 pt above the status bar's bottom, its field 8 pt in; the
    // search bar's 10 pt field inset is 2 pt over that, hence 7.67 pt in all.
    const top = searchIntegrated ? 'var(--ui-m-navigation-bar-top, var(--ui-safe-area-top, 0px))' : searchPresented ? 'calc(var(--ui-safe-area-top, 0px) - 7.67px)' : showBar
      ? `calc(var(--ui-m-navigation-bar-top, var(--ui-safe-area-top, 0px)) + var(--ui-m-navigation-bar-height) + ${large ? `(var(--ui-m-navigation-bar-large-title-height)${backShown ? '' : ' + var(--ui-nav-large-extra, 0px)'})` : '0px'}${this.prompt ? ' + 34px' : ''}${backShown ? ' + var(--ui-nav-title-row, 0px)' : ''})`
      : child ? 'var(--_parent-content-top, var(--ui-safe-area-top, 0px))' : 'var(--ui-safe-area-top, 0px)';
    // The keyboard (reserved by the window while a text input is first responder) covers the bottom bars: the scroll view
    // insets its content by the keyboard's frame, as UIScrollView does when the keyboard appears.
    const barBottom = showToolbar ? 'calc(var(--ui-m-toolbar-height) + var(--ui-safe-area-bottom, 0px))'
      : child ? 'var(--_parent-content-bottom, var(--ui-safe-area-bottom, 0px))' : 'var(--ui-safe-area-bottom, 0px)';
    const bottom = child ? barBottom : `max(${barBottom}, var(--ui-keyboard-height, 0px))`;
    return html`
      <div class="scroller" part="content" @scroll=${this.onScroll}>
        <div class="inset" style="padding-top:${top};padding-bottom:${bottom}${child ? '' : `;--_parent-content-top:${top};--_parent-content-bottom:${bottom}`}">
          ${hasSearch && hasBar ? html`<div class="search ${inPopover ? 'in-popover ' : ''}${!this.hidesSearchBarWhenScrolling || searchPresented ? 'pinned' : ''}" style="top:${top}${searchLift ? ';transform:translateY(-9px);margin-bottom:-4px' : ''}"><slot name="search"></slot></div>` : nothing}
          ${sc ? html`<div class="body">
              <slot></slot>
              ${sc.isObscuringBackground ? html`<div class="search-dim" part="search-dimming" @click=${() => { sc.isActive = false; }}></div>` : nothing}
              ${sc.isShowingResults ? html`<slot name="search-results"></slot>` : nothing}
            </div>` : html`<slot></slot>`}
        </div>
      </div>
      ${showBar ? html`<ui-navigation-bar class="bar-layer" part="navigation-bar" .pushed=${backShown} .title=${this.title} .prompt=${this.prompt}
          .backButtonTitle=${this.hidesBackButton || (!this.leftItemsSupplementBackButton && !!this.querySelector(':scope > [slot=leading-items]')) ? null : this.resolvedBackTitle} .backButtonDisplayMode=${this.backButtonDisplayMode}
          .largeTitleDisplayMode=${this.largeTitleDisplayMode} .prefersLargeTitles=${this.prefersLargeTitles} item-style=${this.itemStyle}
          .titleMenuProvider=${this.titleMenuProvider} .renamingText=${this.renamingText} .itemGroups=${this.itemGroups}
          @renameCommit=${(e: CustomEvent<{ text: string }>) => { this.navigationItem.titleState.commitRenaming(e.detail.text); }} @renameCancel=${() => this.navigationItem.titleState.cancelRenaming()}
          .collapseProgress=${progress} ?at-scroll-edge=${this.contentOffsetY <= 0} extends-into-safe-area>
          ${this.showsDisplayModeButton ? html`<ui-bar-button-item slot="leading" image="sidebar.leading" accessibility-label=${this.#displayModeButtonLabel()}
              @primaryActionTriggered=${() => this.dispatchEvent(new CustomEvent('displayModeButtonTapped', { bubbles: true, composed: true }))}></ui-bar-button-item>` : nothing}
          <slot name="leading-items" slot="leading"></slot>
          <slot name="trailing-items" slot="trailing"></slot>
          <slot name="title-view" slot="title-view"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${this.title}</span></slot>
          <slot name="center-items" slot="center"></slot>
        </ui-navigation-bar>` : nothing}
      ${showToolbar ? html`<ui-toolbar class="bar-layer" part="toolbar" bar-position="bottom" ?at-scroll-edge=${this.toolbarAtEdge}><slot name="toolbar-items"></slot></ui-toolbar>` : nothing}
      ${this.renderContentUnavailable(hasSearch && hasBar && (!this.hidesSearchBarWhenScrolling || searchPresented) ? `calc(${top} + var(--_vc-search-height, 0px))` : top, bottom)}`;
  }

  private renderContentUnavailable(top: string, bottom: string) {
    const c = this.contentUnavailable;
    if (!c) return nothing;
    return html`<ui-content-unavailable-view class="unavailable" part="content-unavailable" style="top:${top};bottom:${bottom}" .configuration=${c}></ui-content-unavailable-view>`;
  }
}
define('ui-view-controller', UIViewController);
declare global { interface HTMLElementTagNameMap { 'ui-view-controller': UIViewController } }
