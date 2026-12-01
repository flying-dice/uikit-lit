/**
 * <ui-tab-bar-controller> — UITabBarController (UITabBarController.h) with the iOS 18 tab API. Build it in code as in
 * Swift, or in markup:
 *
 *   const group = new UITabGroup({ title: 'Projects', image: 'square.stack.3d.up', identifier: 'projects', children: [],
 *     viewControllerProvider: () => projectsList });
 *   group.managingNavigationController = projectsNavigationController;
 *   const recent = new UITab({ title: 'Recent', image: 'clock', identifier: 'recent', viewControllerProvider: () => nav(new RecentViewController()) });
 *   const search = new UISearchTab(() => nav(new SearchViewController()));
 *   tabBarController.mode = 'tabSidebar';
 *   tabBarController.tabs = [group, recent, search, settings];
 *   tabBarController.compactTabIdentifiers = ['projects', 'recent', search.identifier];
 *   tabBarController.selectedTab = recent;
 *
 * <ui-tab>       — UITab: identifier, title, image, subtitle, badge-value, is-hidden, preferred-placement. Its content
 *                  is `viewControllerProvider` (built on first use) or its first element child.
 * <ui-tab-group> — UITabGroup: a sidebar section of tabs (`childTabs`, Swift's `children`). With a
 *                  managingNavigationController, the group shows that one stack, built level by level from the
 *                  selected tree: the group's own view controller, then the selected child's
 *                  (UITabBarControllerDelegate.displayedViewControllersFor can drop or replace a level).
 *                  `sidebarActions` appear as rows after the group's tabs in the sidebar.
 * <ui-search-tab>— UISearchTab (identifier `com.apple.UIKit.Search`, as the system assigns on iOS 18).
 *
 * mode: automatic | tabBar | tabSidebar. selected-tab: an identifier (markup form of selectedTab).
 * Compact width → bottom UITabBar (filtered by compactTabIdentifiers). Regular width on iPad → floating tab bar in
 * the navigation bar row and, with .tabSidebar / .automatic, a sidebar (tabBarController.sidebar).
 * Events: didSelectTab { identifier, tab }.
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIView, define, closestKind, closestComposed, isKind, uikitKind, type UIKitKind } from '../../foundation/view.js';
import { springEasing, systemTransitions } from '../../foundation/timing.js';
import { metric } from '../../tokens/metrics.js';
import { UIImage } from '../../foundation/image.js';
import { ContinuousCorners } from '../../foundation/continuous-corners.js';

const SIDEBAR_CORNER_RADIUS = 30;

// probe (iPad tabSidebar): the sidebar's hide button draws SF Symbol rectangle.line.horizontal.inset.top, which this
// extraction of the catalog does not carry. It is drawn here in the box UIImage gives sidebar.leading at 17 pt, large scale
// (30.5 x 24 pt, ink 25.4 x 19.4 pt at 2.5, 2.6): a 1.5 pt outline and a 1 pt, 11 pt long rule 3.7 pt below its top edge.
UIImage.registerSymbols({
  'rectangle.line.horizontal.inset.top': {
    viewBox: '0 0 30.5 24', width: 30.5 / 1.29, height: 24 / 1.29,
    // 6 pt up at large scale (24 pt box): a bar sits a symbol by its baseline, and this one is centred in its box
    baseline: 6 / 1.29,
    svg: '<rect x="3.25" y="3.4" width="23.9" height="17.85" rx="2.8" fill="none" stroke="currentColor" stroke-width="1.5"/>'
      + '<line x1="9.25" y1="6.3" x2="20.25" y2="6.3" stroke="currentColor" stroke-width="1"/>',
  },
});
import type { UITraitCollection } from '../../foundation/trait-collection.js';
import type { FloatingTab } from '../organisms/tab-bar.js';
import type { UIMenuAction, UIContextMenuConfiguration } from '../../foundation/menu.js';
import { UIListContentConfiguration } from '../molecules/list-content-configuration.js';
import type { UICellAccessory } from '../molecules/cell-accessory.js';
import type { UIBackgroundConfiguration } from '../molecules/collection-view-cell.js';
import type { UINavigationController } from './navigation-controller.js';
import type { UIViewController } from './view-controller.js';
import {
  UISheetPresentationController, UIPopoverPresentationController, presentController, dismissController, presentedController,
  presentingController, type UIPresentable, type UIPresentableController, type UIViewControllerPresentationStyle,
} from './presentation-controller.js';
import '../organisms/tab-bar.js';
import '../organisms/collection-view.js';
import '../molecules/collection-view-list-cell.js';

export type UITabPlacement = 'automatic' | 'default' | 'optional' | 'movable' | 'pinned' | 'fixed' | 'sidebarOnly';
export type UITabBarControllerMode = 'automatic' | 'tabBar' | 'tabSidebar';

/** UITab(title:image:identifier:viewControllerProvider:) */
export interface UITabInit {
  title?: string;
  image?: string | UIImage | null;
  identifier?: string;
  viewControllerProvider?: ((tab: UITab) => HTMLElement) | null;
}

