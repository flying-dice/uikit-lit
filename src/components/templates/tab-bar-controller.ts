/**
 * <ui-tab-bar-controller> — UITabBarController (UITabBarController.h) with the iOS 18 tab API:
 * <ui-tab>       — UITab (UITab.h): identifier, title, image, subtitle, badge-value, is-hidden,
 *                  preferred-placement. Its content is its children, or `viewControllerProvider` (built on first use).
 * <ui-tab-group> — UITabGroup (UITabGroup.h): a sidebar section of tabs; children are <ui-tab>s. With a
 *                  <ui-navigation-controller> child (managingNavigationController), the group shows that stack: its root
 *                  is the group's own screen, and selecting a child tab puts the child's view controller on top of it.
 *                  `sidebarActions` (UIActions) appear as rows after the group's tabs in the sidebar.
 * <ui-search-tab>— UISearchTab (UISearchTab.h).
 *
 * mode: automatic | tabBar | tabSidebar (UITabBarController.Mode)
 * selected-tab: identifier (UITabBarController.selectedTab); sidebar-hidden (sidebar.isHidden)
 *
 * Compact width → bottom UITabBar. Regular width (iPadOS 18) → floating tab bar centered in
 * the navigation bar row; with mode .tabSidebar/.automatic a sidebar button toggles the
 * sidebar (UITabBarControllerSidebar), which lists tabs and tab groups.
 * Events: didSelectTab { identifier }.
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { springEasing, systemTransitions } from '../../foundation/timing.js';
import { metric } from '../../tokens/metrics.js';
import type { UITraitCollection } from '../../foundation/trait-collection.js';
import type { FloatingTab } from '../organisms/tab-bar.js';
import type { UIMenuAction, UIContextMenuConfiguration } from '../../foundation/menu.js';
import type { UIListContentConfiguration } from '../molecules/list-content-configuration.js';
import '../molecules/list-content-view.js';
import type { UINavigationController } from './navigation-controller.js';
import type { UIViewController } from './view-controller.js';
import '../organisms/tab-bar.js';
import '../organisms/collection-view.js';
import '../molecules/collection-view-list-cell.js';

export type UITabPlacement = 'automatic' | 'default' | 'optional' | 'movable' | 'pinned' | 'fixed' | 'sidebarOnly';
export type UITabBarControllerMode = 'automatic' | 'tabBar' | 'tabSidebar';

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
  image: string | null = null;
  badgeValue: string | null = null;
  isEnabled = true;
  /** UITab.isHidden */
  isTabHidden = false;
  preferredPlacement: UITabPlacement = 'automatic';

  static override styles = [UIView.baseStyles, css`
    :host { position: absolute; inset: 0; display: none; }
    :host([data-selected]) { display: block; }
  `];
  /** UITab(title:image:identifier:viewControllerProvider:): builds the tab's view controller on first use. */
  viewControllerProvider: ((tab: UITab) => HTMLElement) | null = null;
  #providedViewController: HTMLElement | null = null;
  /** UITab.viewController: the provider's result (created once), else the tab's first element child. */
  get viewController(): HTMLElement | null {
    if (!this.#providedViewController && this.viewControllerProvider) this.#providedViewController = this.viewControllerProvider(this);
    return this.#providedViewController ?? (this.firstElementChild as HTMLElement | null);
  }
  get parentGroup(): UITabGroup | null { return this.parentElement instanceof UITabGroup ? this.parentElement : null; }
  /** In a group with a managing navigation controller, the tab's view controller is shown on that stack. */
  get isManaged(): boolean { return !!this.parentGroup?.managingNavigationController; }
  protected override render() { return html`<slot></slot>`; }
}
define('ui-tab', UITab);

export class UISearchTab extends UITab {
  constructor() { super(); this.title = 'Search'; this.image = 'magnifyingglass'; this.identifier = 'search'; }
}
define('ui-search-tab', UISearchTab);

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
  get children_(): UITab[] { return Array.from(this.children).filter((c): c is UITab => c instanceof UITab); }
  /** UITabGroup.managingNavigationController: a <ui-navigation-controller> child. Its root is the group's screen. */
  get managingNavigationController(): UINavigationController | null {
    return this.querySelector(':scope > ui-navigation-controller');
  }
  static override styles = [UIView.baseStyles, css`
    :host { display: contents; }
    ::slotted(ui-navigation-controller) { position: absolute; inset: 0; display: none; }
    ::slotted(ui-navigation-controller[data-selected]) { display: block; }
  `];
}
define('ui-tab-group', UITabGroup);

