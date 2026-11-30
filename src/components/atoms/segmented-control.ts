/**
 * <ui-segmented-control> — UISegmentedControl (UISegmentedControl.h)
 *
 * items: comma-separated titles, or `.items = ['Day', {image:'star'}]`.
 * selectedSegmentIndex (-1 = none), selectedSegmentTintColor, isMomentary,
 * apportionsSegmentWidthsByContent. Fires `valueChanged`.
 * iOS 13+ look: tertiarySystemFill track, raised selected segment, 13 pt titles
 * (semibold when selected), dividers hidden next to the selection.
 */
import type { UIImage } from '../../foundation/image.js';
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIControl } from '../../foundation/control.js';
import { define } from '../../foundation/view.js';
import { cssColor } from '../../foundation/color.js';
import { transitionCSS } from '../../foundation/timing.js';
import { sysFont } from '../shared.js';
import { metric } from '../../tokens/metrics.js';
import '../../foundation/shape.js';
import './image-view.js';
import type { UIMenuAction } from '../../foundation/menu.js';

export interface UISegment { title?: string; image?: string | UIImage; enabled?: boolean; /** insertSegment(action:at:animated:) */ action?: UIMenuAction }

export class UISegmentedControl extends UIControl {
  static override properties = {
    ...UIControl.properties,
    items: { converter: { fromAttribute: (v: string | null) => (v ? v.split(',').map((s) => ({ title: s.trim() })) : []) } },
    selectedSegmentIndex: { type: Number, attribute: 'selected-segment-index' },
    selectedSegmentTintColor: { attribute: 'selected-segment-tint-color' },
    isMomentary: { type: Boolean, attribute: 'is-momentary' },
    apportionsSegmentWidthsByContent: { type: Boolean, attribute: 'apportions-segment-widths-by-content' },
    pressedIndex: { state: true },
  };
  items: UISegment[] = [];
  selectedSegmentIndex = -1;
  selectedSegmentTintColor: string | null = null;
  isMomentary = false;
  apportionsSegmentWidthsByContent = false;
  pressedIndex = -1;

  get numberOfSegments() { return this.items.length; }

  /** UISegmentedControl(items:) / UISegmentedControl(frame:actions:) */
  constructor(init: { items?: (string | UISegment)[]; actions?: UIMenuAction[] } = {}) {
    super();
    if (init.items) this.items = init.items.map((i) => (typeof i === 'string' ? { title: i } : i));
    if (init.actions) this.items = init.actions.map((a) => ({ title: a.title, image: a.image ?? undefined, action: a }));
  }
  /** insertSegment(withTitle:at:animated:), insertSegment(with:at:animated:) (an image), insertSegment(action:at:animated:) */
  insertSegment(o: { withTitle?: string; with?: string; action?: UIMenuAction; at: number; animated?: boolean }) {
    const segment: UISegment = o.action ? { title: o.action.title, image: o.action.image ?? undefined, action: o.action } : { title: o.withTitle, image: o.with };
    const items = [...this.items];
    items.splice(Math.max(0, Math.min(o.at, items.length)), 0, segment);
    if (this.selectedSegmentIndex >= o.at) this.selectedSegmentIndex++;
    this.items = items;
  }
  /** removeSegment(at:animated:) */
  removeSegment(o: { at: number; animated?: boolean }) {
    this.items = this.items.filter((_, i) => i !== o.at);
    if (this.selectedSegmentIndex === o.at) this.selectedSegmentIndex = -1;
    else if (this.selectedSegmentIndex > o.at) this.selectedSegmentIndex--;
  }
  /** removeAllSegments() */
  removeAllSegments() { this.items = []; this.selectedSegmentIndex = -1; }
  /** setTitle(_:forSegmentAt:) */
  setTitle(title: string | null, forSegmentAt: number) { this.items = this.items.map((s, i) => (i === forSegmentAt ? { ...s, title: title ?? undefined } : s)); }
  /** titleForSegment(at:) */
  titleForSegment(at: number) { return this.items[at]?.title ?? null; }
  /** setImage(_:forSegmentAt:) */
  setImage(image: string | null, forSegmentAt: number) { this.items = this.items.map((s, i) => (i === forSegmentAt ? { ...s, image: image ?? undefined } : s)); }
  /** setEnabled(_:forSegmentAt:) */
  setEnabled(enabled: boolean, forSegmentAt: number) { this.items = this.items.map((s, i) => (i === forSegmentAt ? { ...s, enabled } : s)); }
  /** isEnabledForSegment(at:) */
  isEnabledForSegment(at: number) { return this.items[at]?.enabled !== false; }
  /** setAction(_:forSegmentAt:) */
  setAction(action: UIMenuAction, forSegmentAt: number) { this.items = this.items.map((s, i) => (i === forSegmentAt ? { ...s, action, title: action.title } : s)); }
  /** actionForSegment(at:) */
  actionForSegment(at: number) { return this.items[at]?.action ?? null; }
  /** probe: UISegmentedControl.layer.cornerRadius (continuous) */
  get cornerRadiusMetric() { return metric('segmentedControlCornerRadius', this.traitCollection.metricIdiom); }
  /** probe: a segmented control in a self-sizing cell is 32 pt tall but its cell is 47 pt (8 + 31 + 8): the frame extends 1 pt below the alignment rect. */
  get alignmentRectInsets() { return { top: 0, leading: 0, bottom: 1, trailing: 0 }; }
  protected override get handlesOwnTracking() { return true; }

