/**
 * <ui-tab-bar> — UITabBar (UITabBar.h) with <ui-tab-bar-item> — UITabBarItem (UITabBarItem.h)
 * <ui-floating-tab-bar> — the iPadOS 18 floating tab bar UITabBarController shows in
 *   regular width (UIKit's private _UIFloatingTabBar), used by <ui-tab-bar-controller>.
 *
 * UITabBar layout follows traits like UIKit: phone + regular height → stacked items
 * (image over 10 pt title, 49 pt bar); compact height or pad idiom → inline items.
 * Events: didSelectItem (UITabBarDelegate tabBar:didSelectItem:).
 */
import type { UIImage } from '../../foundation/image.js';
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { cssColor } from '../../foundation/color.js';
import { materialCSS } from '../../tokens/materials.js';
import { sysFont } from '../shared.js';
import type { UITraitCollection } from '../../foundation/trait-collection.js';
import '../atoms/image-view.js';
import '../../foundation/shape.js';
import { fillVariant } from '../../foundation/symbols.js';

export class UITabBarItem extends UIView {
  static override properties = {
    ...UIView.properties,
    title: {},
    image: {},
    selectedImage: { attribute: 'selected-image' },
    badgeValue: { attribute: 'badge-value' },
    badgeColor: { attribute: 'badge-color' },
    isEnabled: { type: Boolean, attribute: 'is-enabled', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    tag: { type: Number },
    identifier: {},
  };
  override title = '';
  image: string | UIImage | null = null;
  selectedImage: string | UIImage | null = null;
  badgeValue: string | null = null;
  badgeColor: string | null = null;
  isEnabled = true;
  tag = 0;
  identifier: string | null = null;
  // Items are data; the bar renders them.
  static override styles = [UIView.baseStyles, css`:host { display: none; }`];
  protected override updated(c: PropertyValues) { super.updated(c); (this.parentElement as UITabBar | null)?.requestUpdate?.(); }
  protected override render() { return nothing; }
}
define('ui-tab-bar-item', UITabBarItem);

function badge(value: string, color: string | null) {
  return html`<span class="badge" part="badge" style="background:${cssColor(color, 'var(--ui-color-system-red)')}">${value}</span>`;
}

export class UITabBar extends UIView {
  static override properties = {
    ...UIView.properties,
    selectedIndex: { type: Number, attribute: 'selected-index' },
    unselectedItemTintColor: { attribute: 'unselected-item-tint-color' },
    itemPositioning: { attribute: 'item-positioning' },
    appearance: {},
    atScrollEdge: { type: Boolean, attribute: 'at-scroll-edge' },
  };
  selectedIndex = 0;
  unselectedItemTintColor: string | null = null;
  itemPositioning: 'automatic' | 'fill' | 'centered' = 'automatic';
  appearance: 'default' | 'opaque' | 'transparent' = 'default';
  atScrollEdge = false;

