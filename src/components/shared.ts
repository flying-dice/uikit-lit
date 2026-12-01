/** Helpers shared by component implementations. */
import { html, unsafeCSS, type TemplateResult } from 'lit';
import { cssColor } from '../foundation/color.js';
import type { CGRect } from '../foundation/geometry.js';
import type { NSAttributes, NSParagraphStyle } from '../foundation/attributed-string.js';
import { UIFont, textStyleCSS, systemFontCSS } from '../foundation/font.js';
import { pixelCeil, preferredFontMetrics, systemFontMetrics, textStyles, type UIFontTextStyle, type UIFontWeightName } from '../tokens/typography.js';
import type { UITraitCollection } from '../foundation/trait-collection.js';

/**
 * Parse a font attribute into CSS declarations:
 *   "body" | "headline" | "largeTitle" …   → text style
 *   "body.emphasized"                       → text style with traitBold
 *   "system:17:semibold" | "system:17"      → UIFont.systemFont(ofSize:weight:)
 *   "boldSystem:17"                         → UIFont.boldSystemFont(ofSize:)
 *   "monospaced:13:regular"                 → UIFont.monospacedSystemFont(ofSize:weight:)
 */
export function fontDeclarations(value: string | UIFont | null | undefined, fallback: UIFontTextStyle = 'body'): string {
  if (value instanceof UIFont) return value.cssDeclarations;
  if (!value) return textStyleCSS(fallback);
  const [head, a, b] = value.split(/[:.]/);
  if ((textStyles as readonly string[]).includes(head)) return textStyleCSS(head as UIFontTextStyle, a === 'emphasized');
  if (head === 'system') return systemFontCSS(Number(a) || 17, (b as UIFontWeightName) || 'regular');
  if (head === 'boldSystem') return systemFontCSS(Number(a) || 17, 'bold');
  if (head === 'monospaced') return UIFont.monospacedSystemFont(Number(a) || 17, (b as UIFontWeightName) || 'regular').cssDeclarations;
  return textStyleCSS(fallback);
}

/**
 * The paragraph's font for its line boxes: the largest run font. UIKit's line height is the tallest run's, but a CSS
 * line box also counts the block's own font (the text view's), which made a footnote paragraph as tall as body text.
 */
export function paragraphStrutCSS(runs: readonly { attributes: NSAttributes }[]): string {
  let largest: UIFont | null = null;
  for (const r of runs) {
    const f = r.attributes.font;
    if (f instanceof UIFont && (!largest || f.pointSize > largest.pointSize)) largest = f;
  }
  if (!largest) return '';
  // TextKit's line fragment is lineHeight + font.leading tall, last line included (a footnote line is 18, body 22, title2 28):
  // the HIG leading. UILabel drops the leading above the first and below the last line; a text view doesn't.
  const pitch = `;line-height:${Math.round((largest.lineHeight + largest.leading) * 1000) / 1000}px`;
  // TextKit puts that leading below the glyphs; CSS splits it half above, so the paragraph rides leading / 2 low: lift it, per font.
  // The CSS half-leading puts the baseline leading / 2 + ascender below the line's top. TextKit's sits on a device pixel: where
  // rounding the ascender up would add half a pixel or more (heading 20 pt, footnote), it moves down by the whole pixel.
  const asc = Math.round(largest.ascender * 1000) / 1000, half = Math.round(largest.leading / 2 * 1000) / 1000;
  const lift = `;position:relative;top:calc(round(round(up, ${asc}px, 1px / var(--ui-display-scale, 2)) - ${asc}px, 1px / var(--ui-display-scale, 2)) - ${half}px)`;
  return fontDeclarations(largest) + pitch + lift;
}

/** A run's text with U+2028 LINE SEPARATOR as a line break (a break inside a paragraph, which CSS doesn't honour). */
export function lineSeparated(text: string): string | (string | TemplateResult)[] {
  if (!text.includes('\u2028')) return text;
  return text.split('\u2028').flatMap((part, n) => (n === 0 ? [part] : [html`<br>`, part]));
}

/**
 * One line cut in the middle (NSLineBreakMode.byTruncatingMiddle, as UIKit draws a long file name): the text's first
 * and second halves side by side, each shrinking with the line; the first ends in an ellipsis, the second is clipped
 * at its start so the end of the text (an extension) stays. Text that fits shows whole. The host's CSS needs
 * `middleTruncationCSS`.
 */
export function middleTruncated(text: string): TemplateResult {
  const cut = Math.ceil(text.length / 2);
  // Assistive technology reads the whole text once (a visually hidden copy); the two drawn halves are hidden from it.
  return html`<span class="mid"><span class="mid-text">${text}</span><span class="mid-head" aria-hidden="true">${text.slice(0, cut)}</span><span class="mid-tail" aria-hidden="true"><span>${text.slice(cut)}</span></span></span>`;
}
/** The CSS `middleTruncated` needs, for a component's styles. */
export const middleTruncationCSS = unsafeCSS(`
  .mid { display: flex; min-width: 0; max-width: 100%; white-space: pre; position: relative; }
  .mid-text { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .mid-head { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .mid-tail { flex: 0 1 auto; min-width: 0; overflow: hidden; direction: rtl; }
  .mid-tail > span { direction: ltr; unicode-bidi: isolate; }
`);

/** Inline CSS for an attachment's box from NSTextAttachment.bounds: its size, and its bottom raised by bounds.origin.y. */
export function attachmentBoundsCSS(bounds: CGRect): string {
  const { width, height } = bounds.size;
  return width && height ? `width:${width}px;height:${height}px;vertical-align:${bounds.origin.y}px;` : '';
}

