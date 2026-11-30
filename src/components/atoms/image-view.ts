/**
 * <ui-image-view> — UIImageView (UIImageView.h)
 *
 * image: SF Symbol name ("star.fill") or URL. Symbol images are template images tinted
 * with tintColor (inherited, like UIKit). preferredSymbolConfiguration is exposed as
 * point-size / symbol-weight / symbol-scale / text-style attributes.
 */
import { html, css, nothing } from 'lit';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import { UIView, define } from '../../foundation/view.js';
import { cssColor } from '../../foundation/color.js';
import type { UITraitCollection } from '../../foundation/trait-collection.js';
import { UIImage, UIImageSymbolConfiguration, toImage, type UIImageSymbolScale, type UIImageSymbolWeight } from '../../foundation/image.js';
import { objectFitCSS, type UIViewContentMode } from '../../foundation/geometry.js';
import type { UIFontTextStyle } from '../../tokens/typography.js';

export class UIImageView extends UIView {
  static override properties = {
    ...UIView.properties,
    image: {},
    highlightedImage: { attribute: 'highlighted-image' },
    isHighlighted: { type: Boolean, attribute: 'highlighted' },
    pointSize: { type: Number, attribute: 'point-size' },
    symbolWeight: { attribute: 'symbol-weight' },
    symbolScale: { attribute: 'symbol-scale' },
    textStyle: { attribute: 'text-style' },
    preferredSymbolConfiguration: { attribute: false },
    contentMode: { attribute: 'content-mode' },
    renderingMode: { attribute: 'rendering-mode' },
  };

  image: string | UIImage | null = null;
  highlightedImage: string | UIImage | null = null;
  isHighlighted = false;
  pointSize: number | null = null;
  symbolWeight: UIImageSymbolWeight = 'unspecified';
  symbolScale: UIImageSymbolScale = 'unspecified';
  textStyle: UIFontTextStyle | null = null;
  preferredSymbolConfiguration: UIImageSymbolConfiguration | null = null;
  contentMode: UIViewContentMode = 'scaleToFill';
  renderingMode: 'automatic' | 'alwaysOriginal' | 'alwaysTemplate' = 'automatic';

  /** UIImageView(image:) */
  constructor(image: string | UIImage | null = null) {
    super();
    if (image) this.image = image;
  }

  static override styles = [UIView.baseStyles, css`
    :host { display: inline-flex; align-items: center; justify-content: center; line-height: 0; color: var(--ui-tint); flex: none; }
    svg { display: block; }
    img { display: block; width: 100%; height: 100%; }
  `];

  get symbolConfiguration(): UIImageSymbolConfiguration {
    const attrs = new UIImageSymbolConfiguration(this.pointSize, this.symbolWeight, this.symbolScale, this.textStyle);
    const fromImage = toImage(this.image)?.symbolConfiguration ?? null;
    return (fromImage ?? new UIImageSymbolConfiguration()).applying(attrs).applying(this.preferredSymbolConfiguration);
  }

  /** Images from a UIImageAsset switch variant when the view's appearance changes. */
  protected override traitCollectionDidChange(previous: UITraitCollection) {
    super.traitCollectionDidChange(previous);
    if (toImage(this.image)?.imageAsset || toImage(this.highlightedImage)?.imageAsset) this.requestUpdate();
  }

  /** UIImageView.alignmentRectInsets: a symbol aligns by its alignment rect, smaller than its image size. */
  get alignmentRectInsets() {
    const img = toImage(this.image)?.resolved(this.traitCollection) ?? null;
    const none = { top: 0, leading: 0, bottom: 0, trailing: 0 };
    if (!img?.systemName) return none;
    const tc = this.traitCollection;
    const r = UIImage.renderSymbol(img.systemName, this.symbolConfiguration, tc.displayScale, tc.isRTL);
    const a = r?.alignment;
    if (!r || !a) return none;
    return { top: a.y, leading: a.x, bottom: r.height - a.y - a.height, trailing: r.width - a.x - a.width };
  }

  protected override render() {
    const img = toImage(this.isHighlighted && this.highlightedImage ? this.highlightedImage : this.image)?.resolved(this.traitCollection) ?? null;
    if (!img) return html`<slot></slot>`;
    if (img.systemName) {
      const tc = this.traitCollection;
      const r = UIImage.renderSymbol(img.systemName, this.symbolConfiguration, tc.displayScale, tc.isRTL);
      if (!r) return nothing;
      // An image made with withTintColor(_:renderingMode:) keeps its colour; template images take the view's tint.
      const color = img.tintColor ? cssColor(img.tintColor)
        : this.renderingMode === 'alwaysOriginal' ? 'currentColor' : (this.tintColor ? cssColor(this.tintColor) : 'var(--ui-tint)');
      return html`<span part="symbol" style="color:${color};width:${r.width}px;height:${r.height}px;display:block">${unsafeHTML(r.svg)}</span>`;
    }
    return html`<img part="image" src=${img.src ?? ''} alt="" style="object-fit:${objectFitCSS(this.contentMode)}" />`;
  }
}
define('ui-image-view', UIImageView);
declare global { interface HTMLElementTagNameMap { 'ui-image-view': UIImageView } }