  get items(): UITabBarItem[] { return Array.from(this.querySelectorAll(':scope > ui-tab-bar-item')); }
  get selectedItem(): UITabBarItem | null { return this.items[this.selectedIndex] ?? null; }

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; z-index: 10; padding-bottom: var(--ui-safe-area-bottom, 0px); }
    .bg { position: absolute; inset: 0; z-index: -1; }
    .shadow { position: absolute; left: 0; right: 0; top: 0; height: var(--ui-hairline); background: rgba(0,0,0,0.3); }
    .items { display: flex; height: var(--ui-m-tab-bar-height); justify-content: center; }
    :host([inline]) .items { height: var(--ui-m-tab-bar-compact-height); }
    /* probe (iPad): items form a centred group, each ≥ tabBarItemMinWidth, separated by tabBarItemSpacing; 13 pt regular titles */
    :host([idiom=pad]) .items { height: var(--ui-m-tab-bar-height); gap: var(--ui-m-tab-bar-item-spacing); }
    /* probe: each button is max(min width, content + 2 × padding); buttons sit tabBarItemSpacing apart */
    :host([idiom=pad]) .item { flex: 0 0 auto; max-width: none; min-width: var(--ui-m-tab-bar-item-min-width); box-sizing: border-box; padding-inline: var(--ui-m-tab-bar-item-padding-h); }
    :host([idiom=pad]) .title { ${sysFont(13)}; }
    /* probe: image view minY 4.67, label minY 35.33 (phone, stacked) */
    .item { all: unset; flex: 1 1 0; max-width: 200px; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding-top: var(--ui-m-tab-bar-item-image-top);
      cursor: default; position: relative; }
    :host(:not([inline])) .title { position: absolute; top: var(--ui-m-tab-bar-item-title-top); left: 0; right: 0; text-align: center; }
    /* XCUITest frames (Projects parity, iPhone): each stacked button is inset 2 pt at the sides and 1 pt at the top
       (130 × 48 in a 134 × 49 slot); the image and title stay where they were. */
    :host(:not([idiom=pad]):not([inline])) .item { margin: 1px 2px 0; padding-top: calc(var(--ui-m-tab-bar-item-image-top) - 1px); }
    :host(:not([idiom=pad]):not([inline])) .title { top: calc(var(--ui-m-tab-bar-item-title-top) - 1px); }
    :host([inline]) .item { flex-direction: row; justify-content: center; padding-top: 0; gap: var(--ui-m-tab-bar-item-image-title-spacing, 6px); align-items: center; }
    :host([idiom=pad][inline]) .item { padding-top: max(0px, calc(2 * var(--ui-m-tab-bar-inline-center-y) - var(--ui-m-tab-bar-height))); }
    .title { ${sysFont(10, 'medium')}; white-space: nowrap; }
    :host([inline]) .title { ${sysFont(13, 'medium')}; }
    /* iPad's titles are footnote Regular (probe: .SFUI-Regular 13), side by side or stacked. */
    :host([idiom=pad]) .title, :host([idiom=pad][inline]) .title { ${sysFont(13)}; }
    .img { position: relative; display: flex; height: 28px; align-items: center; justify-content: center; }
    :host([inline]) .img { height: auto; }
    .imgbox { position: relative; display: inline-flex; }
    /* probe: the badge is placed from its item's image view frame */
    .badge { position: absolute; top: var(--ui-m-tab-bar-badge-offset-y); inset-inline-start: calc(100% + var(--ui-m-tab-bar-badge-offset-x)); min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; color: #fff;
      ${sysFont(13)}; line-height: 18px; text-align: center; }
    .item[disabled] { opacity: 0.4; }
  `];

  protected override traitCollectionDidChange(_p: UITraitCollection) { this.requestUpdate(); }

  private select(i: number) {
    const item = this.items[i];
    if (!item?.isEnabled) return;
    this.selectedIndex = i;
    this.dispatchEvent(new CustomEvent('didSelectItem', { bubbles: true, composed: true, detail: { index: i, item } }));
  }

  protected override render() {
    const tc = this.traitCollection;
    const inline = tc.userInterfaceIdiom === 'pad' || tc.verticalSizeClass === 'compact';
    this.toggleAttribute('inline', inline);
    this.setAttribute('idiom', tc.metricIdiom);
    this.setAttribute('role', 'tablist');
    let bg = 'background:transparent;';
    const kind = this.atScrollEdge ? 'transparent' : this.appearance;
    if (kind === 'opaque') bg = 'background: var(--ui-color-system-background);';
    else if (kind === 'default') {
      const m = materialCSS('systemChromeMaterial', tc.isDark);
      bg = `-webkit-backdrop-filter:${m.backdrop};backdrop-filter:${m.backdrop};background:${m.background};`;
    }
    const unsel = cssColor(this.unselectedItemTintColor, 'var(--ui-color-system-gray)');
    return html`<div class="bg" part="background" style=${bg}></div>${kind !== 'transparent' ? html`<div class="shadow" part="shadow"></div>` : nothing}
      <div class="items" part="items"><slot></slot>${this.items.map((it, i) => {
        const selected = i === this.selectedIndex;
        const color = selected ? 'var(--ui-tint)' : unsel;
        // probe: UITabBar renders SF Symbols in their .fill variant (house → house.fill). Its image views'
        // preferredSymbolConfiguration is pointSize 18, medium, large in both layouts, and that exact box is probed
        // (symbolBoxes[name].exact['18-medium-large'], house.fill 33.33 × 28).
        const raw = selected && it.selectedImage ? it.selectedImage : it.image;
        // Symbol names take their .fill variant; UIImage objects are used as given.
        const image = typeof raw === 'string' && !/^(https?:|data:|\/|\.)/.test(raw) ? fillVariant(raw) : raw;
        return html`<button class="item" role="tab" aria-selected=${selected} ?disabled=${!it.isEnabled} style="color:${color}" @click=${() => this.select(i)}>
          ${image ? html`<span class="img"><span class="imgbox"><ui-image-view .image=${image} point-size="18" symbol-weight="medium" symbol-scale="large" tint-color=${color}></ui-image-view>
            ${it.badgeValue != null ? badge(it.badgeValue, it.badgeColor) : nothing}</span></span>` : nothing}
          ${it.title ? html`<span class="title">${it.title}</span>` : nothing}</button>`;
      })}</div>`;
  }
}
define('ui-tab-bar', UITabBar);

export interface FloatingTab { identifier: string; title: string; image?: string | UIImage | null; badgeValue?: string | null; /** Show the image alone (a search tab). */ iconOnly?: boolean }

export class UIFloatingTabBar extends UIView {
  static override properties = {
    ...UIView.properties,
    tabs: { attribute: false },
    selectedIdentifier: { attribute: 'selected-identifier' },
    showsSidebarButton: { type: Boolean, attribute: 'shows-sidebar-button' },
  };
  tabs: FloatingTab[] = [];
  selectedIdentifier: string | null = null;
  showsSidebarButton = false;

  static override styles = [UIView.baseStyles, css`
    /* probe (tab-bar-controller-sidebar-hidden): the platter is centred; in tabSidebar mode the sidebar button is its
       first item (56 × item height, glyph centred) and the tabs follow it */
    :host { display: flex; align-items: center; justify-content: center; pointer-events: none; position: relative; }
    .platter { pointer-events: auto; position: relative; display: flex; align-items: center; height: var(--ui-m-floating-tab-bar-platter-height);
      padding: 0 var(--ui-m-floating-tab-bar-platter-padding); gap: 0; }
    .sidebar { all: unset; pointer-events: auto; position: relative; flex: none; width: var(--ui-m-floating-tab-bar-sidebar-button-width); height: var(--ui-m-floating-tab-bar-item-height); display: flex; align-items: center; justify-content: center; }
    /* probe: 17 pt items — selected semibold in tint, others medium in label; selection pill = systemBackground + shadow 0 2 16 @ 8% */
    .tab { all: unset; position: relative; height: var(--ui-m-floating-tab-bar-item-height); padding: 0 var(--ui-m-floating-tab-bar-item-padding-h); display: flex; align-items: center; gap: 6px;
      ${sysFont(17, 'medium')}; color: var(--ui-color-label); cursor: default; white-space: nowrap; }
    .tab.selected { color: var(--ui-tint); ${sysFont(17, 'semibold')}; }
    .sel { filter: drop-shadow(0 var(--ui-m-floating-tab-bar-selection-shadow-offset-y) calc(var(--ui-m-floating-tab-bar-selection-shadow-radius) / 2) rgba(0,0,0,var(--ui-m-floating-tab-bar-selection-shadow-opacity-n, 0.08))); }
    .badge { min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--ui-color-system-red); color: #fff; ${sysFont(13)}; line-height: 18px; text-align: center; }
  `];

  protected override traitCollectionDidChange(_p: UITraitCollection) { this.requestUpdate(); }

  protected override render() {
    // probe: the floating tab bar platter backdrop uses .systemMaterial
    const m = materialCSS('systemMaterial', this.traitCollection.isDark);
    // probe: platter = material backdrop + rgba(0,0,64,0.06) overlay (light)
    const platterFill = this.traitCollection.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,64,0.059)';
    const selFill = this.traitCollection.isDark ? 'var(--ui-color-system-gray3)' : 'var(--ui-color-system-background)';
    return html`
      <div class="platter" part="platter" role="tablist">
        <ui-shape radius="capsule" fill=${platterFill} style="-webkit-backdrop-filter:${m.backdrop};backdrop-filter:${m.backdrop};border-radius:999px"></ui-shape>
        ${this.showsSidebarButton ? html`<button class="sidebar" part="sidebar-button" aria-label="Show Sidebar"
            @click=${() => this.dispatchEvent(new CustomEvent('sidebarButtonTapped', { bubbles: true, composed: true }))}>
            <ui-image-view image="sidebar.leading" point-size="17" symbol-weight="medium"></ui-image-view></button>` : nothing}
        ${this.tabs.map((t) => {
          const selected = t.identifier === this.selectedIdentifier;
          return html`<button class="tab ${selected ? 'selected' : ''}" role="tab" aria-selected=${selected}
              @click=${() => { this.selectedIdentifier = t.identifier; this.dispatchEvent(new CustomEvent('didSelectTab', { bubbles: true, composed: true, detail: { identifier: t.identifier } })); }}>
            ${selected ? html`<ui-shape class="sel" radius="capsule" fill=${selFill}></ui-shape>` : nothing}
            ${t.title && !t.iconOnly ? t.title : html`<ui-image-view aria-label=${t.title} .image=${t.image} point-size="17" symbol-weight="medium" tint-color=${selected ? 'tint' : 'label'}></ui-image-view>`}
            ${t.badgeValue ? html`<span class="badge">${t.badgeValue}</span>` : nothing}</button>`;
        })}
      </div>`;
  }
}
define('ui-floating-tab-bar', UIFloatingTabBar);

declare global {
  interface HTMLElementTagNameMap { 'ui-tab-bar': UITabBar; 'ui-tab-bar-item': UITabBarItem; 'ui-floating-tab-bar': UIFloatingTabBar }
}