export class UITab extends UIView {
  static override properties = {
    ...UIView.properties,
    identifier: {},
    title: {},
    subtitle: {},
    image: {},
    badgeValue: { attribute: 'badge-value' },
    isEnabled: { type: Boolean, attribute: 'is-enabled', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    isTabHidden: { type: Boolean, attribute: 'is-hidden' },
    preferredPlacement: { attribute: 'preferred-placement' },
  };
  identifier = '';
  override title = '';
  subtitle: string | null = null;
  image: string | UIImage | null = null;
  badgeValue: string | null = null;
  isEnabled = true;
  /** UITab.isHidden */
  isTabHidden = false;
  preferredPlacement: UITabPlacement = 'automatic';

  static override styles = [UIView.baseStyles, css`
    :host { position: absolute; inset: 0; display: none; }
    :host([data-selected]) { display: block; }
  `];

  constructor(init: UITabInit = {}) {
    super();
    if (init.title !== undefined) this.title = init.title;
    if (init.image !== undefined) this.image = init.image;
    if (init.identifier !== undefined) this.identifier = init.identifier;
    if (init.viewControllerProvider) this.viewControllerProvider = init.viewControllerProvider;
  }

  /** UITab.viewControllerProvider: builds the tab's view controller on first use. */
  viewControllerProvider: ((tab: UITab) => HTMLElement) | null = null;
  #providedViewController: HTMLElement | null = null;
  /** UITab.viewController: the provider's result (created once), else the tab's first element child. */
  get viewController(): HTMLElement | null {
    if (!this.#providedViewController && this.viewControllerProvider) this.#providedViewController = this.viewControllerProvider(this);
    if (this.#providedViewController) return this.#providedViewController;
    return this instanceof UITabGroup ? null : this.firstElementChild as HTMLElement | null;
  }
  /** UITab.parent */
  get parentGroup(): UITabGroup | null { return this.parentElement instanceof UITabGroup ? this.parentElement : null; }
  /** UITab.tabBarController */
  get tabBarController(): UITabBarController | null { return closestKind(this, 'tabBarController'); }
  /** In a group with a managing navigation controller, the tab's view controller is shown on that stack. */
  get isManaged(): boolean { return !!this.parentGroup?.managingNavigationController; }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    // Titles, images, badges and visibility show in the bars and sidebar.
    this.tabBarController?.requestUpdate();
  }
  protected override render() { return html`<slot></slot>`; }
}
define('ui-tab', UITab);

export class UISearchTab extends UITab {
  /** The identifier UIKit assigns a search tab on iOS 18. */
  static readonly identifier = 'com.apple.UIKit.Search';
  /** UISearchTab(viewControllerProvider:) */
  constructor(viewControllerProvider?: ((tab: UITab) => HTMLElement) | null) {
    super({ title: 'Search', image: 'magnifyingglass', identifier: UISearchTab.identifier, viewControllerProvider: viewControllerProvider ?? null });
  }
}
define('ui-search-tab', UISearchTab);

/** UITabGroup(title:image:identifier:children:viewControllerProvider:) */
export interface UITabGroupInit extends UITabInit { children?: UITab[] }

export class UITabGroup extends UITab {
  static override properties = {
    ...UITab.properties,
    sidebarAppearance: { attribute: 'sidebar-appearance' },
    allowsReordering: { type: Boolean, attribute: 'allows-reordering' },
  };
  sidebarAppearance: 'automatic' | 'inline' | 'rootSection' = 'automatic';
  allowsReordering = false;
  /** UITabGroup.sidebarActions: rows after the group's tabs in the sidebar (e.g. "New Project"). */
  sidebarActions: UIMenuAction[] = [];
  /** UITabGroup.displayOrderIdentifiers: the user's order for the children (sidebar reordering). */
  displayOrderIdentifiers: string[] = [];

  constructor(init: UITabGroupInit = {}) {
    super(init);
    if (init.children) this.childTabs = init.children;
  }

  /** UITabGroup.children (renamed: `children` is the DOM's). Assigning replaces the group's tabs, keeping instances. */
  get childTabs(): UITab[] { return Array.from(this.children).filter((c): c is UITab => c instanceof UITab); }
  set childTabs(tabs: UITab[]) {
    for (const t of this.childTabs) if (!tabs.includes(t)) t.remove();
    for (const t of tabs) this.append(t);
    this.tabBarController?.requestUpdate();
  }
  /** UITabGroup.displayOrder: the children in displayOrderIdentifiers order. */
  get displayOrder(): UITab[] {
    const kids = this.childTabs;
    if (!this.displayOrderIdentifiers.length) return kids;
    const rank = new Map(this.displayOrderIdentifiers.map((id, i) => [id, i]));
    return [...kids].sort((a, b) => (rank.get(a.identifier) ?? Infinity) - (rank.get(b.identifier) ?? Infinity));
  }
  /** UITabGroup.selectedChild */
  get selectedChild(): UITab | null {
    const sel = this.tabBarController?.selectedTab ?? null;
    return sel && sel.parentGroup === this ? sel : null;
  }
  set selectedChild(tab: UITab | null) {
    const tbc = this.tabBarController;
    if (tbc) tbc.selectedTab = tab ?? this;
  }
  /** UITabGroup.managingNavigationController: one stack for the whole group (a <ui-navigation-controller> child). */
  get managingNavigationController(): UINavigationController | null {
    return ([...this.children].find((c) => isKind(c, 'navigationController')) as UINavigationController | undefined) ?? null;
  }
  set managingNavigationController(nav: UINavigationController | null) {
    const old = this.managingNavigationController;
    if (old === nav) return;
    old?.remove();
    if (nav) this.prepend(nav);
    this.tabBarController?.requestUpdate();
  }
  /**
   * The group's own screen on its managing stack: viewControllerProvider's result, or (markup) the managing
   * navigation controller's first view controller.
   */
  override get viewController(): HTMLElement | null {
    const provided = super.viewController;
    if (provided) return provided;
    this.#markupRoot ??= ([...(this.managingNavigationController?.children ?? [])].find((c) => isKind(c, 'viewController')) as HTMLElement | undefined) ?? null;
    return this.#markupRoot;
  }
  #markupRoot: HTMLElement | null = null;
  static override styles = [UIView.baseStyles, css`
    :host { display: contents; }
    ::slotted([navigation-controller]) { position: absolute; inset: 0; display: none; }
    ::slotted([navigation-controller][data-selected]) { display: block; }
  `];
}
define('ui-tab-group', UITabGroup);

/** UITabSidebarItem.Request */
export interface UITabSidebarItemRequest { content: UITabSidebarItemContent }
/** UITabSidebarItem.Content: `.tab(UITab)` or `.action(UIAction)`. */
export type UITabSidebarItemContent = { kind: 'tab'; tab: UITab } | { kind: 'action'; action: UIMenuAction };

/** UITabSidebarItem (iOS 18): a sidebar row the delegate can customise. */
export class UITabSidebarItem {
  readonly content: UITabSidebarItemContent;
  #content: UIListContentConfiguration | null = null;
  /** UITabSidebarItem.backgroundConfiguration */
  backgroundConfiguration: UIBackgroundConfiguration | null = null;
  /** UITabSidebarItem.accessories (default: the tab's badge) */
  accessories: UICellAccessory[] | null = null;
  /** @internal */ configurationState: { isSelected: boolean } = { isSelected: false };
  /** @internal */ needsUpdate = true;

  /** UITabSidebarItem(request:) */
  constructor(readonly request: UITabSidebarItemRequest) { this.content = request.content; }

  /** UITabSidebarItem.defaultContentConfiguration(): a sidebar cell with the tab's title, subtitle and image. */
  defaultContentConfiguration(): UIListContentConfiguration {
    const c = UIListContentConfiguration.sidebarCell();
    if (this.content.kind === 'tab') {
      c.text = this.content.tab.title; c.secondaryText = this.content.tab.subtitle; c.image = this.content.tab.image;
    } else {
      c.text = this.content.action.title; c.image = this.content.action.image ?? null;
      c.textProperties.color = 'tint'; c.imageProperties.tintColor = 'tint';
    }
    return c;
  }
  /** UITabSidebarItem.contentConfiguration: until set, the default configuration, kept current with the tab. */
  get contentConfiguration(): UIListContentConfiguration { return this.#content?.copy() ?? this.defaultContentConfiguration(); }
  set contentConfiguration(c: UIListContentConfiguration | null) { this.#content = c?.copy() ?? null; }
}

/** UITabBarController.Sidebar.Animating: run work alongside / after a sidebar show or hide. */
export interface UITabBarControllerSidebarAnimating {
  addAnimations(animations: () => void): void;
  addCompletion(completion: () => void): void;
}

/** UITabBarController.Sidebar.Delegate */
export interface UITabBarControllerSidebarDelegate {
  /** tabBarController(_:sidebar:itemFor:): the row for a tab or action, on first display. */
  itemFor?(tabBarController: UITabBarController, sidebar: UITabBarControllerSidebar, request: UITabSidebarItemRequest): UITabSidebarItem;
  /**
   * tabBarController(_:sidebar:updateItem:) (Swift spells it `update:`): on state changes (selection) and after
   * reconfigureItem(for:). Named by its Objective-C selector so a tab bar controller can be its own sidebar
   * delegate, as in Swift (`update` is LitElement's render step).
   */
  updateItem?(tabBarController: UITabBarController, sidebar: UITabBarControllerSidebar, item: UITabSidebarItem): void;
  /** tabBarController(_:sidebar:contextMenuConfigurationFor:): a context menu for a tab's row. */
  contextMenuConfigurationFor?(tabBarController: UITabBarController, sidebar: UITabBarControllerSidebar, tab: UITab): UIContextMenuConfiguration | null;
  /** tabBarController(_:sidebarVisibilityWillChange:animator:) */
  sidebarVisibilityWillChange?(tabBarController: UITabBarController, sidebar: UITabBarControllerSidebar, animator: UITabBarControllerSidebarAnimating): void;
}

/** UITabBarController.Sidebar */
export class UITabBarControllerSidebar {
  delegate: UITabBarControllerSidebarDelegate | null = null;
  #footer: UIListContentConfiguration | null = null;
  #items = new Map<UITab | UIMenuAction, UITabSidebarItem>();
  constructor(private readonly tbc: UITabBarController) {}

  /** isHidden (the sidebar's own toggle buttons go through it, so the delegate hears every change). */
  get isHidden() { return this.tbc.sidebarHidden; }
  set isHidden(v: boolean) {
    if (v === this.tbc.sidebarHidden) return;
    const completions: (() => void)[] = [];
    const animations: (() => void)[] = [];
    this.delegate?.sidebarVisibilityWillChange?.(this.tbc, this, { addAnimations: (a) => animations.push(a), addCompletion: (c) => completions.push(c) });
    this.tbc.sidebarHidden = v;
    animations.forEach((a) => a());
    const { duration } = springEasing(systemTransitions.navigationPush);
    void this.tbc.updateComplete.then(() => setTimeout(() => completions.forEach((c) => c()), duration));
  }
  /** footerContentConfiguration: a row after the list (e.g. "On This Device · 3 projects"). */
  get footerContentConfiguration() { return this.#footer?.copy() ?? null; }
  set footerContentConfiguration(c: UIListContentConfiguration | null) { this.#footer = c?.copy() ?? null; this.tbc.requestUpdate(); }

  /** reconfigureItem(for:): asks the delegate to update the tab's row. */
  reconfigureItem(tab: UITab) {
    const item = this.#items.get(tab);
    if (item) item.needsUpdate = true;
    this.tbc.requestUpdate();
  }

  /** @internal The row for a tab or action: created through itemFor once, updated on state changes. */
  item(content: UITabSidebarItemContent, isSelected: boolean): UITabSidebarItem {
    const key = content.kind === 'tab' ? content.tab : content.action;
    let item = this.#items.get(key);
    if (!item) {
      const request = { content };
      item = this.delegate?.itemFor?.(this.tbc, this, request) ?? new UITabSidebarItem(request);
      item.configurationState = { isSelected };
      item.needsUpdate = false;
      this.#items.set(key, item);
    }
    if (item.needsUpdate || item.configurationState.isSelected !== isSelected) {
      item.configurationState = { isSelected };
      item.needsUpdate = false;
      this.delegate?.updateItem?.(this.tbc, this, item);
    }
    return item;
  }
}

/** UITabBarControllerDelegate (the iOS 18 tab methods). */
export interface UITabBarControllerDelegate {
  /** tabBarController(_:shouldSelectTab:) */
  shouldSelectTab?(tabBarController: UITabBarController, tab: UITab): boolean;
  /** tabBarController(_:didSelectTab:previousTab:) */
  didSelectTab?(tabBarController: UITabBarController, selectedTab: UITab, previousTab: UITab | null): void;
  /**
   * tabBarController(_:displayedViewControllersFor:proposedViewControllers:): called once per level of the selected
   * tree when a managing navigation controller's stack is built. Return [] to drop the level.
   */
  displayedViewControllersFor?(tabBarController: UITabBarController, tab: UITab, proposedViewControllers: HTMLElement[]): HTMLElement[];
  /** tabBarController(_:displayOrderDidChangeFor:) */
  displayOrderDidChangeFor?(tabBarController: UITabBarController, group: UITabGroup): void;
}

/** A view controller or navigation controller receiving appearance callbacks. */
type Appearing = HTMLElement & { viewWillAppear?(a: boolean): void; viewDidAppear?(a: boolean): void; viewWillDisappear?(a: boolean): void; viewDidDisappear?(a: boolean): void };

export class UITabBarController extends UIView {
  static [uikitKind]: UIKitKind = 'tabBarController';
  static override properties = {
    ...UIView.properties,
    mode: {},
    selectedTabIdentifier: { attribute: 'selected-tab' },
    sidebarHidden: { type: Boolean, attribute: 'sidebar-hidden' },
    isTabBarHidden: { type: Boolean, attribute: 'tab-bar-hidden' },
    sidebarPreferredLayout: { attribute: 'sidebar-preferred-layout' },
    compactTabIdentifiers: { attribute: false },
  };
  mode: UITabBarControllerMode = 'automatic';
  /** The selected tab's identifier (markup: selected-tab). */
  selectedTabIdentifier: string | null = null;
  sidebarHidden = true;
  isTabBarHidden = false;
  /** UITabBarControllerSidebar.preferredLayout */
  sidebarPreferredLayout: 'automatic' | 'overlap' | 'tile' = 'automatic';
  /** UITabBarController.compactTabIdentifiers: the tabs the compact tab bar shows, in order (null: all). */
  compactTabIdentifiers: string[] | null = null;
  /** UITabBarController.delegate */
  delegate: UITabBarControllerDelegate | null = null;
  private mo?: MutationObserver;
  /** UITabBarController.sidebar (iOS 18) */
  readonly sidebar = new UITabBarControllerSidebar(this);

  // ── Presentation (UIViewController.h): a tab bar controller presents sheets and alerts like any view controller ──
  /** UIViewController.modalPresentationStyle */
  modalPresentationStyle: UIViewControllerPresentationStyle = 'automatic';
  readonly sheetPresentationController = new UISheetPresentationController();
  readonly popoverPresentationController = new UIPopoverPresentationController();
  isModalInPresentation = false;
  /** -[UIViewController presentViewController:animated:completion:] */
  present(vc: UIPresentableController, animated = true): Promise<void> { return presentController(this, vc, animated); }
  /** -[UIViewController dismissViewControllerAnimated:completion:] */
  dismiss(animated = true): Promise<void> { return dismissController(this, animated); }
  /** UIViewController.presentedViewController */
  get presentedViewController(): UIPresentable | null { return presentedController(this); }
  /** UIViewController.presentingViewController */
  get presentingViewController(): UIView | null { return presentingController(this); }
  /** UITabBarController.selectedViewController: the selected tab's view controller (a group's managing stack). */
  get selectedViewController(): HTMLElement | null {
    const sel = this.selectedTab;
    if (!sel) return null;
    if (sel instanceof UITabGroup) return sel.managingNavigationController ?? sel.viewController;
    return sel.isManaged ? sel.parentGroup!.managingNavigationController : sel.viewController;
  }

  /**
   * probe (iPad, search tab): while the selected tab's search controller is presenting (hidesNavigationBarDuringPresentation),
   * the floating bar leaves the top edge to the search field; UIKit hides it, with no setTabBarHidden call.
   */
  private onSearchPresentation = () => { this.requestUpdate(); };
  private get searchPresenting(): boolean {
    const vc = this.selectedViewController as (HTMLElement & { topViewController?: { navigationSearchController?: { isActive: boolean; hidesNavigationBarDuringPresentation: boolean } | null } | null; navigationSearchController?: { isActive: boolean; hidesNavigationBarDuringPresentation: boolean } | null }) | null;
    const sc = vc?.topViewController ? vc.topViewController.navigationSearchController : vc?.navigationSearchController;
    return !!sc && sc.isActive && sc.hidesNavigationBarDuringPresentation;
  }

  /** UITabBarController.tabs (top level). Assigning replaces them, keeping instances. */
  get tabs(): UITab[] { return Array.from(this.children).filter((c): c is UITab => c instanceof UITab); }
  set tabs(tabs: UITab[]) {
    for (const t of this.tabs) if (!tabs.includes(t)) t.remove();
    for (const t of tabs) this.append(t);
    this.requestUpdate();
  }
  /** Every leaf tab, flattening groups. */
  get leafTabs(): UITab[] { return this.tabs.flatMap((t) => (t instanceof UITabGroup ? t.childTabs : [t])); }
  /** tab(forIdentifier:) */
  tab(forIdentifier: string): UITab | null {
    for (const t of this.tabs) {
      if (t.identifier === forIdentifier) return t;
      if (t instanceof UITabGroup) { const c = t.childTabs.find((x) => x.identifier === forIdentifier); if (c) return c; }
    }
    return null;
  }

  /** UITabBarController.selectedTab: a leaf tab, or a group (a managed group shows its own screen). */
  get selectedTab(): UITab | null {
    const visible = (t: UITab | null) => (t && !t.isTabHidden ? t : null);
    const picked = this.selectedTabIdentifier ? visible(this.tab(this.selectedTabIdentifier)) : null;
    const resolve = (t: UITab | null): UITab | null => {
      if (!t) return null;
      if (t instanceof UITabGroup && !t.managingNavigationController) return t.childTabs.find((c) => !c.isTabHidden) ?? null;
      return t;
    };
    return resolve(picked) ?? resolve(this.tabs.find((t) => !t.isTabHidden) ?? null);
  }
  set selectedTab(tab: UITab | null) { this.selectedTabIdentifier = tab?.identifier ?? null; }

  /** setTabBarHidden(_:animated:) */
  setTabBarHidden(hidden: boolean, _animated = true) { this.isTabBarHidden = hidden; }

  /** The group whose managing navigation controller is on screen, if any. */
  private get activeManagedGroup(): UITabGroup | null {
    const sel = this.selectedTab;
    if (sel instanceof UITabGroup) return sel;
    return sel?.isManaged ? sel.parentGroup : null;
  }
  private shownInManaged: UITab | null = null;
  private previousSelection: UITab | null = null;
  private get floating() { return this.traitCollection.horizontalSizeClass === 'regular' && this.traitCollection.userInterfaceIdiom === 'pad'; }
  /** .tabSidebar always offers the sidebar; .automatic only when there is something sidebar-only to show (tab groups). */
  private get sidebarAvailable() {
    return this.floating && (this.mode === 'tabSidebar' || (this.mode === 'automatic' && this.tabs.some((t) => t instanceof UITabGroup || t.preferredPlacement === 'sidebarOnly')));
  }

  static override styles = [UIView.baseStyles, css`
    /* The root tab bar controller can become first responder (key commands, undo); it shows no focus ring. */
    :host(:focus) { outline: none; }
    :host { display: block; position: relative; height: 100%; overflow: hidden; --_tbc-safe-area-bottom: var(--ui-safe-area-bottom, 0px); }
    /* The bottom tab bar extends the children's bottom safe area (UIKit adds it to their safeAreaInsets), so content
       scrolls clear of it and empty states centre above it. */
    .content.bottom-bar { --ui-safe-area-bottom: calc(var(--_tbc-safe-area-bottom) + var(--ui-m-tab-bar-height)); }
    .content { position: absolute; inset: 0; }
    .sidebar { position: absolute; top: 0; bottom: 0; inset-inline-start: 0; z-index: 20; background: var(--_sidebar-bg, var(--ui-color-secondary-system-background));
      padding-top: var(--ui-safe-area-top, 0px); display: flex; flex-direction: column; }
    /* probe (iPad sidebar): the panel's trailing edge is a shadow just outside it, 1 pt wide (2 px at 2x), not an inset border: black at 8.3% then 3% in light, white at 41% then 13% in dark */
    .sidebar-edge { position: absolute; top: 0; bottom: 0; width: 1px; z-index: 20; pointer-events: none;
      background: linear-gradient(to right, var(--_edge-1) 50%, var(--_edge-2) 50%); }
    .sidebar ui-collection-view { flex: 1; min-height: 0; background: transparent !important; }
    .sidebar .top { height: 64px; display: flex; align-items: flex-start; padding-inline: 12px; }
    /* probe (iPad sidebar): the bar buttons are 44 pt tall, 3 pt below the safe area */
    .sidebar .top ui-bar-button-item { height: 44px; margin-top: 3px; }
    /* probe (iPad sidebar): the trailing Edit is 37.5 pt wide and ends 12 pt from the panel's edge; its text run starts 1.5 pt later than the item's */
    .sidebar .top ui-bar-button-item[system-item=edit] { margin-inline-end: -1.5px; }
    ui-floating-tab-bar { position: absolute; left: 0; right: 0; z-index: 15; top: calc(var(--ui-m-navigation-bar-top, var(--ui-safe-area-top, 0px)) + var(--ui-m-floating-tab-bar-top)); }
    ui-tab-bar { position: absolute; left: 0; right: 0; bottom: 0; z-index: 15; }
  `];

  // MARK: Appearance (UIViewController)

  /**
   * viewWillAppear(_:) / viewDidAppear(_:) / viewWillDisappear(_:) / viewDidDisappear(_:) — override points for the
   * tab bar controller's own appearance. As the window's root controller (window.rootViewController) it appears once
   * it is first on screen; presented, the presentation calls them. Its tabs' content gets its own calls from tab
   * switches and from its navigation controllers.
   */
  viewWillAppear(_animated: boolean): void {}
  viewDidAppear(_animated: boolean): void {}
  viewWillDisappear(_animated: boolean): void {}
  viewDidDisappear(_animated: boolean): void {}
  /** @internal Set while presented: the presentation calls the appearance methods. */
  appearanceDrivenByPresentation = false;
  #appeared = false;

  /** The window's root controller: not inside another controller, a sheet or a popover. */
  private get isRootViewController(): boolean {
    if (this.appearanceDrivenByPresentation) return false;
    const kinds: UIKitKind[] = ['viewController', 'navigationController', 'tabBarController', 'splitViewController'];
    return kinds.every((k) => !closestKind(this, k)) && !closestComposed(this, 'ui-sheet, ui-popover');
  }

  override connectedCallback() {
    super.connectedCallback();
    this.mo = new MutationObserver(() => this.requestUpdate());
    this.mo.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['title', 'image', 'badge-value', 'is-hidden'] });
    this.addEventListener('didShow', this.onDidShow);
    this.addEventListener('scrollEdgeChange', this.onScrollEdge);
    this.addEventListener('textDidBeginEditing', this.onSearchPresentation);
    this.addEventListener('cancelButtonClicked', this.onSearchPresentation);
  }
  override disconnectedCallback() { super.disconnectedCallback(); this.mo?.disconnect(); this.removeEventListener('didShow', this.onDidShow); this.removeEventListener('scrollEdgeChange', this.onScrollEdge); this.removeEventListener('textDidBeginEditing', this.onSearchPresentation); this.removeEventListener('cancelButtonClicked', this.onSearchPresentation); }
  /** The visible content's scroll-edge state (a hidden tab's controller does not count): the bar's fill and hairline show only while content scrolls under it. */
  private tabBarAtEdge = false;
  private onScrollEdge = (e: Event) => {
    const t = e.target as HTMLElement;
    if (!(t instanceof HTMLElement) || !t.getClientRects().length) return;
    const atEdge = (e as CustomEvent<{ atEdge: boolean }>).detail.atEdge;
    if (atEdge !== this.tabBarAtEdge) { this.tabBarAtEdge = atEdge; this.requestUpdate(); }
  };
  protected override traitCollectionDidChange(_p: UITraitCollection) { this.requestUpdate(); }

  /** A user selection (bar, sidebar): asks the delegate, then selects. */
  private select(identifier: string) {
    const tab = this.tab(identifier);
    if (!tab || (this.delegate?.shouldSelectTab && !this.delegate.shouldSelectTab(this, tab))) return;
    this.selectedTab = tab;
    // A sidebar overlaying the content closes after a selection (§ probe: portrait 13" iPad).
    if (this.floating && !this.sidebarHidden && !this.sidebarTiles) this.sidebar.isHidden = true;
  }

  /** Popping a managed stack back to the group's own screen makes the group the selected tab, as in UIKit. */
  private onDidShow = (e: Event) => {
    const group = this.activeManagedGroup;
    const nav = group?.managingNavigationController;
    const shown = (e as CustomEvent<{ viewController: UIViewController }>).detail?.viewController;
    if (!group || !nav || e.target !== nav || !shown) return;
    if (shown === group.viewController && this.selectedTab !== group) {
      this.shownInManaged = group;
      this.selectedTab = group;
    }
  };

  /** The managing stack for a selection, level by level (the group's screen, then the child's), through the delegate. */
  private managedStack(group: UITabGroup, sel: UITab): HTMLElement[] {
    const levels: UITab[] = sel === group ? [group] : [group, sel];
    return levels.flatMap((level) => {
      const vc = level.viewController;
      const proposed = vc ? [vc] : [];
      return this.delegate?.displayedViewControllersFor?.(this, level, proposed) ?? proposed;
    });
  }

  /** The floating sidebar's continuous rounded leading corners (clip-path follows its size). */
  private sidebarCorners?: ContinuousCorners;

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    const panel = this.renderRoot.querySelector<HTMLElement>('.sidebar');
    if (panel) {
      // probe (iPad sidebar): the panel's leading corners are continuous, the trailing ones square
      if (!this.sidebarCorners) { this.sidebarCorners = new ContinuousCorners(panel, SIDEBAR_CORNER_RADIUS, 'continuous', 0b1001); this.sidebarCorners.attach(); }
    } else if (this.sidebarCorners) { this.sidebarCorners.detach(); this.sidebarCorners = undefined; }
    const sel = this.selectedTab;
    let appearance: { from: Appearing | null; to: Appearing | null } | null = null;
    if (sel !== this.previousSelection) {
      const previous = this.previousSelection;
      this.previousSelection = sel;
      const from = this.appearingContent(previous), to = this.appearingContent(sel);
      if (from !== to) { from?.viewWillDisappear?.(false); appearance = { from, to }; }
      if (sel && previous) {
        this.delegate?.didSelectTab?.(this, sel, previous);
        this.dispatchEvent(new CustomEvent('didSelectTab', { bubbles: true, composed: true, detail: { identifier: sel.identifier, tab: sel } }));
      }
    }
    const group = this.activeManagedGroup;
    for (const t of this.leafTabs) {
      const show = t === sel && !t.isManaged;
      t.toggleAttribute('data-selected', show);
      // A provider-built view controller becomes the tab's content the first time the tab shows.
      if (show && t.viewControllerProvider) {
        const vc = t.viewController;
        if (vc && vc.parentElement !== t) t.append(vc);
      }
    }
    for (const g of this.tabs) if (g instanceof UITabGroup) g.managingNavigationController?.toggleAttribute('data-selected', g === group);
    if (group && sel && sel !== this.shownInManaged) {
      const nav = group.managingNavigationController!;
      const stack = this.managedStack(group, sel) as UIViewController[];
      const current = nav.viewControllers;
      if (stack.length && (stack.length !== current.length || stack.some((v, i) => v !== current[i]))) {
        // Back to the group's screen on the same stack: pop, as UIKit does.
        if (sel === group && current[0] === stack[0] && stack.length === 1) void nav.popToRootViewController(false);
        else nav.setViewControllers(stack);
      }
      this.shownInManaged = sel;
    }
    // Appearance callbacks for the tab switch, now that the new content is attached (after its viewDidLoad) and shown.
    if (appearance) { appearance.to?.viewWillAppear?.(false); appearance.from?.viewDidDisappear?.(false); appearance.to?.viewDidAppear?.(false); }

    // As the window's root controller, its own first appearance once it is on screen (after its first tab's content).
    if (!this.#appeared && this.isRootViewController && this.checkVisibility()) {
      this.#appeared = true;
      this.viewWillAppear(false);
      this.viewDidAppear(false);
    }
  }

  /** What appears when a tab is selected: its view controller (or navigation controller), or a group's managing stack. */
  private appearingContent(t: UITab | null): Appearing | null {
    if (!t) return null;
    if (t instanceof UITabGroup && t.managingNavigationController) return t.managingNavigationController as unknown as Appearing;
    if (t.isManaged) return t.parentGroup!.managingNavigationController as unknown as Appearing;
    return t.viewController as Appearing | null;
  }

  private get sidebarTiles() {
    const winW = this.getBoundingClientRect().width || 1024;
    // probe: .automatic overlaps (and dims) the content in portrait on a 13" iPad, tiles when the window is wide.
    return this.sidebarPreferredLayout === 'tile' || (this.sidebarPreferredLayout === 'automatic' && winW >= 1100);
  }

  protected override render() {
    const sel = this.selectedTab;
    const floating = this.floating;
    const showSidebar = this.sidebarAvailable && !this.sidebarHidden;
    const sidebarW = metric('sidebarWidth', this.traitCollection.metricIdiom);
    const tile = this.sidebarTiles;
    const { easing, duration } = springEasing(systemTransitions.navigationPush);
    // Top-level items shown in the bar: leaf tabs and groups. A managed group is one item (its own screen); an
    // unmanaged group selects its first child.
    const barId = (t: UITab) => (t instanceof UITabGroup && !t.managingNavigationController ? (t.childTabs[0]?.identifier ?? t.identifier) : t.identifier);
    // probe (iOS 18.2): .sidebarOnly keeps a tab out of the floating bar only; compactTabIdentifiers filters the compact bar.
    const compactIds = this.compactTabIdentifiers;
    const barSource = floating
      ? this.tabs.filter((t) => t.preferredPlacement !== 'sidebarOnly')
      : compactIds ? compactIds.map((id) => this.tabs.find((t) => t.identifier === id)).filter((t): t is UITab => !!t) : this.tabs;
    const barTabs: FloatingTab[] = barSource.filter((t) => !t.isTabHidden).map((t) => ({
      identifier: barId(t), title: t.title, image: t.image, badgeValue: t.badgeValue,
      // The floating bar shows a search tab as its magnifier alone (iPadOS 18).
      iconOnly: floating && t instanceof UISearchTab,
    }));
    const selectedBarId = sel ? (sel.parentGroup ? barId(sel.parentGroup) : sel.identifier) : null;
    const contentInset = showSidebar && tile ? `${sidebarW}px` : '0px';
    const footer = this.sidebar.footerContentConfiguration;
    const dark = this.traitCollection.isDark;
    return html`
      <div class="content ${!floating && !this.isTabBarHidden ? 'bottom-bar' : ''}" part="content" style="inset-inline-start:${contentInset};${showSidebar && !tile ? '--ui-nav-back-label-display:none;--ui-nav-back-min-width:44px;' : ''}transition:inset-inline-start ${duration}ms ${easing};${floating && !this.isTabBarHidden && !showSidebar ? '--ui-nav-inline-title-display:none;' : ''}${floating && !this.isTabBarHidden && (!showSidebar || !tile) ? '--ui-nav-title-row:var(--ui-m-floating-tab-bar-title-row);--ui-nav-large-extra:var(--ui-m-floating-tab-bar-large-title-extra);--ui-nav-back-title-display:flex;--ui-nav-back-title-top:100%;--ui-nav-back-title-bottom:auto;' : ''}">
        <slot></slot>
      </div>
      ${floating && !this.isTabBarHidden && !showSidebar && !this.searchPresenting ? html`<ui-floating-tab-bar part="tab-bar" .tabs=${barTabs} .selectedIdentifier=${selectedBarId}
          ?shows-sidebar-button=${this.sidebarAvailable}
          @didSelectTab=${(e: CustomEvent) => { e.stopPropagation(); this.select(e.detail.identifier); }}
          @sidebarButtonTapped=${() => { this.sidebar.isHidden = false; }}></ui-floating-tab-bar>` : nothing}
      ${showSidebar && !tile ? html`<div part="sidebar-dimming" style="position:absolute;inset:0;z-index:19;background:rgba(0,0,0,0.2)" @click=${() => { this.sidebar.isHidden = true; }}></div>` : nothing}
      ${showSidebar ? html`<div class="sidebar-edge" style="inset-inline-start:${sidebarW}px;${dark ? '--_edge-1:rgba(255,255,255,0.41);--_edge-2:rgba(255,255,255,0.13)' : '--_edge-1:rgba(0,0,0,0.083);--_edge-2:rgba(0,0,0,0.03)'}"></div>
        <div class="sidebar" part="sidebar" style="width:${sidebarW}px;--_sidebar-bg:${dark ? 'rgb(31,31,31)' : 'rgb(239,241,240)'}">
          <div class="top"><ui-bar-button-item bar-edge="leading" image="rectangle.line.horizontal.inset.top" @primaryActionTriggered=${() => { this.sidebar.isHidden = true; }}></ui-bar-button-item>
            <span style="flex:1"></span><ui-bar-button-item bar-edge="trailing" system-item="edit"></ui-bar-button-item></div>
          <ui-collection-view list-appearance="sidebar" .scrolls=${true} .contextMenuProvider=${(cell: HTMLElement) => this.sidebarContextMenu(cell)}>
            <ui-list-section>${this.tabs.filter((t) => !(t instanceof UITabGroup) && !t.isTabHidden).map((t) => this.sidebarCell(t, sel))}</ui-list-section>
            ${this.tabs.filter((t): t is UITabGroup => t instanceof UITabGroup && !t.isTabHidden).map((g) => html`<ui-list-section .header=${g.title} collapsible>
              ${g.displayOrder.filter((t) => !t.isTabHidden).map((t) => this.sidebarCell(t, sel))}
              ${g.sidebarActions.map((a) => this.sidebarActionCell(a))}</ui-list-section>`)}
            ${footer ? html`<ui-list-section><ui-collection-view-list-cell configuration="sidebarCell" part="sidebar-footer" selectable="false"
                .contentConfiguration=${footer}></ui-collection-view-list-cell></ui-list-section>` : nothing}
          </ui-collection-view></div>` : nothing}
      ${!floating && !this.isTabBarHidden ? html`<ui-tab-bar part="tab-bar" ?at-scroll-edge=${this.tabBarAtEdge} .selectedIndex=${Math.max(0, barTabs.findIndex((b) => b.identifier === selectedBarId))}
          @didSelectItem=${(e: CustomEvent) => { e.stopPropagation(); this.select(barTabs[e.detail.index].identifier); }}>
          ${barTabs.map((t) => html`<ui-tab-bar-item .title=${t.title} .image=${t.image ?? null} .badgeValue=${t.badgeValue ?? null}></ui-tab-bar-item>`)}
        </ui-tab-bar>` : nothing}`;
  }

  private sidebarContextMenu(cell: HTMLElement): UIContextMenuConfiguration | null {
    const id = (cell as HTMLElement & { dataset: DOMStringMap }).dataset.tab;
    const tab = id ? this.tab(id) : null;
    return tab ? this.sidebar.delegate?.contextMenuConfigurationFor?.(this, this.sidebar, tab) ?? null : null;
  }

  private sidebarCell(t: UITab, sel: UITab | null) {
    const item = this.sidebar.item({ kind: 'tab', tab: t }, t === sel);
    const accessories = item.accessories ?? (t.badgeValue ? [{ type: 'label' as const, text: t.badgeValue }] : []);
    return html`<ui-collection-view-list-cell configuration="sidebarCell" data-tab=${t.identifier} ?selected=${t === sel} selection-tint .contentConfiguration=${item.contentConfiguration} .accessories=${accessories}
      @didSelectItem=${(e: Event) => { e.stopPropagation(); this.select(t.identifier); }}></ui-collection-view-list-cell>`;
  }

  private sidebarActionCell(a: UIMenuAction) {
    const item = this.sidebar.item({ kind: 'action', action: a }, false);
    return html`<ui-collection-view-list-cell configuration="sidebarCell" .contentConfiguration=${item.contentConfiguration}
      @didSelectItem=${(e: CustomEvent<{ cell: HTMLElement & { isSelected: boolean } }>) => { e.stopPropagation(); e.detail.cell.isSelected = false; a.handler?.(a); }}></ui-collection-view-list-cell>`;
  }
}
define('ui-tab-bar-controller', UITabBarController);

declare global {
  interface HTMLElementTagNameMap { 'ui-tab-bar-controller': UITabBarController; 'ui-tab': UITab; 'ui-tab-group': UITabGroup; 'ui-search-tab': UISearchTab }
}
