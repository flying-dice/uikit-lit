/**
 * <ui-stack-view> — UIStackView (UIStackView.h): lays out its arranged subviews (its children) in a row or column.
 *
 * axis: horizontal | vertical · spacing (pt) · alignment: fill | leading | top | center | trailing | bottom |
 * firstBaseline | lastBaseline · distribution: fill | fillEqually | fillProportionally | equalSpacing | equalCentering
 * · layout-margins-relative-arrangement (isLayoutMarginsRelativeArrangement) with directionalLayoutMargins.
 * Hidden arranged subviews drop out of the layout, as in UIKit.
 *
 *   const stack = new UIStackView([titleLabel, keyLabel]);
 *   stack.axis = 'vertical';
 *   stack.spacing = 4;
 */
import { html, css, type PropertyValues } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { contentHuggingPriority } from '../../foundation/auto-layout.js';

const NO_INTRINSIC_SIZE = new Set(['ui-view', 'ui-scroll-view', 'ui-collection-view', 'ui-table-view']);
/** A view with no intrinsic content size, or a nested stack whose stretch comes from one. */
function hasNoIntrinsicSize(v: HTMLElement): boolean {
  if (NO_INTRINSIC_SIZE.has(v.localName)) return v.localName !== 'ui-view' || v.childElementCount === 0;
  return v.localName === 'ui-stack-view' && [...v.children].some((c) => c instanceof HTMLElement && !c.hidden && hasNoIntrinsicSize(c));
}

export type UIStackViewAxis = 'horizontal' | 'vertical';
export type UIStackViewAlignment = 'fill' | 'leading' | 'top' | 'center' | 'trailing' | 'bottom' | 'firstBaseline' | 'lastBaseline';
export type UIStackViewDistribution = 'fill' | 'fillEqually' | 'fillProportionally' | 'equalSpacing' | 'equalCentering';

const align: Record<UIStackViewAlignment, string> = {
  fill: 'stretch', leading: 'flex-start', top: 'flex-start', center: 'center', trailing: 'flex-end', bottom: 'flex-end',
  firstBaseline: 'first baseline', lastBaseline: 'last baseline',
};

export class UIStackView extends UIView {
  static override properties = {
    ...UIView.properties,
    axis: { reflect: true },
    spacing: { type: Number },
    alignment: { reflect: true },
    distribution: { reflect: true },
    isLayoutMarginsRelativeArrangement: { type: Boolean, attribute: 'layout-margins-relative-arrangement' },
    directionalLayoutMargins: { attribute: false },
  };
  axis: UIStackViewAxis = 'horizontal';
  spacing = 0;
  alignment: UIStackViewAlignment = 'fill';
  distribution: UIStackViewDistribution = 'fill';
  isLayoutMarginsRelativeArrangement = false;
  directionalLayoutMargins = { top: 8, leading: 8, bottom: 8, trailing: 8 };

  /** UIStackView(arrangedSubviews:) */
  constructor(arrangedSubviews: HTMLElement[] = []) {
    super();
    if (arrangedSubviews.length) this.append(...arrangedSubviews);
  }

  static override styles = [UIView.baseStyles, css`
    :host { display: flex; flex-direction: row; gap: var(--_spacing, 0px); min-width: 0; }
    :host([axis=vertical]) { flex-direction: column; }
    ::slotted(*) { min-width: 0; }
    ::slotted([hidden]) { display: none !important; }
    :host([distribution=fillEqually]) ::slotted(*) { flex: 1 1 0; }
    :host([distribution=fillProportionally]) ::slotted(*) { flex: 1 1 auto; }
    :host([distribution=equalSpacing]) { justify-content: space-between; }
    :host([distribution=equalCentering]) { justify-content: space-around; }
  `];