  static override styles = [UIControl.baseStyles, css`
    /* min-height too: Auto Layout measures a view with an inline height of auto, which overrides this :host height but
       not a min-height (a segmented control in a self-sizing cell is 32 pt in UIKit, not its text's 16). */
    :host { display: inline-flex; height: var(--ui-m-segmented-control-height); min-height: var(--ui-m-segmented-control-height); position: relative; user-select: none; -webkit-user-select: none; min-width: 0; }
    /* probe: segments sit edge to edge, 1 pt apart (the divider column); only the selection is inset. A grid of
       minmax(0, 1fr) columns sizes every segment to the widest at intrinsic size (UIKit's equal widths) and still
       shrinks below that when the control is given a width. */
    .track { position: relative; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); column-gap: 1px; flex: 1; isolation: isolate; }
    .seg { all: unset; position: relative; min-width: 0; display: flex; align-items: center; justify-content: center;
      padding: 0 var(--ui-m-segmented-control-segment-padding-h); color: var(--ui-color-label); ${sysFont(13, 'regular')} }
    :host([apportions]) .track { grid-auto-columns: auto; }
    .seg.selected { ${sysFont(13, 'semibold')} }
    .seg[disabled] { color: var(--ui-color-tertiary-label); }
    .seg span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    /* UIKit sizes the equal segments from the labels at one fixed weight (a 269 pt "Board" control is 269 pt with any
       segment selected): an in-flow ghost at medium sets the width, the label sits over it at its own weight. */
    :host(:not([apportions])) .seg .t { position: relative; ${sysFont(13, 'regular')} }
    /* a navigation bar's title view is sized by UIKit 1.5 pt wider than the regular label (board: 89 pt segments, 87.5 at
       regular; a medium ghost measured 89.42 in Chrome, 0.42 over) */
    :host(:not([apportions])[in-bar]) .seg .t { padding: 0 0.75px; }
    :host(:not([apportions])) .seg .t::before { content: attr(data-t); visibility: hidden; }
    :host(:not([apportions])) .seg .t > span { position: absolute; inset: 0; display: block; text-align: center; font: inherit; ${sysFont(13, 'regular')} }
    :host(:not([apportions])) .seg.selected .t > span { ${sysFont(13, 'semibold')} }
    .seg.pressed:not(.selected) span, .seg.pressed:not(.selected) ui-image-view { opacity: 0.2; transition: none; }
    .seg span, .seg ui-image-view { transition: opacity 0.2s; }
    .divider { position: absolute; inset-inline-start: -1px; top: 50%; width: 1px; height: var(--ui-m-segmented-control-divider-height); transform: translateY(-50%);
      background: var(--ui-color-opaque-separator); opacity: 1; transition: opacity 0.2s; }
    .divider.hidden { opacity: 0; }
    .thumb { position: absolute; top: var(--ui-m-segmented-control-inset); bottom: var(--ui-m-segmented-control-inset); z-index: -1;
      filter: drop-shadow(0 3px 4px rgba(0,0,0,0.12)) drop-shadow(0 3px 0.5px rgba(0,0,0,0.04)); }
    .thumb.pressed { transform: scale(0.95); }
  `];

