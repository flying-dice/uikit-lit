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
import bundledFonts from './generated/fonts.js';
import fallbackFonts from './generated/fallback-fonts.js';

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
/** The system font designs (UIFontDescriptor.SystemDesign). */
export type UIFontDesign = 'default' | 'rounded' | 'serif' | 'monospaced';

type Instance = { wght: number; YAXS?: number };
type BundledFace = { axes: Record<string, readonly number[]>; instances: Record<string, Instance>; unitsPerEm: number; tracking: Record<string, number> | null };
const faces = bundledFonts.families as unknown as Record<string, Record<'normal' | 'italic', BundledFace | undefined>>;

/** The real iOS font family behind each design (registered locally, foundation/system-fonts.ts). */
export const systemFontFamily: Record<UIFontDesign, string> = {
  default: 'SF UI', rounded: 'SF UI Rounded', serif: 'SF UI Serif', monospaced: 'SF UI Mono',
};
/** The kit's open fallback family for each design (scripts/fonts/fallback.py). */
export const fallbackFontFamily: Record<UIFontDesign, string> = {
  default: 'UIKit Text', rounded: 'UIKit Rounded', serif: 'UIKit Serif', monospaced: 'UIKit Mono',
};

const W = ['ultraLight', 'thin', 'light', 'regular', 'medium', 'semibold', 'bold', 'heavy', 'black'] as const;
const names = (...n: string[]) => Object.fromEntries(W.map((w, i) => [w, n[i]])) as Record<UIFontWeightName, string>;
const sfNames = names('Ultralight', 'Thin', 'Light', 'Regular', 'Medium', 'Semibold', 'Bold', 'Heavy', 'Black');
const italicNames = (n: Record<UIFontWeightName, string>) => Object.fromEntries(W.map((w) => [w, `${n[w]} Italic`])) as Record<UIFontWeightName, string>;
/**
 * The named instance CoreText picks for each UIFont.Weight, per design and style (probe dump `fonts.variations`,
 * iOS 18.2: CTFontCopyVariation of UIFont.systemFont(ofSize:weight:) with the design, and with traitItalic added).
 * Weights a font has no instance for take its nearest one; Mono and New York italics also map medium to Regular.
 * Rounded has no italic: UIKit keeps the upright face.
 */
const instanceNames: Record<UIFontDesign, Record<'normal' | 'italic', Record<UIFontWeightName, string>>> = {
  default: { normal: sfNames, italic: italicNames(sfNames) },
  rounded: { normal: sfNames, italic: sfNames },
  serif: {
    normal: names('Regular', 'Regular', 'Regular', 'Regular', 'Medium', 'Semibold', 'Bold', 'Heavy', 'Black'),
    italic: italicNames(names('Regular', 'Regular', 'Regular', 'Regular', 'Regular', 'Semibold', 'Bold', 'Heavy', 'Black')),
  },
  monospaced: {
    normal: names('Light', 'Light', 'Light', 'Regular', 'Medium', 'Semibold', 'Bold', 'Heavy', 'Heavy'),
    italic: italicNames(names('Light', 'Light', 'Light', 'Regular', 'Regular', 'Semibold', 'Bold', 'Heavy', 'Heavy')),
  },
};

export interface SystemFontVariation {
  family: string;
  /** The face's CSS font-style: rounded italic stays upright, as in UIKit. */
  style: 'normal' | 'italic';
  /** The wght CoreText uses: the CSS font-weight. */
  weight: number;
  /** Other axes CoreText sets with the weight (SF italic and SF Mono's YAXS), for font-variation-settings. */
  axes: Record<string, number>;
}

/** The face, weight and axis values CoreText uses for a system font of `design`, `weight` and style. */
export function systemFontVariation(design: UIFontDesign, weight: UIFontWeightName, italic = false): SystemFontVariation {
  const family = systemFontFamily[design];
  const style = italic && faces[family].italic ? 'italic' : 'normal';
  const face = faces[family][style]!;
  const name = instanceNames[design][italic ? 'italic' : 'normal'][weight];
  const { wght, ...rest } = face.instances[name] ?? face.instances[style === 'italic' ? 'Regular Italic' : 'Regular'];
  const axes: Record<string, number> = {};
  // Every variable axis besides wght / opsz is set explicitly, so a value can't inherit from an ancestor's font.
  for (const tag of Object.keys(face.axes)) if (tag !== 'wght' && tag !== 'opsz') axes[tag] = (rest as Record<string, number>)[tag] ?? face.axes[tag][1];
  return { family, style, weight: wght, axes };
}

/** CSS `font-variation-settings` for a variation ('normal' when it sets no extra axes). */
export const fontVariationSettings = (v: SystemFontVariation) =>
  Object.keys(v.axes).length ? Object.entries(v.axes).map(([t, n]) => `"${t}" ${n}`).join(', ') : 'normal';

