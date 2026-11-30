/**
 * <ui-toolbar> — UIToolbar (UIToolbar.h) + UIToolbarAppearance.
 * Slot <ui-bar-button-item>s (including flexibleSpace / fixedSpace).
 * bar-position="bottom" pads by the bottom safe area like a toolbar attached to the home indicator.
 */
import { html, css } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { materialCSS } from '../../tokens/materials.js';
import type { UITraitCollection } from '../../foundation/trait-collection.js';
import type { UIBarAppearanceBackground } from './navigation-bar.js';
import '../molecules/bar-button-item.js';

export class UIToolbar extends UIView {
  static override properties = {
    ...UIView.properties,
    appearance: {},
    barPosition: { attribute: 'bar-position' },
    atScrollEdge: { type: Boolean, attribute: 'at-scroll-edge' },
    barTintColor: { attribute: 'bar-tint-color' },
  };
  appearance: UIBarAppearanceBackground = 'default';
  /** UIBarPosition */
  barPosition: 'any' | 'bottom' | 'top' | 'topAttached' = 'bottom';
  atScrollEdge = false;
  barTintColor: string | null = null;

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; z-index: 10; }
    .bg { position: absolute; inset: 0; z-index: -1; }
    .shadow { position: absolute; left: 0; right: 0; top: 0; height: var(--ui-hairline); background: rgba(0,0,0,0.3); }
    :host([bar-position=top]) .shadow, :host([bar-position=topAttached]) .shadow { top: auto; bottom: 0; }
    .items { height: var(--ui-m-toolbar-height); display: flex; align-items: center; }
    /* XCUITest frames (Projects parity, Backlog edit toolbar): item frames include the item's own padding (about 7.75 pt a side
       on a title, so Priority is its label + 15.5), flexible spaces share what is left, and the outermost items reach the bar's
       edge, their frame running from x = 0 / to the right edge with the edge inset inside it. */
    ::slotted(:not([space])) { padding-inline: 7.75px; }
    /* XCUITest frames (iPad): a toolbar button is 44 pt tall in the 50 pt bar, not as tall as the bar. */
    ::slotted(*) { height: min(100%, 44px); }
    ::slotted([toolbar-edge=leading]) { padding-inline-start: var(--ui-m-toolbar-edge-inset); padding-inline-end: 9.75px; }
    ::slotted([toolbar-edge=trailing]) { padding-inline-start: 5px; padding-inline-end: var(--ui-m-toolbar-edge-inset); }
    :host([bar-position=bottom]) { padding-bottom: max(0px, calc(var(--ui-safe-area-bottom, 0px) - var(--ui-m-toolbar-safe-area-delta, 0px))); }
  `];

  protected override traitCollectionDidChange(_p: UITraitCollection) { this.requestUpdate(); }

  /** The outermost real items (not spaces) know they sit at the bar's edges. */
  private markEdgeItems = (e: Event) => {
    const items = (e.target as HTMLSlotElement).assignedElements({ flatten: true }).filter((el) => !el.hasAttribute('space') && (el as HTMLElement).style.display !== 'none');
    for (const el of (e.target as HTMLSlotElement).assignedElements({ flatten: true })) el.removeAttribute('toolbar-edge');
    items[0]?.setAttribute('toolbar-edge', 'leading');
    if (items.length > 1) items[items.length - 1].setAttribute('toolbar-edge', 'trailing');
  };

  protected override render() {
    let bg = 'background: transparent;';
    const kind = this.atScrollEdge ? 'transparent' : this.appearance;
    if (kind === 'opaque') bg = `background:${this.barTintColor ?? 'var(--ui-color-system-background)'};`;
    else if (kind === 'default') {
      const m = materialCSS('systemChromeMaterial', this.traitCollection.isDark);
      bg = `-webkit-backdrop-filter:${m.backdrop};backdrop-filter:${m.backdrop};background:${m.background};`;
    }
    this.setAttribute('role', 'toolbar');
    return html`<div class="bg" part="background" style=${bg}></div>
      ${kind !== 'transparent' ? html`<div class="shadow" part="shadow"></div>` : null}
      <div class="items" part="items"><slot @slotchange=${this.markEdgeItems}></slot></div>`;
  }
}
define('ui-toolbar', UIToolbar);
declare global { interface HTMLElementTagNameMap { 'ui-toolbar': UIToolbar } }
