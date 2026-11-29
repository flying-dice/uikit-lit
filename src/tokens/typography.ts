/**
 * UIFont text styles (UIFontDescriptor.h) × UIContentSizeCategory (UIContentSizeCategory.h).
 *
 * `size` is the point size UIFont.preferredFont(forTextStyle:compatibleWith:) returns.
 * `lineHeight` is UIFont.lineHeight (ascender + |descender| + leading) — the value UILabel
 * actually lays out with. It is NOT the HIG "leading" column used by design tools.
 * Provisional lineHeight = size × SF hhea ratio (1950 + 494) / 2048; the probe replaces it
 * with measured UIFont.lineHeight / ascender / descender per style and category.
 *
 * extraLargeTitle / extraLargeTitle2 are visionOS-only (API_AVAILABLE(xros)) and are omitted.
 */
import generated from './generated/typography.js';

export const textStyles = [
  'largeTitle', 'title1', 'title2', 'title3', 'headline', 'body',
  'callout', 'subheadline', 'footnote', 'caption1', 'caption2',
] as const;
export type UIFontTextStyle = (typeof textStyles)[number];

export const contentSizeCategories = [
  'extraSmall', 'small', 'medium', 'large', 'extraLarge', 'extraExtraLarge', 'extraExtraExtraLarge',
  'accessibilityMedium', 'accessibilityLarge', 'accessibilityExtraLarge',
  'accessibilityExtraExtraLarge', 'accessibilityExtraExtraExtraLarge',
] as const;
export type UIContentSizeCategory = (typeof contentSizeCategories)[number];

/** UIFont.Weight raw values (UIFontDescriptor.h). */
export const UIFontWeight = {
  ultraLight: -0.8, thin: -0.6, light: -0.4, regular: 0, medium: 0.23,
  semibold: 0.3, bold: 0.4, heavy: 0.56, black: 0.62,
} as const;
export type UIFontWeightName = keyof typeof UIFontWeight;
/** CSS font-weight equivalent of each UIFont.Weight. */
export const cssWeight: Record<UIFontWeightName, number> = {
  ultraLight: 100, thin: 200, light: 300, regular: 400, medium: 500,
  semibold: 600, bold: 700, heavy: 800, black: 900,
};

// HIG Dynamic Type sizes for iOS / iPadOS: [pointSize, HIG leading]
type Row = Record<UIFontTextStyle, readonly [number, number]>;
const row = (...v: [number, number][]): Row =>
  Object.fromEntries(textStyles.map((s, i) => [s, v[i]])) as unknown as Row;

export const provisionalDynamicType: Record<UIContentSizeCategory, Row> = {
  extraSmall:            row([31, 38], [25, 31], [19, 24], [17, 22], [14, 19], [14, 19], [13, 18], [12, 16], [12, 16], [11, 13], [11, 13]),
  small:                 row([32, 39], [26, 32], [20, 25], [18, 23], [15, 20], [15, 20], [14, 19], [13, 18], [12, 16], [11, 13], [11, 13]),
  medium:                row([33, 40], [27, 33], [21, 26], [19, 24], [16, 21], [16, 21], [15, 20], [14, 19], [12, 16], [11, 13], [11, 13]),
  large:                 row([34, 41], [28, 34], [22, 28], [20, 25], [17, 22], [17, 22], [16, 21], [15, 20], [13, 18], [12, 16], [11, 13]),
  extraLarge:            row([36, 43], [30, 37], [24, 30], [22, 28], [19, 24], [19, 24], [18, 23], [17, 22], [15, 20], [14, 19], [13, 18]),
  extraExtraLarge:       row([38, 46], [32, 39], [26, 32], [24, 30], [21, 26], [21, 26], [20, 25], [19, 24], [17, 22], [16, 21], [15, 20]),
  extraExtraExtraLarge:  row([40, 48], [34, 41], [28, 34], [26, 32], [23, 29], [23, 29], [22, 28], [21, 28], [19, 24], [18, 23], [17, 22]),
  accessibilityMedium:   row([44, 52], [38, 46], [34, 41], [31, 38], [28, 34], [28, 34], [26, 32], [25, 31], [23, 29], [22, 28], [20, 25]),
  accessibilityLarge:    row([48, 57], [43, 51], [39, 47], [37, 44], [33, 40], [33, 40], [32, 39], [30, 37], [27, 33], [26, 32], [24, 30]),
  accessibilityExtraLarge:          row([52, 61], [48, 57], [44, 52], [43, 51], [40, 48], [40, 48], [38, 46], [36, 43], [33, 40], [32, 39], [29, 35]),
  accessibilityExtraExtraLarge:     row([56, 66], [53, 63], [50, 59], [49, 58], [47, 56], [47, 56], [44, 52], [42, 50], [38, 46], [37, 44], [34, 41]),
  accessibilityExtraExtraExtraLarge: row([60, 70], [58, 69], [56, 66], [55, 65], [53, 62], [53, 62], [51, 60], [49, 58], [44, 52], [43, 51], [40, 48]),
};

/** Default weight of each text style (HIG). */
export const textStyleWeight: Record<UIFontTextStyle, UIFontWeightName> = {
  largeTitle: 'regular', title1: 'regular', title2: 'regular', title3: 'regular',
  headline: 'semibold', body: 'regular', callout: 'regular', subheadline: 'regular',
  footnote: 'regular', caption1: 'regular', caption2: 'regular',
};
/** Weight with UIFontDescriptor.SymbolicTraits.traitBold applied (HIG "Emphasized"). */
export const textStyleEmphasizedWeight: Record<UIFontTextStyle, UIFontWeightName> = {
  largeTitle: 'bold', title1: 'bold', title2: 'bold', title3: 'semibold',
  headline: 'semibold', body: 'semibold', callout: 'semibold', subheadline: 'semibold',
  footnote: 'semibold', caption1: 'medium', caption2: 'semibold',
};