/** UITabSidebarItem: what the sidebar delegate may customise for a tab's row (iOS 18 UITabSidebarItem). */
export interface UITabSidebarItem { tab: UITab; imageTintColor?: string | null; accessories?: { type: 'label'; text: string }[] }

/** UITabBarControllerSidebarDelegate */
export interface UITabBarControllerSidebarDelegate {
  /** tabBarController(_:sidebar:itemFor:): customise a tab's row, e.g. tint a project's symbol with its colour. */
  itemFor?(tabBarController: UITabBarController, sidebar: UITabBarControllerSidebar, request: { tab: UITab }): Partial<UITabSidebarItem> | null;
  /** tabBarController(_:sidebar:contextMenuConfigurationFor:): a context menu for a tab's row. */
  contextMenuConfigurationFor?(tabBarController: UITabBarController, sidebar: UITabBarControllerSidebar, tab: UITab): UIContextMenuConfiguration | null;
  /** tabBarController(_:sidebarVisibilityWillChange:animator:) */
  sidebarVisibilityWillChange?(tabBarController: UITabBarController, sidebar: UITabBarControllerSidebar): void;
}

/** UITabBarController.Sidebar */
export class UITabBarControllerSidebar {
  delegate: UITabBarControllerSidebarDelegate | null = null;
  /** footerContentConfiguration (e.g. "On This Device") */
  #footer: UIListContentConfiguration | null = null;
  constructor(private readonly tbc: UITabBarController) {}
  get isHidden() { return this.tbc.sidebarHidden; }
  set isHidden(v: boolean) { if (v !== this.tbc.sidebarHidden) { this.delegate?.sidebarVisibilityWillChange?.(this.tbc, this); this.tbc.sidebarHidden = v; } }
  get footerContentConfiguration() { return this.#footer; }
  set footerContentConfiguration(c: UIListContentConfiguration | null) { this.#footer = c; this.tbc.requestUpdate(); }
}

export class UITabBarController extends UIView {
  static override properties = {
    ...UIView.properties,
    mode: {},
    selectedTab: { attribute: 'selected-tab' },
    sidebarHidden: { type: Boolean, attribute: 'sidebar-hidden' },
    isTabBarHidden: { type: Boolean, attribute: 'tab-bar-hidden' },
    sidebarPreferredLayout: { attribute: 'sidebar-preferred-layout' },
  };
  mode: UITabBarControllerMode = 'automatic';
  selectedTab: string | null = null;
  sidebarHidden = true;
  isTabBarHidden = false;
  /** UITabBarControllerSidebar.preferredLayout */
  sidebarPreferredLayout: 'automatic' | 'overlap' | 'tile' = 'automatic';
  private mo?: MutationObserver;
  /** UITabBarController.sidebar (iOS 18) */
  readonly sidebar = new UITabBarControllerSidebar(this);

  /** UITabBarController.tabs (top level) */
  get tabs(): UITab[] { return Array.from(this.children).filter((c): c is UITab => c instanceof UITab); }
  /** Every leaf tab, flattening groups. */
  get leafTabs(): UITab[] { return this.tabs.flatMap((t) => (t instanceof UITabGroup ? t.children_ : [t])); }
  /** The selected tab: a leaf, or a managed group showing its own root screen. */
  private get selected(): UITab | null {
    const managedGroup = this.tabs.find((t): t is UITabGroup => t instanceof UITabGroup && !!t.managingNavigationController && t.identifier === this.selectedTab);
    if (managedGroup && !managedGroup.isTabHidden) return managedGroup;
    const leaves = this.leafTabs.filter((t) => !t.isTabHidden);
    return leaves.find((t) => t.identifier === this.selectedTab) ?? leaves[0] ?? null;
  }
  /** The group whose managing navigation controller is on screen, if any. */
  private get activeManagedGroup(): UITabGroup | null {
    const sel = this.selected;
    if (sel instanceof UITabGroup) return sel;
    return sel?.isManaged ? sel.parentGroup : null;
  }
  private shownInManaged: UITab | null = null;
  private get floating() { return this.traitCollection.horizontalSizeClass === 'regular' && this.traitCollection.userInterfaceIdiom === 'pad'; }
  /** .tabSidebar always offers the sidebar; .automatic only when there is something sidebar-only to show (tab groups). */
  private get sidebarAvailable() {
    return this.floating && (this.mode === 'tabSidebar' || (this.mode === 'automatic' && this.tabs.some((t) => t instanceof UITabGroup || t.preferredPlacement === 'sidebarOnly')));
  }

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; height: 100%; overflow: hidden; }
    .content { position: absolute; inset: 0; }
    .sidebar { position: absolute; top: 0; bottom: 0; inset-inline-start: 0; z-index: 20; background: var(--ui-color-secondary-system-background);
      border-inline-end: var(--ui-hairline) solid var(--ui-color-opaque-separator); padding-top: var(--ui-safe-area-top, 0px); }
    .sidebar { display: flex; flex-direction: column; }
    .sidebar ui-collection-view { flex: 1; min-height: 0; background: transparent !important; }
    .sidebar .footer { flex: none; padding: 8px 20px calc(8px + var(--ui-safe-area-bottom, 0px)); }
    .sidebar .top { height: var(--ui-m-navigation-bar-height); display: flex; align-items: center; padding-inline: 16px; }
    ui-floating-tab-bar { position: absolute; left: 0; right: 0; z-index: 15; top: calc(var(--ui-m-navigation-bar-top, var(--ui-safe-area-top, 0px)) + var(--ui-m-floating-tab-bar-top)); }
    ui-tab-bar { position: absolute; left: 0; right: 0; bottom: 0; z-index: 15; }
  `];

  override connectedCallback() {
    super.connectedCallback();
    this.mo = new MutationObserver(() => this.requestUpdate());
    this.mo.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['title', 'image', 'badge-value', 'is-hidden'] });
    this.addEventListener('didShow', this.onDidShow);
  }
  override disconnectedCallback() { super.disconnectedCallback(); this.mo?.disconnect(); this.removeEventListener('didShow', this.onDidShow); }
  protected override traitCollectionDidChange(_p: UITraitCollection) { this.requestUpdate(); }

  private select(identifier: string) {
    this.selectedTab = identifier;
    this.dispatchEvent(new CustomEvent('didSelectTab', { bubbles: true, composed: true, detail: { identifier } }));
  }

  /** Popping a managed stack back to the group's root makes the group the selected tab, as in UIKit. */
  private onDidShow = (e: Event) => {
    const group = this.activeManagedGroup;
    const nav = group?.managingNavigationController;
    const shown = (e as CustomEvent<{ viewController: UIViewController }>).detail?.viewController;
    if (!group || !nav || e.target !== nav || !shown) return;
    if (shown === nav.viewControllers[0] && this.selectedTab !== group.identifier) {
      this.shownInManaged = group;
      this.select(group.identifier);
    }
  };

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    const sel = this.selected;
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
    // Managed group: the stack is [group root] for the group itself, [group root, child] for a child tab.
    if (group && sel && sel !== this.shownInManaged) {
      const nav = group.managingNavigationController!;
      const root = nav.viewControllers[0];
      if (sel === group) { if (nav.viewControllers.length > 1) void nav.popToRootViewController(false); }
      else {
        const vc = sel.viewController as UIViewController | null;
        if (root && vc) nav.setViewControllers(vc === root ? [root] : [root, vc]);
      }
      this.shownInManaged = sel;
    }
  }

  protected override render() {
    const sel = this.selected;
    const floating = this.floating;
    const showSidebar = this.sidebarAvailable && !this.sidebarHidden;
    const sidebarW = metric('sidebarWidth', this.traitCollection.metricIdiom);
    // probe: .automatic overlaps (and dims) the content in portrait on a 13" iPad, tiles when the window is wide.
    const winW = this.getBoundingClientRect().width || 1024;
    const tile = this.sidebarPreferredLayout === 'tile' || (this.sidebarPreferredLayout === 'automatic' && winW >= 1100);
    const { easing, duration } = springEasing(systemTransitions.navigationPush);
    // Top-level items shown in the bar: leaf tabs and groups (groups select their first child).
    // A managed group is one item (its own screen); an unmanaged group selects its first child.
    const barId = (t: UITab) => (t instanceof UITabGroup && !t.managingNavigationController ? (t.children_[0]?.identifier ?? t.identifier) : t.identifier);
    const barTabs: FloatingTab[] = this.tabs.filter((t) => !t.isTabHidden && t.preferredPlacement !== 'sidebarOnly').map((t) => ({
      identifier: barId(t), title: t.title, image: t.image, badgeValue: t.badgeValue,
    }));
    const selectedBarId = sel ? (sel.parentGroup ? barId(sel.parentGroup) : sel.identifier) : null;
    const contentInset = showSidebar && tile ? `${sidebarW}px` : '0px';
    return html`
      <div class="content" part="content" style="inset-inline-start:${contentInset};transition:inset-inline-start ${duration}ms ${easing};${floating && !this.isTabBarHidden && !showSidebar ? '--ui-nav-inline-title-display:none;' : ''}">
        <slot></slot>
      </div>
      ${floating && !this.isTabBarHidden && !showSidebar ? html`<ui-floating-tab-bar part="tab-bar" .tabs=${barTabs} .selectedIdentifier=${selectedBarId}
          ?shows-sidebar-button=${this.sidebarAvailable}
          @didSelectTab=${(e: CustomEvent) => { e.stopPropagation(); this.select(e.detail.identifier); }}
          @sidebarButtonTapped=${() => { this.sidebar.isHidden = false; }}></ui-floating-tab-bar>` : nothing}
      ${showSidebar && !tile ? html`<div part="sidebar-dimming" style="position:absolute;inset:0;z-index:19;background:rgba(0,0,0,0.2)" @click=${() => { this.sidebar.isHidden = true; }}></div>` : nothing}
      ${showSidebar ? html`<div class="sidebar" part="sidebar" style="width:${sidebarW}px">
          <div class="top"><ui-bar-button-item image="sidebar.leading" @primaryActionTriggered=${() => { this.sidebar.isHidden = true; }}></ui-bar-button-item>
            <span style="flex:1"></span><ui-bar-button-item system-item="edit"></ui-bar-button-item></div>
          <ui-collection-view list-appearance="sidebar" .scrolls=${true} .contextMenuProvider=${(cell: HTMLElement) => this.sidebarContextMenu(cell)}>
            <ui-list-section>${this.tabs.filter((t) => !(t instanceof UITabGroup) && !t.isTabHidden).map((t) => this.sidebarCell(t, sel))}</ui-list-section>
            ${this.tabs.filter((t): t is UITabGroup => t instanceof UITabGroup && !t.isTabHidden).map((g) => html`<ui-list-section .header=${g.title} collapsible>
              ${g.children_.filter((t) => !t.isTabHidden).map((t) => this.sidebarCell(t, sel))}
              ${g.sidebarActions.map((a) => html`<ui-collection-view-list-cell configuration="sidebarCell" .text=${a.title} .image=${a.image} text-color="tint" image-tint-color="tint"
                  @didSelectItem=${(e: CustomEvent<{ cell: HTMLElement & { isSelected: boolean } }>) => { e.stopPropagation(); e.detail.cell.isSelected = false; a.handler?.(a); }}></ui-collection-view-list-cell>`)}</ui-list-section>`)}
          </ui-collection-view>
          ${this.sidebar.footerContentConfiguration ? html`<ui-list-content-view class="footer" part="sidebar-footer" .contentConfiguration=${this.sidebar.footerContentConfiguration}></ui-list-content-view>` : nothing}</div>` : nothing}
      ${!floating && !this.isTabBarHidden ? html`<ui-tab-bar part="tab-bar" .selectedIndex=${Math.max(0, barTabs.findIndex((b) => b.identifier === selectedBarId))}
          @didSelectItem=${(e: CustomEvent) => { e.stopPropagation(); this.select(barTabs[e.detail.index].identifier); }}>
          ${barTabs.map((t) => html`<ui-tab-bar-item .title=${t.title} .image=${t.image ?? null} .badgeValue=${t.badgeValue ?? null}></ui-tab-bar-item>`)}
        </ui-tab-bar>` : nothing}`;
  }

  private sidebarContextMenu(cell: HTMLElement): UIContextMenuConfiguration | null {
    const id = (cell as HTMLElement & { dataset: DOMStringMap }).dataset.tab;
    const tab = this.leafTabs.find((t) => t.identifier === id);
    return tab ? this.sidebar.delegate?.contextMenuConfigurationFor?.(this, this.sidebar, tab) ?? null : null;
  }

  private sidebarCell(t: UITab, sel: UITab | null) {
    const custom = this.sidebar.delegate?.itemFor?.(this, this.sidebar, { tab: t }) ?? null;
    return html`<ui-collection-view-list-cell configuration="sidebarCell" data-tab=${t.identifier} .text=${t.title} .image=${t.image} ?selected=${t === sel}
      .imageTintColor=${custom?.imageTintColor ?? null}
      .accessories=${custom?.accessories ?? (t.badgeValue ? [{ type: 'label', text: t.badgeValue }] : [])}
      @didSelectItem=${(e: Event) => { e.stopPropagation(); this.select(t.identifier); }}></ui-collection-view-list-cell>`;
  }
}
define('ui-tab-bar-controller', UITabBarController);

declare global {
  interface HTMLElementTagNameMap { 'ui-tab-bar-controller': UITabBarController; 'ui-tab': UITab; 'ui-tab-group': UITabGroup; 'ui-search-tab': UISearchTab }
}