  private select(i: number) {
    if (!this.effectivelyEnabled || this.items[i]?.enabled === false) return;
    const action = this.items[i]?.action;
    if (this.isMomentary) { action?.handler?.(action); this.sendActions('valueChanged', { selectedSegmentIndex: i }); return; }
    if (i !== this.selectedSegmentIndex) { this.selectedSegmentIndex = i; action?.handler?.(action); this.sendActions('valueChanged', { selectedSegmentIndex: i }); }
  }

  private down(i: number, e: PointerEvent) {
    if (!this.effectivelyEnabled) return;
    this.pressedIndex = i;
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointerup', up);
      const target = (ev.composedPath()[0] as HTMLElement)?.closest?.('.seg') as HTMLElement | null;
      const idx = target ? Number(target.dataset.index) : this.pressedIndex;
      this.pressedIndex = -1;
      this.select(idx);
    };
    window.addEventListener('pointerup', up);
    e.preventDefault();
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.setAttribute('role', 'tablist');
    this.toggleAttribute('apportions', this.apportionsSegmentWidthsByContent);
    let inBar = false;
    for (let n: Node | null = this; n && !inBar; n = n.parentNode instanceof ShadowRoot ? n.parentNode.host : (n as Element).assignedSlot ?? n.parentNode) inBar = (n as Element).localName === 'ui-navigation-bar';
    this.toggleAttribute('in-bar', inBar);
  }

  protected override render() {
    const n = this.items.length;
    const sel = this.isMomentary ? -1 : this.selectedSegmentIndex;
    const thumbFill = this.selectedSegmentTintColor
      ? cssColor(this.selectedSegmentTintColor)
      // probe snapshot (dark): selected segment renders #5B5B60 over the track ≈ systemGray2 at 90%
      : (this.traitCollection.isDark ? 'color-mix(in srgb, var(--ui-color-system-gray2) 90%, transparent)' : '#FFFFFF');
    const t = transitionCSS('segmentSelection', 'inset-inline-start, width, transform');
    // probe: the selection is its segment inset by segmentedControlInset (Week 90…179 → pill 92…177)
    const seg = `((100% - ${Math.max(0, n - 1)}px) / ${n})`;
    const thumb = sel >= 0 && n > 0 && !this.apportionsSegmentWidthsByContent
      ? html`<div class="thumb ${this.pressedIndex === sel ? 'pressed' : ''}" part="selection" style="width:calc(${seg} - 2 * var(--ui-m-segmented-control-inset));inset-inline-start:calc(${seg} * ${sel} + ${sel}px + var(--ui-m-segmented-control-inset));transition:${t}">
          <ui-shape .radius=${this.cornerRadiusMetric - 2} fill=${thumbFill} stroke="rgba(0,0,0,0.04)" stroke-width="0.5"></ui-shape></div>`
      : nothing;
    return html`<ui-shape part="background" .radius=${this.cornerRadiusMetric} fill="var(--ui-color-tertiary-system-fill)"></ui-shape>
      <div class="track">${thumb}${this.items.map((item, i) => {
        const selected = i === sel;
        const hideDivider = i === 0 || i === sel || i - 1 === sel;
        const apportionedThumb = selected && this.apportionsSegmentWidthsByContent
          ? html`<div class="thumb" style="inset:var(--ui-m-segmented-control-inset)"><ui-shape radius="7" fill=${thumbFill}></ui-shape></div>` : nothing;
        return html`<button class="seg ${selected ? 'selected' : ''} ${this.pressedIndex === i ? 'pressed' : ''}" data-index=${i} role="tab" aria-selected=${selected}
            ?disabled=${item.enabled === false} @pointerdown=${(e: PointerEvent) => this.down(i, e)}>
          ${apportionedThumb}<span class="divider ${hideDivider ? 'hidden' : ''}"></span>
          ${item.image ? html`<ui-image-view .image=${item.image} point-size="13" symbol-weight=${selected ? 'semibold' : 'regular'} tint-color="label"></ui-image-view>` : nothing}
          ${item.title ? html`<span class="t" data-t=${item.title}><span>${item.title}</span></span>` : nothing}</button>`;
      })}</div>`;
  }
}
define('ui-segmented-control', UISegmentedControl);
declare global { interface HTMLElementTagNameMap { 'ui-segmented-control': UISegmentedControl } }