/** SF Pro hhea (ascender 1950, descender -494, lineGap 0, unitsPerEm 2048). */
export const SF_ASCENDER = 1950 / 2048;
export const SF_DESCENDER = 494 / 2048;

/**
 * SF Pro tracking table (HIG, iOS/iPadOS), in points, keyed by point size.
 * CoreText applies this automatically from the font's 'trak' table; on the web it must
 * be applied as letter-spacing. `--ui-tracking-scale` (0|1) lets the harness switch it
 * off for engines that already apply 'trak' to system-ui.
 */
export const provisionalTracking: Record<number, number> = {
  6: 0.24, 7: 0.23, 8: 0.21, 9: 0.17, 10: 0.12, 11: 0.06, 12: 0, 13: -0.08, 14: -0.15,
  15: -0.23, 16: -0.31, 17: -0.43, 18: -0.44, 19: -0.45, 20: -0.45, 21: -0.36, 22: -0.26,
  23: -0.1, 24: 0.07, 25: 0.15, 26: 0.22, 27: 0.29, 28: 0.38, 29: 0.4, 30: 0.4, 31: 0.39,
  32: 0.41, 33: 0.4, 34: 0.4, 35: 0.38, 36: 0.37, 37: 0.36, 38: 0.37, 39: 0.38, 40: 0.37,
  41: 0.36, 42: 0.37, 43: 0.38, 44: 0.37, 45: 0.35, 46: 0.36, 47: 0.37, 48: 0.35, 49: 0.39,
  50: 0.35, 51: 0.36, 52: 0.36, 53: 0.37, 54: 0.32, 55: 0.33, 56: 0.34, 57: 0.32, 58: 0.29,
  59: 0.27, 60: 0.25, 61: 0.25, 62: 0.24, 63: 0.25, 64: 0.25, 65: 0.23, 66: 0.21, 67: 0.2,
  68: 0.2, 69: 0.21, 70: 0.21, 72: 0.2, 76: 0.19, 80: 0.18, 88: 0.16, 96: 0.14,
};

/** UILabel sizes itself to the font's lineHeight rounded up to whole device pixels. */
export const pixelCeil = (v: number, scale: number) => Math.ceil(v * scale - 1e-6) / scale;

export interface FontMetrics {
  pointSize: number;
  weight: UIFontWeightName;
  lineHeight: number;
  ascender: number;
  descender: number;
  tracking: number;
  source: string;
}

type GeneratedTypography = {
  styles?: Partial<Record<UIContentSizeCategory, Partial<Record<UIFontTextStyle, Partial<FontMetrics>>>>>;
  tracking?: Record<string, number>;
};
const gen = generated as GeneratedTypography;

export function trackingFor(size: number): number {
  const table = { ...provisionalTracking, ...(gen.tracking ?? {}) } as Record<number, number>;
  if (table[size] !== undefined) return table[size];
  const keys = Object.keys(table).map(Number).sort((a, b) => a - b);
  if (size <= keys[0]) return table[keys[0]];
  if (size >= keys[keys.length - 1]) return table[keys[keys.length - 1]];
  let lo = keys[0];
  for (const k of keys) { if (k > size) { const t = (size - lo) / (k - lo); return table[lo] + (table[k] - table[lo]) * t; } lo = k; }
  return 0;
}

/** UIFont.preferredFont(forTextStyle:compatibleWith:) metrics. */
export function preferredFontMetrics(style: UIFontTextStyle, category: UIContentSizeCategory = 'large', emphasized = false): FontMetrics {
  const [size] = provisionalDynamicType[category][style];
  const weight = emphasized ? textStyleEmphasizedWeight[style] : textStyleWeight[style];
  const base: FontMetrics = {
    pointSize: size,
    weight,
    ascender: size * SF_ASCENDER,
    descender: -size * SF_DESCENDER,
    lineHeight: size * (SF_ASCENDER + SF_DESCENDER),
    tracking: trackingFor(size),
    source: 'HIG17 (provisional)',
  };
  const g = gen.styles?.[category]?.[style] as (Partial<FontMetrics> & { emphasizedWeight?: UIFontWeightName }) | undefined;
  if (!g) return base;
  const w = emphasized ? (g.emphasizedWeight ?? weight) : (g.weight ?? weight);
  return { ...base, ...g, weight: w, tracking: trackingFor(g.pointSize ?? size), source: g.source ?? base.source };
}

/** UIFont.systemFont(ofSize:weight:) metrics. */
export function systemFontMetrics(size: number, weight: UIFontWeightName = 'regular'): FontMetrics {
  return {
    pointSize: size, weight,
    ascender: size * SF_ASCENDER, descender: -size * SF_DESCENDER,
    lineHeight: size * (SF_ASCENDER + SF_DESCENDER),
    tracking: trackingFor(size),
    source: 'SF hhea (provisional)',
  };
}

export const SYSTEM_FONT_STACK =
  'system-ui, -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro", "Helvetica Neue", Helvetica, Arial, sans-serif';
export const SYSTEM_FONT_STACK_ROUNDED =
  'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, sans-serif';
export const SYSTEM_FONT_STACK_MONO =
  'ui-monospace, "SF Mono", SFMono-Regular, Menlo, monospace';

/** Kebab-case CSS variable stem for a text style, e.g. caption1 → caption1, largeTitle → large-title */
export const textStyleVar = (s: UIFontTextStyle) => s.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
