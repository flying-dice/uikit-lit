/** Helpers shared by component implementations. */
import { unsafeCSS } from 'lit';
import { cssColor } from '../foundation/color.js';
import type { NSAttributes } from '../foundation/attributed-string.js';
import { UIFont, textStyleCSS, systemFontCSS } from '../foundation/font.js';
import { textStyles, type UIFontTextStyle, type UIFontWeightName } from '../tokens/typography.js';

/**
 * Parse a font attribute into CSS declarations:
 *   "body" | "headline" | "largeTitle" …   → Dynamic Type text style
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

/** Inline CSS for an attributed run: font, colours, underline / strikethrough. */
export function attributedRunStyle(a: NSAttributes): string {
  return [
    a.font ? fontDeclarations(a.font) : '',
    a.foregroundColor ? `color:${cssColor(a.foregroundColor)}` : '',
    a.backgroundColor ? `background:${cssColor(a.backgroundColor)};border-radius:3px` : '',
    a.underlineStyle || a.strikethroughStyle ? `text-decoration:${[a.underlineStyle ? 'underline' : '', a.strikethroughStyle ? 'line-through' : ''].join(' ')}` : '',
  ].filter(Boolean).join(';');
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
