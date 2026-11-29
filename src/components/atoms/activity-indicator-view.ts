/**
 * <ui-activity-indicator-view> — UIActivityIndicatorView (UIActivityIndicatorView.h)
 * style: medium (20pt) | large (37pt); 8 spokes stepping at 1/8 s like UIKit's indicator.
 */
import { html, css, svg } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { cssColor } from '../../foundation/color.js';

export type UIActivityIndicatorViewStyle = 'medium' | 'large';

export class UIActivityIndicatorView extends UIView {
  static override properties = {
    ...UIView.properties,
    indicatorStyle: { attribute: 'indicator-style' },
    color: {},
    isAnimating: { type: Boolean, attribute: 'animating', reflect: true },
    hidesWhenStopped: { type: Boolean, attribute: 'hides-when-stopped', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
  };
  /** UIActivityIndicatorView.style (renamed: `style` is the CSS style attribute on HTMLElement). */
  indicatorStyle: UIActivityIndicatorViewStyle = 'medium';
  color: string | null = null;
  isAnimating = true;
  hidesWhenStopped = true;

  startAnimating() { this.isAnimating = true; }
  stopAnimating() { this.isAnimating = false; }

  static override styles = [UIView.baseStyles, css`
    :host { display: inline-block; flex: none; line-height: 0; }
    :host([hides-stopped]:not([animating])) { visibility: hidden; }
    svg { display: block; }
    .spin { animation: step 1s steps(8) infinite; transform-origin: 50% 50%; }
    @keyframes step { to { transform: rotate(360deg); } }
  `];

  protected override updated(changed: import('lit').PropertyValues) {
    super.updated(changed);
    this.toggleAttribute('hides-stopped', this.hidesWhenStopped);
  }

  protected override render() {
    const size = this.indicatorStyle === 'large' ? 'var(--ui-m-activity-indicator-large)' : 'var(--ui-m-activity-indicator-medium)';
    const large = this.indicatorStyle === 'large';
    // Spoke geometry in a 100-unit box (EST: probe snapshot calibrates).
    const spokes = Array.from({ length: 8 }, (_, i) => {
      const op = 1 - (i * 0.85) / 8;
      return svg`<rect x="45" y="${large ? 4 : 6}" width="10" height="${large ? 28 : 26}" rx="5" transform="rotate(${-i * 45} 50 50)" opacity="${op}" fill="currentColor"/>`;
    });
    return html`<svg viewBox="0 0 100 100" style="width:${size};height:${size};color:${cssColor(this.color, 'var(--ui-color-secondary-label)')}" role="progressbar" aria-label="In progress">
      <g class=${this.isAnimating ? 'spin' : ''}>${spokes}</g></svg>`;
  }
}
define('ui-activity-indicator-view', UIActivityIndicatorView);
declare global { interface HTMLElementTagNameMap { 'ui-activity-indicator-view': UIActivityIndicatorView } }