/** Inline CSS for a paragraph of an attributed string: indents, spacing, alignment, line breaking. */
export function paragraphStyleCSS(ps: NSParagraphStyle | null): string {
  if (!ps) return '';
  // A tab stop at the head indent: tab-size wider than any marker sends the tab to the next stop at the content
  // edge (the head indent), giving the hanging indent of a list item.
  const hanging = ps.tabStops.some((t) => Math.abs(t.location - ps.headIndent) < 0.5) ? 'tab-size:100000px' : '';
  return [
    hanging,
    `text-indent:${ps.firstLineHeadIndent - ps.headIndent}px`, `padding-inline-start:${ps.headIndent}px`,
    `margin-top:${ps.paragraphSpacingBefore}px`, `margin-bottom:${ps.paragraphSpacing}px`,
    ps.lineSpacing ? `line-height:calc(1lh + ${ps.lineSpacing}px)` : '',
    ps.alignment !== 'natural' ? `text-align:${ps.alignment === 'justified' ? 'justify' : ps.alignment}` : '',
    ps.lineBreakMode === 'byCharWrapping' ? 'word-break:break-all' : '',
    ps.lineBreakMode === 'byClipping' || ps.lineBreakMode.startsWith('byTruncating') ? 'white-space:nowrap;overflow:hidden' : '',
    ps.lineBreakMode.startsWith('byTruncating') ? 'text-overflow:ellipsis' : '',
  ].filter(Boolean).join(';');
}

/** Inline CSS for an attributed run: font, colours, underline / strikethrough. */
export function attributedRunStyle(a: NSAttributes): string {
  return [
    a.font ? fontDeclarations(a.font) : '',
    a.foregroundColor ? `color:${cssColor(a.foregroundColor)}` : '',
    a.backgroundColor ? `background:${cssColor(a.backgroundColor)};border-radius:3px` : '',
    a.underlineStyle || a.strikethroughStyle ? `text-decoration:${[a.underlineStyle ? 'underline' : '', a.strikethroughStyle ? 'line-through' : ''].join(' ')}` : '',
  ].filter(Boolean).join(';');
}

/** The line height and leading of a font value (a UIFont, a text style name, or 'system:<size>:<weight>'). */
export function lineMetrics(value: string | UIFont | null | undefined, traits: UITraitCollection, fallback: UIFontTextStyle = 'body'): { lineHeight: number; leading: number } {
  if (value instanceof UIFont) return { lineHeight: value.lineHeight, leading: value.leading };
  const [head, a, b] = (value ?? fallback).split(/[:.]/);
  if (head === 'system' || head === 'boldSystem' || head === 'monospaced') {
    return { lineHeight: systemFontMetrics(Number(a) || 17, (b as UIFontWeightName) || 'regular').lineHeight, leading: 0 };
  }
  const style = (textStyles as readonly string[]).includes(head) ? (head as UIFontTextStyle) : fallback;
  const m = preferredFontMetrics(style, a === 'emphasized');
  return { lineHeight: m.lineHeight, leading: m.leading };
}

/**
 * Line pitch for text that may wrap, as UILabel lays it out (probe: label-lines, list-subtitle-lines): lines are
 * lineHeight + font.leading apart, with no leading above the first line or below the last, and the whole rounded up to
 * device pixels. A label of n lines is ⌈n·lineHeight + (n−1)·leading⌉ tall, and a single line keeps ⌈lineHeight⌉. Goes
 * after the font declarations, on a block whose margins don't collapse into its parent.
 */
export function wrappingLineCSS(value: string | UIFont | null | undefined, traits: UITraitCollection, fallback: UIFontTextStyle = 'body'): string {
  const { lineHeight, leading } = lineMetrics(value, traits, fallback);
  const round = (n: number) => Math.round(n * 1000) / 1000;
  const extra = pixelCeil(lineHeight, traits.displayScale) - lineHeight;
  // No leading (a system font that is not a text style): lines are lineHeight apart and only the end of the block
  // rounds up (UILabel does it per whole block: ui-label sizes the margin to the laid-out line count).
  if (!leading) return extra > 0.0005 ? `line-height:${round(lineHeight)}px;` : '';
  return `line-height:${round(lineHeight + leading)}px;margin-block:${round(-leading / 2)}px ${round(-leading / 2 + extra)}px;`;
}

export const fontCSS = (value: string | null | undefined, fallback: UIFontTextStyle = 'body') => unsafeCSS(fontDeclarations(value, fallback));

/** Fixed-size system font (bars, segmented controls) as a CSSResult. */
export const sysFont = (size: number, weight: UIFontWeightName = 'regular') => unsafeCSS(systemFontCSS(size, weight));
export const styleFont = (style: UIFontTextStyle, emphasized = false) => unsafeCSS(textStyleCSS(style, emphasized));

/** Behavioural constants that are not layout metrics. EST until probed. */
export const behaviors = {
  /** UIButton(type: .system) / plain configuration highlighted foreground alpha. */
  systemButtonHighlightAlpha: 0.2,
  /** Filled-style configuration highlight: background mixed toward black/white by this amount. */
  filledHighlightMix: 0.15,
  /** Tinted configuration background alpha of the tint color. */
  tintedBackgroundAlpha: 0.15,
  /** List cell selection highlight color. */
  cellHighlightColor: 'var(--ui-color-system-gray4)',
} as const;

export const m = (name: string) => unsafeCSS(`var(--ui-m-${name})`);