  /** UIStackView.arrangedSubviews */
  get arrangedSubviews(): HTMLElement[] { return [...this.children].filter((c): c is HTMLElement => c instanceof HTMLElement); }
  addArrangedSubview(view: HTMLElement) { this.append(view); }
  insertArrangedSubview(view: HTMLElement, index: number) { this.insertBefore(view, this.arrangedSubviews[index] ?? null); }
  removeArrangedSubview(view: HTMLElement) { if (view.parentElement === this) view.remove(); }

  #customSpacing = new Map<HTMLElement, number>();
  /** setCustomSpacing(_:after:) — the space after one arranged subview, in place of `spacing`. */
  setCustomSpacing(spacing: number, options: { after: HTMLElement }) {
    this.#customSpacing.set(options.after, spacing);
    this.requestUpdate();
  }
  /** customSpacing(after:) — the custom space after an arranged subview, or `spacing` when it has none. */
  customSpacing(options: { after: HTMLElement }): number { return this.#customSpacing.get(options.after) ?? this.spacing; }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.style.setProperty('--_spacing', `${this.spacing}px`);
    // Custom spacing after a view: the gap plus a margin making up the difference.
    const side = this.axis === 'vertical' ? 'marginBottom' : 'marginInlineEnd';
    for (const [view, spacing] of this.#customSpacing) {
      if (view.parentElement !== this) { this.#customSpacing.delete(view); continue; }
      view.style[side] = `${spacing - this.spacing}px`;
    }
    // Arranged subviews align by their rect (UIView.alignmentRectInsets), vertically here (UIKit rounds the horizontal fit into the same row).
    for (const v of this.arrangedSubviews) {
      const i = (v as HTMLElement & { alignmentRectInsets?: { top: number; bottom: number } }).alignmentRectInsets;
      if (!i) continue;
      v.style.marginTop = i.top ? `${-i.top}px` : '';
      if (!this.#customSpacing.has(v)) v.style.marginBottom = i.bottom ? `${-i.bottom}px` : '';
    }
    this.#distributeFill();
    this.style.alignItems = align[this.alignment] ?? 'stretch';
    const m = this.directionalLayoutMargins;
    this.style.padding = this.isLayoutMarginsRelativeArrangement ? `${m.top}px ${m.trailing}px ${m.bottom}px ${m.leading}px` : '';
  }

  /**
   * Distribution `.fill`: the space left over goes to the arranged subview without an intrinsic content size (a plain
   * view, scroll, collection or table view, or a stack holding one) with the lowest content-hugging priority along the
   * axis (the last of equals); with none, nothing grows. So a bare `UIView()` spacer pushes its neighbours apart. Subviews that
   * set their own `flex-grow` are left alone.
   */
  #grown?: HTMLElement;
  #distributeFill() {
    if (this.#grown) { this.#grown.style.removeProperty('flex-grow'); this.#grown = undefined; }
    if (this.distribution !== 'fill') return;
    const axis = this.axis === 'vertical' ? 'vertical' : 'horizontal';
    const views = this.arrangedSubviews.filter((v) => !v.hidden);
    if (views.some((v) => getComputedStyle(v).flexGrow !== '0')) return;
    let best: HTMLElement | undefined, lowest = 1000;
    for (const v of views) {
      if (!hasNoIntrinsicSize(v)) continue;
      const priority = contentHuggingPriority(v, axis);
      if (priority < 1000 && priority <= lowest) { lowest = priority; best = v; }
    }
    // With every view sized intrinsically, the one with the lowest hugging priority (below required) stretches, as
    // UIKit's `.fill` does: a text field beside an icon fills the row.
    if (!best) {
      for (const v of views) {
        const priority = contentHuggingPriority(v, axis);
        if (priority < lowest) { lowest = priority; best = v; }
      }
    }
    if (best) { best.style.flexGrow = '1'; this.#grown = best; }
  }

  protected override render() { return html`<slot @slotchange=${() => this.#distributeFill()}></slot>`; }
}
define('ui-stack-view', UIStackView);
declare global { interface HTMLElementTagNameMap { 'ui-stack-view': UIStackView } }
