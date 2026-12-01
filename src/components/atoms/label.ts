/**
 * <ui-label> — UILabel (UILabel.h)
 *
 * Properties mirror UILabel: text, attributedText, font, textColor, textAlignment, lineBreakMode,
 * numberOfLines (0 = unlimited), isEnabled.
 * Line height is UIFont.lineHeight (not HIG leading), matching UILabel's layout.
 */
import { html, css, nothing } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { cssColor, type UIColor } from '../../foundation/color.js';
import { textAlignCSS, type NSLineBreakMode, type NSTextAlignment } from '../../foundation/geometry.js';
import { fontDeclarations, lineMetrics, wrappingLineCSS, attributedRunStyle, paragraphStyleCSS, attachmentBoundsCSS, lineSeparated, middleTruncated, middleTruncationCSS } from '../shared.js';
import { NSAttributedString } from '../../foundation/attributed-string.js';
import './image-view.js';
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
  };

  text: string | null = null;
  /** UILabel.font: a UIFont, or a text-style / system font name ('body', 'headline.emphasized', 'system:15:semibold'). */
  font: string | UIFont | null = 'body';
  textColor: string | UIColor | null = 'label';
  textAlignment: NSTextAlignment = 'natural';
  lineBreakMode: NSLineBreakMode = 'byTruncatingTail';
  numberOfLines = 1;
  isEnabled = true;

  #attributedText: NSAttributedString | null = null;
  /**
   * UILabel.attributedText: styled runs and paragraphs (fonts, colours, indents, attachments). The label's font and
   * colour fill in where a run has none; links are drawn in the tint colour but, as in UIKit, aren't interactive.
   * Setting text replaces it (the getter then gives the plain text as an attributed string).
   */
  get attributedText(): NSAttributedString | null {
    const own = this.#attributedText;
    if (own && own.string === (this.text ?? '')) return own;
    return this.text === null ? null : new NSAttributedString(this.text);
  }
  set attributedText(value: NSAttributedString | null) {
    this.#attributedText = value;
    this.text = value?.string ?? null;
    this.requestUpdate();
  }

  #ro?: ResizeObserver;
  /** A system font that is not a text style has no leading: the block's height is ⌈n·lineHeight⌉ in device pixels, not n·⌈lineHeight⌉. */
  #fitFrame = 0;
  #fitBlock = () => {
    const text = this.renderRoot?.querySelector<HTMLElement>('.text');
    if (!text || this.numberOfLines === 1) return;
    const { lineHeight, leading } = lineMetrics(this.font, this.traitCollection);
    if (leading) return;
    const scale = parseFloat(getComputedStyle(this).getPropertyValue('--ui-display-scale')) || this.traitCollection.displayScale;
    text.style.marginBlockEnd = '0px';
    const h = text.getBoundingClientRect().height;
    const n = Math.max(1, Math.round(h / lineHeight));
    const want = Math.ceil(n * lineHeight * scale - 1e-6) / scale;
    text.style.marginBlockEnd = `${Math.max(0, Math.round((want - n * lineHeight) * 1000) / 1000)}px`;
  };
  override connectedCallback() {
    super.connectedCallback();
    // Refit on the next frame, never inside the callback: the fit changes this label's own height, which the observer
    // would see again in the same frame ("ResizeObserver loop completed with undelivered notifications"). The fit is
    // idempotent, so the resize it causes refits to the same margin and the chain stops there.
    if (typeof ResizeObserver !== 'undefined') {
      this.#ro = new ResizeObserver(() => {
        cancelAnimationFrame(this.#fitFrame);
        this.#fitFrame = requestAnimationFrame(this.#fitBlock);
      });
      this.#ro.observe(this);
    }
  }
  override disconnectedCallback() { super.disconnectedCallback(); this.#ro?.disconnect(); this.#ro = undefined; cancelAnimationFrame(this.#fitFrame); }
  protected override updated(changed: import('lit').PropertyValues) { super.updated(changed); this.#fitBlock(); }

  static override styles = [UIView.baseStyles, css`
    /* flow-root: the text's negative leading margins (wrappingLineCSS) stay inside the label. */
    :host { display: flow-root; min-width: 0; }
    /* UILabel's default lineBreakStrategy (.standard) avoids orphaned last words ≈ text-wrap: pretty */
    .text { display: block; white-space: pre-wrap; overflow-wrap: break-word; text-wrap: wrap; }
    .single { white-space: pre; overflow: hidden; }
    .multi { display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; }
    .single .p { display: inline; }
    .link { color: var(--ui-tint); }
    .attachment { display: inline-flex; vertical-align: -0.2em; width: 1.15em; height: 1.15em; }
    ${middleTruncationCSS}
  `];

  #renderAttributed(s: NSAttributedString) {
    return s.paragraphs().map((p, n) => {
      const runs = p.runs.map((r) => {
        const a = r.attributes;
        if (a.attachment) {
          return html`<ui-image-view class="attachment" .image=${a.attachment.image} role=${a.attachment.accessibilityLabel ? 'img' : 'presentation'}
            aria-label=${a.attachment.accessibilityLabel ?? nothing} style=${`${attachmentBoundsCSS(a.attachment.bounds)}${a.font ? fontDeclarations(a.font) : ''}` || nothing}></ui-image-view>`;
        }
        return html`<span class=${a.link && !a.foregroundColor ? 'link' : nothing} style=${attributedRunStyle(a)}>${lineSeparated(r.text)}</span>`;
      });
      // Spacing before is padding: UILabel adds it to the spacing after, margins between block siblings would collapse.
      // On one line, paragraphs run on with a space, as UILabel draws a single line.
      return html`<div class="p" style=${paragraphStyleCSS(p.paragraphStyle).replace('margin-top:', 'padding-top:')}>${this.numberOfLines === 1 && n > 0 ? ' ' : nothing}${runs}</div>`;
    });
  }

  protected override render() {
    const color = this.isEnabled ? cssColor(this.textColor, 'var(--ui-color-label)') : 'var(--ui-color-tertiary-label)';
    const truncates = this.lineBreakMode.startsWith('byTruncating');
    const ellipsis = truncates ? 'ellipsis' : 'clip';
    const lines = this.numberOfLines;
    const cls = lines === 1 ? 'text single' : lines > 1 ? 'text multi' : 'text';
    const font = this.font;
    // Wrapping text: UILabel's line pitch (lineHeight + leading) for text-style fonts.
    const pitch = lines === 1 ? '' : wrappingLineCSS(font, this.traitCollection);
    const style = `${fontDeclarations(font)} ${pitch} color:${color}; text-align:${textAlignCSS(this.textAlignment)};`
      + `text-overflow:${ellipsis};` + (lines > 1 ? `-webkit-line-clamp:${lines};` : '')
      + (this.lineBreakMode === 'byCharWrapping' ? 'word-break: break-all;' : '')
      + (this.lineBreakMode === 'byTruncatingHead' ? 'direction: rtl; text-align: end;' : '');
    const own = this.#attributedText;
    // U+2028 LINE SEPARATOR breaks the line inside a paragraph, as in UIKit (CSS doesn't honour it).
    const middle = lines === 1 && this.lineBreakMode === 'byTruncatingMiddle' && this.text !== null && !(own && own.string === this.text);
    const content = own && own.string === (this.text ?? '') ? this.#renderAttributed(own) : middle ? middleTruncated(this.text!) : this.text !== null ? lineSeparated(this.text) : nothing;
    return html`<span class=${cls} part="text" style=${style}>${content}<slot></slot></span>`;
  }
}
define('ui-label', UILabel);
declare global { interface HTMLElementTagNameMap { 'ui-label': UILabel } }
