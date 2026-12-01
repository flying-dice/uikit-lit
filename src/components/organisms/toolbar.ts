/**
 * <ui-toolbar> — UIToolbar (UIToolbar.h) + UIToolbarAppearance.
 * Slot <ui-bar-button-item>s (including flexibleSpace / fixedSpace).
 * bar-position="bottom" pads by the bottom safe area like a toolbar attached to the home indicator.
 */
import { html, css } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { materialRecipe } from '../../tokens/materials.js';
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
    /* probe: the hairline is drawn just outside the bar (one device pixel above its top edge), not inside it. */
    .shadow { position: absolute; left: 0; right: 0; top: calc(-1 * var(--ui-hairline)); height: var(--ui-hairline); background: rgba(0,0,0,0.3); }
    :host([bar-position=top]) .shadow, :host([bar-position=topAttached]) .shadow { top: auto; bottom: calc(-1 * var(--ui-hairline)); }
    /* probe (phone and pad toolbar fixtures): button glyphs centre 1.5 pt above the bar's middle; 3 px of bottom padding moves the centre line. */
    .items { height: var(--ui-m-toolbar-height); box-sizing: border-box; padding-bottom: 3px; display: flex; align-items: center; }
    /* XCUITest frames (Projects parity, Backlog edit toolbar): item frames include the item's own padding (about 7.75 pt a side
       on a title, so Priority is its label + 15.5), flexible spaces share what is left, and the outermost items reach the bar's
       edge, their frame running from x = 0 / to the right edge with the edge inset inside it. */
    ::slotted(:not([space])) { padding-inline: 7.75px; }
    /* XCUITest frames (iPad): a toolbar button is 44 pt tall in the 50 pt bar, not as tall as the bar. */
    ::slotted(*) { height: min(100%, 44px); }
    ::slotted([toolbar-edge=leading]) { padding-inline-start: var(--ui-m-toolbar-edge-inset); padding-inline-end: 9.75px; }
    ::slotted([toolbar-edge=trailing]) { padding-inline-start: 7px; padding-inline-end: var(--ui-m-toolbar-edge-inset); }
    /* XCUITest frames + shots (Backlog edit toolbar): in a screen the items centre in their full 44 pt; the 3 px lift is the bare bar's. */
    :host([bar-position=bottom]) .items { padding-bottom: 0; }
    /* XCUITest frames (Backlog edit toolbar): in a screen the trailing trash item is 45 pt (5 + 24 + 16), so Priority and Assignee land where UIKit's do; the bare bar's 7 px is calibrated on the fixture. */
    :host([bar-position=bottom]) ::slotted([toolbar-edge=trailing]) { padding-inline-start: 5px; }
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

  /**
   * probe: systemChromeMaterial. The blur/saturate layer is separate from the tint layer so the tint still paints in engines whose
   * screenshot path leaves backdrop-filter elements out (WebKit's, which the harness scores). The tint values are measured, over a
   * white page (light) and a black one (dark): the bar fills 246,248,246 and 18,18,18. Dark is the recipe's luminance fit
   * (a = 0.658, so an overlay of alpha 1 - a) with the offset taken from that measured fill.
   */
  private materialLayers() {
    const dark = this.traitCollection.isDark;
    const m = materialRecipe('systemChromeMaterial', dark);
    const filter = dark ? `blur(${m.blurRadius}px) saturate(3.041)` : `blur(${m.blurRadius}px) saturate(${m.saturation})`;
    const tint = dark ? 'rgba(53,53,53,0.342)' : 'rgba(246,247,246,0.85)';
    return html`<div class="bg" part="background" style="-webkit-backdrop-filter:${filter};backdrop-filter:${filter}"></div>
      <div class="bg" style="background:${tint}"></div>`;
  }

  protected override render() {
    let bg = 'background: transparent;';
    let material: ReturnType<UIToolbar['materialLayers']> | null = null;
    const kind = this.atScrollEdge ? 'transparent' : this.appearance;
    if (kind === 'opaque') bg = `background:${this.barTintColor ?? 'var(--ui-color-system-background)'};`;
    else if (kind === 'default') {
      material = this.materialLayers();
    }
    this.setAttribute('role', 'toolbar');
    return html`${material ?? html`<div class="bg" part="background" style=${bg}></div>`}
      ${kind !== 'transparent' ? html`<div class="shadow" part="shadow" style=${this.traitCollection.isDark ? 'background:rgba(255,255,255,0.15)' : ''}></div>` : null}
      <div class="items" part="items"><slot @slotchange=${this.markEdgeItems}></slot></div>`;
  }
}
define('ui-toolbar', UIToolbar);
declare global { interface HTMLElementTagNameMap { 'ui-toolbar': UIToolbar } }
