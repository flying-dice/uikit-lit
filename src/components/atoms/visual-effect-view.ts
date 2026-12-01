/**
 * <ui-visual-effect-view> — UIVisualEffectView with UIBlurEffect / UIVibrancyEffect.
 *   effect="systemChromeMaterial" (any UIBlurEffect.Style)
 *   vibrancy="secondaryLabel" applies UIVibrancyEffect styling to slotted content.
 */
import { html, css } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import type { UIBlurEffectStyle } from '../../tokens/materials.js';
import { UIBlurEffect } from '../../foundation/blur-effect.js';
import type { UITraitCollection } from '../../foundation/trait-collection.js';

export type UIVibrancyEffectStyle = 'label' | 'secondaryLabel' | 'tertiaryLabel' | 'quaternaryLabel' | 'fill' | 'secondaryFill' | 'tertiaryFill' | 'separator';

export class UIVisualEffectView extends UIView {
  static override properties = {
    ...UIView.properties,
    effect: {},
    vibrancy: {},
  };
  effect: UIBlurEffectStyle | null = 'systemMaterial';
  vibrancy: UIVibrancyEffectStyle | null = null;

  static override styles = [UIView.baseStyles, css`
    :host { position: relative; isolation: isolate; }
    .backdrop { position: absolute; inset: 0; z-index: -1; pointer-events: none; border-radius: inherit; }
  `];

  /**
   * UIVisualEffectView.contentView: where subviews go (`effectView.contentView.addSubview(label)`), above the effect.
   * Here the slotted children already draw above the backdrop, so the content view is the effect view itself.
   */
  get contentView(): this { return this; }

  protected override traitCollectionDidChange(_p: UITraitCollection) { this.requestUpdate(); }

  protected override render() {
    let bg = '';
    if (this.effect) {
      const m = new UIBlurEffect(this.effect).css(this.traitCollection.isDark);
      bg = `-webkit-backdrop-filter:${m.backdrop};backdrop-filter:${m.backdrop};background:${m.background};`;
    }
    const vib = this.vibrancy ? `color: var(--ui-color-${this.vibrancy.replace(/([A-Z])/g, '-$1').toLowerCase()});` : '';
    return html`<div class="backdrop" part="backdrop" style=${bg}></div><div part="content" style=${vib}><slot></slot></div>`;
  }
}
define('ui-visual-effect-view', UIVisualEffectView);
declare global { interface HTMLElementTagNameMap { 'ui-visual-effect-view': UIVisualEffectView } }