/**
 * CSS font-weight of each UIFont.Weight for the default design (SF): the wght CoreText uses, which the browser applies
 * to the bundled variable font. Other designs: systemFontVariation.
 */
export const cssWeight = Object.fromEntries(W.map((w) => [w, systemFontVariation('default', w).weight])) as Record<UIFontWeightName, number>;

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
 * CoreText applies this automatically from the font's 'trak' table; on the web it is
 * applied as letter-spacing (the bundled web fonts have no 'trak'), scaled by
 * `--ui-tracking-scale` (1).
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
  /**
   * UIFont.leading: extra space between the lines of wrapping text. Text styles have it (lineHeight + leading is the
   * HIG's line spacing: 22 pt for body); system fonts don't.
   */
  leading: number;
  tracking: number;
  source: string;
}

type GeneratedTypography = {
  styles?: Partial<Record<UIContentSizeCategory, Partial<Record<UIFontTextStyle, Partial<FontMetrics>>>>>;
  tracking?: Record<string, number>;
};
const gen = generated as GeneratedTypography;

/**
 * Tracking (points) CoreText applies to a system font from its font's 'trak' table (track 0): the table's font units
 * interpolated linearly between its sizes, truncated toward zero, scaled by size / unitsPerEm. The rule reproduces
 * UIKit's measured string widths at every point size from 6 to 96 (probe `typography.sampleWidths`, `fonts.sampleWidths`).
 * SF Mono has no table. The bundled web fonts leave 'trak' out, so the kit applies this as letter-spacing everywhere.
 */
export function trackingFor(size: number, design: UIFontDesign = 'default'): number {
  const face = faces[systemFontFamily[design]].normal;
  if (!face) return interpolate({ ...provisionalTracking, ...(gen.tracking ?? {}) } as Record<number, number>, size);
  if (!face.tracking) return 0;
  const units = Object.entries(face.tracking).map(([k, v]) => [Number(k), v] as const).sort((a, b) => a[0] - b[0]);
  let u = units[0][1];
  if (size >= units[units.length - 1][0]) u = units[units.length - 1][1];
  else if (size > units[0][0]) {
    const i = units.findIndex(([s]) => s >= size);
    const [s0, v0] = units[i - 1], [s1, v1] = units[i];
    u = v0 + (v1 - v0) * (size - s0) / (s1 - s0);
  }
  return Math.round((Math.trunc(u + (u < 0 ? -1e-9 : 1e-9)) * size / face.unitsPerEm) * 10000) / 10000;
}

type FallbackFamily = { trackingDelta: Record<string, number> | null };
/**
 * Extra letter-spacing (points) the open fallback needs at `size` to land on SF's widths (scripts/fonts/fit-fallback.ts).
 * CSS multiplies it by --ui-font-fallback, which registering the real fonts sets to 0.
 */
export function fallbackTrackingDelta(size: number, design: UIFontDesign = 'default'): number {
  const t = (fallbackFonts.families as unknown as Record<string, FallbackFamily>)[fallbackFontFamily[design]]?.trackingDelta;
  return t ? Math.round(interpolate(Object.fromEntries(Object.entries(t).map(([k, v]) => [Number(k), v])), size) * 10000) / 10000 : 0;
}

/** CSS letter-spacing for a system font at `size`: SF's tracking, plus the fallback's correction while it is in use. */
export function cssTracking(size: number, design: UIFontDesign = 'default'): string {
  const t = trackingFor(size, design), d = fallbackTrackingDelta(size, design);
  return d ? `calc(${t}px * var(--ui-tracking-scale, 1) + ${d}px * var(--ui-font-fallback, 1))` : `calc(${t}px * var(--ui-tracking-scale, 1))`;
}

function interpolate(table: Record<number, number>, size: number): number {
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
    leading: provisionalDynamicType[category][style][1] - size * (SF_ASCENDER + SF_DESCENDER),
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
    leading: 0,
    tracking: trackingFor(size),
    source: 'SF hhea (provisional)',
  };
}

/**
 * Font stacks: the real iOS fonts when registered locally, else the kit's open fallback (foundation/system-fonts.ts),
 * then the platform's own.
 */
export const SYSTEM_FONT_STACK =
  '"SF UI", "UIKit Text", system-ui, -apple-system, BlinkMacSystemFont, "Helvetica Neue", Helvetica, Arial, sans-serif';
export const SYSTEM_FONT_STACK_ROUNDED =
  '"SF UI Rounded", "UIKit Rounded", ui-rounded, system-ui, -apple-system, sans-serif';
export const SYSTEM_FONT_STACK_MONO =
  '"SF UI Mono", "UIKit Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
export const SYSTEM_FONT_STACK_SERIF =
  '"SF UI Serif", "UIKit Serif", ui-serif, Georgia, serif';

/** Kebab-case CSS variable stem for a text style, e.g. caption1 → caption1, largeTitle → large-title */
export const textStyleVar = (s: UIFontTextStyle) => s.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
