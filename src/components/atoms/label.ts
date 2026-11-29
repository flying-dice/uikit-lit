/**
 * <ui-label> — UILabel (UILabel.h)
 *
 * Properties mirror UILabel: text, font, textColor, textAlignment, lineBreakMode,
 * numberOfLines (0 = unlimited), adjustsFontForContentSizeCategory, isEnabled.
 * Line height is UIFont.lineHeight (not HIG leading), matching UILabel's layout.
 */
import { html, css, nothing } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { cssColor, type UIColor } from '../../foundation/color.js';
import { textAlignCSS, type NSLineBreakMode, type NSTextAlignment } from '../../foundation/geometry.js';
import { fontDeclarations, wrappingLineCSS } from '../shared.js';
import { UIFont } from '../../foundation/font.js';

export class UILabel extends UIView {
  static override properties = {
    ...UIView.properties,
    text: {},
    font: {},
    textColor: { attribute: 'text-color' },
    textAlignment: { attribute: 'text-alignment' },
    lineBreakMode: { attribute: 'line-break-mode' },
    numberOfLines: { type: Number, attribute: 'number-of-lines' },
    isEnabled: { type: Boolean, attribute: 'is-enabled', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    adjustsFontForContentSizeCategory: { type: Boolean, attribute: 'adjusts-font-for-content-size-category' },
  };

  text: string | null = null;
  /** UILabel.font: a UIFont, or a text-style / system font name ('body', 'headline.emphasized', 'system:15:semibold'). */
  font: string | UIFont | null = 'body';
  textColor: string | UIColor | null = 'label';
  textAlignment: NSTextAlignment = 'natural';
  lineBreakMode: NSLineBreakMode = 'byTruncatingTail';
  numberOfLines = 1;
  isEnabled = true;
  /**
   * UIContentSizeCategoryAdjusting.adjustsFontForContentSizeCategory: a font from UIFontMetrics.scaledFont(for:) is
   * scaled again for the label's content size category. (Text-style fonts always follow Dynamic Type here.)
   */
  adjustsFontForContentSizeCategory = false;

  static override styles = [UIView.baseStyles, css`
    /* flow-root: the text's negative leading margins (wrappingLineCSS) stay inside the label. */
    :host { display: flow-root; min-width: 0; }
    /* UILabel's default lineBreakStrategy (.standard) avoids orphaned last words ≈ text-wrap: pretty */
    .text { display: block; white-space: pre-wrap; overflow-wrap: break-word; text-wrap: pretty; }
    .single { white-space: pre; overflow: hidden; }
    .multi { display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; }
  `];

  protected override render() {
    const color = this.isEnabled ? cssColor(this.textColor, 'var(--ui-color-label)') : 'var(--ui-color-tertiary-label)';
    const truncates = this.lineBreakMode.startsWith('byTruncating');
    const ellipsis = truncates ? 'ellipsis' : 'clip';
    const lines = this.numberOfLines;
    const cls = lines === 1 ? 'text single' : lines > 1 ? 'text multi' : 'text';
    const font = this.adjustsFontForContentSizeCategory && this.font instanceof UIFont ? this.font.adjusted(this.traitCollection) : this.font;
    // Wrapping text: UILabel's line pitch (lineHeight + leading) for text-style fonts.
    const pitch = lines === 1 ? '' : wrappingLineCSS(font, this.traitCollection);
    const style = `${fontDeclarations(font)} ${pitch} color:${color}; text-align:${textAlignCSS(this.textAlignment)};`
      + `text-overflow:${ellipsis};` + (lines > 1 ? `-webkit-line-clamp:${lines};` : '')
      + (this.lineBreakMode === 'byCharWrapping' ? 'word-break: break-all;' : '')
      + (this.lineBreakMode === 'byTruncatingHead' ? 'direction: rtl; text-align: end;' : '');
    return html`<span class=${cls} part="text" style=${style}>${this.text ?? nothing}<slot></slot></span>`;
  }
}
define('ui-label', UILabel);
declare global { interface HTMLElementTagNameMap { 'ui-label': UILabel } }
