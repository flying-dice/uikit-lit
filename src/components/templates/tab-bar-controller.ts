/**
 * <ui-tab-bar-controller> — UITabBarController (UITabBarController.h) with the iOS 18 tab API:
 * <ui-tab>       — UITab (UITab.h): identifier, title, image, subtitle, badge-value, is-hidden,
 *                  preferred-placement; its children are the tab's view controller content.
 * <ui-tab-group> — UITabGroup (UITabGroup.h): a sidebar section of tabs; children are <ui-tab>s.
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
  get parentGroup(): UITabGroup | null { return this.parentElement instanceof UITabGroup ? this.parentElement : null; }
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
  get children_(): UITab[] { return Array.from(this.children).filter((c): c is UITab => c instanceof UITab); }
  static override styles = [UIView.baseStyles, css`:host { display: contents; }`];
}
define('ui-tab-group', UITabGroup);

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

  /** UITabBarController.tabs (top level) */
  get tabs(): UITab[] { return Array.from(this.children).filter((c): c is UITab => c instanceof UITab); }
  /** Every leaf tab, flattening groups. */
  get leafTabs(): UITab[] { return this.tabs.flatMap((t) => (t instanceof UITabGroup ? t.children_ : [t])); }
  private get selected(): UITab | null {
    const leaves = this.leafTabs.filter((t) => !t.isTabHidden);
    return leaves.find((t) => t.identifier === this.selectedTab) ?? leaves[0] ?? null;
  }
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
    .sidebar ui-collection-view { height: 100%; background: transparent !important; }
    .sidebar .top { height: var(--ui-m-navigation-bar-height); display: flex; align-items: center; padding-inline: 16px; }
    ui-floating-tab-bar { position: absolute; left: 0; right: 0; z-index: 15; top: calc(var(--ui-m-navigation-bar-top, var(--ui-safe-area-top, 0px)) + var(--ui-m-floating-tab-bar-top)); }
    ui-tab-bar { position: absolute; left: 0; right: 0; bottom: 0; z-index: 15; }
  `];

  override connectedCallback() {
    super.connectedCallback();
    this.mo = new MutationObserver(() => this.requestUpdate());
    this.mo.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['title', 'image', 'badge-value', 'is-hidden'] });
  }
  override disconnectedCallback() { super.disconnectedCallback(); this.mo?.disconnect(); }
  protected override traitCollectionDidChange(_p: UITraitCollection) { this.requestUpdate(); }

  private select(identifier: string) {
    this.selectedTab = identifier;
    this.dispatchEvent(new CustomEvent('didSelectTab', { bubbles: true, composed: true, detail: { identifier } }));
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    const sel = this.selected;
    for (const t of this.leafTabs) t.toggleAttribute('data-selected', t === sel);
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
    const barTabs: FloatingTab[] = this.tabs.filter((t) => !t.isTabHidden && t.preferredPlacement !== 'sidebarOnly').map((t) => ({
      identifier: t instanceof UITabGroup ? (t.children_[0]?.identifier ?? t.identifier) : t.identifier,
      title: t.title, image: t.image, badgeValue: t.badgeValue,
    }));
    const selectedBarId = sel ? (sel.parentGroup ? (sel.parentGroup.children_[0]?.identifier ?? sel.identifier) : sel.identifier) : null;
    const contentInset = showSidebar && tile ? `${sidebarW}px` : '0px';
    return html`
      <div class="content" part="content" style="inset-inline-start:${contentInset};transition:inset-inline-start ${duration}ms ${easing};${floating && !this.isTabBarHidden && !showSidebar ? '--ui-nav-inline-title-display:none;' : ''}">
        <slot></slot>
      </div>
      ${floating && !this.isTabBarHidden && !showSidebar ? html`<ui-floating-tab-bar part="tab-bar" .tabs=${barTabs} .selectedIdentifier=${selectedBarId}
          ?shows-sidebar-button=${this.sidebarAvailable}
          @didSelectTab=${(e: CustomEvent) => { e.stopPropagation(); this.select(e.detail.identifier); }}
          @sidebarButtonTapped=${() => { this.sidebarHidden = false; }}></ui-floating-tab-bar>` : nothing}
      ${showSidebar && !tile ? html`<div part="sidebar-dimming" style="position:absolute;inset:0;z-index:19;background:rgba(0,0,0,0.2)" @click=${() => { this.sidebarHidden = true; }}></div>` : nothing}
      ${showSidebar ? html`<div class="sidebar" part="sidebar" style="width:${sidebarW}px">
          <div class="top"><ui-bar-button-item image="sidebar.leading" @primaryActionTriggered=${() => { this.sidebarHidden = true; }}></ui-bar-button-item>
            <span style="flex:1"></span><ui-bar-button-item system-item="edit"></ui-bar-button-item></div>
          <ui-collection-view list-appearance="sidebar" .scrolls=${true}>
            <ui-list-section>${this.tabs.filter((t) => !(t instanceof UITabGroup) && !t.isTabHidden).map((t) => this.sidebarCell(t, sel))}</ui-list-section>
            ${this.tabs.filter((t): t is UITabGroup => t instanceof UITabGroup && !t.isTabHidden).map((g) => html`<ui-list-section .header=${g.title} collapsible>
              ${g.children_.filter((t) => !t.isTabHidden).map((t) => this.sidebarCell(t, sel))}</ui-list-section>`)}
          </ui-collection-view></div>` : nothing}
      ${!floating && !this.isTabBarHidden ? html`<ui-tab-bar part="tab-bar" .selectedIndex=${Math.max(0, barTabs.findIndex((b) => b.identifier === selectedBarId))}
          @didSelectItem=${(e: CustomEvent) => { e.stopPropagation(); this.select(barTabs[e.detail.index].identifier); }}>
          ${barTabs.map((t) => html`<ui-tab-bar-item .title=${t.title} .image=${t.image ?? null} .badgeValue=${t.badgeValue ?? null}></ui-tab-bar-item>`)}
        </ui-tab-bar>` : nothing}`;
  }

  private sidebarCell(t: UITab, sel: UITab | null) {
    return html`<ui-collection-view-list-cell configuration="sidebarCell" .text=${t.title} .image=${t.image} ?selected=${t === sel}
      .accessories=${t.badgeValue ? [{ type: 'label', text: t.badgeValue }] : []}
      @didSelectItem=${(e: Event) => { e.stopPropagation(); this.select(t.identifier); }}></ui-collection-view-list-cell>`;
  }
}
define('ui-tab-bar-controller', UITabBarController);

declare global {
  interface HTMLElementTagNameMap { 'ui-tab-bar-controller': UITabBarController; 'ui-tab': UITab; 'ui-tab-group': UITabGroup; 'ui-search-tab': UISearchTab }
}
