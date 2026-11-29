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
    this.style.alignItems = align[this.alignment] ?? 'stretch';
    const m = this.directionalLayoutMargins;
    this.style.padding = this.isLayoutMarginsRelativeArrangement ? `${m.top}px ${m.trailing}px ${m.bottom}px ${m.leading}px` : '';
  }

  protected override render() { return html`<slot></slot>`; }
}
define('ui-stack-view', UIStackView);
declare global { interface HTMLElementTagNameMap { 'ui-stack-view': UIStackView } }
