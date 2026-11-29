/**
 * UIColor system + semantic colors (UIInterface.h, iOS 18.6 SDK).
 *
 * Every name below is exactly the Swift spelling of a UIColor class property
 * declared in UIInterface.h. Values are *provisional* until a UIKit probe run
 * overwrites them through `generated/colors.json` (see harness/generate-tokens.ts).
 *
 * Variant keys mirror the UITraitCollection axes UIKit resolves dynamic colors on:
 *   userInterfaceStyle (light/dark) × accessibilityContrast (normal/high) × userInterfaceLevel (base/elevated)
 *
 * Provenance codes:
 *   HIG17  – Apple Human Interface Guidelines color tables as published for iOS 17/18
 *   SDK    – fixed value documented in the SDK header comments
 *   PENDING – value not published by Apple; copied from the normal-contrast variant until the probe resolves it
 */
import generated from './generated/colors.js';

export type ColorVariant =
  | 'light' | 'dark'
  | 'lightHighContrast' | 'darkHighContrast'
  | 'lightElevated' | 'darkElevated'
  | 'lightElevatedHighContrast' | 'darkElevatedHighContrast';

export interface DynamicColorSpec {
  light: string;
  dark: string;
  lightHighContrast?: string;
  darkHighContrast?: string;
  lightElevated?: string;
  darkElevated?: string;
  lightElevatedHighContrast?: string;
  darkElevatedHighContrast?: string;
  /** provenance of the values */
  source: string;
}

const c = (
  light: string, dark: string, lightHighContrast?: string, darkHighContrast?: string, source = 'HIG17',
): DynamicColorSpec => ({ light, dark, lightHighContrast, darkHighContrast, source });

export const provisionalColors = {
  // ── System colors (UIInterface.h "System colors") ───────────────────────────
  systemRed: c('#FF3B30', '#FF453A', '#D70015', '#FF6961'),
  systemGreen: c('#34C759', '#30D158', '#248A3D', '#30DB5B'),
  systemBlue: c('#007AFF', '#0A84FF', '#0040DD', '#409CFF'),
  systemOrange: c('#FF9500', '#FF9F0A', '#C93400', '#FFB340'),
  systemYellow: c('#FFCC00', '#FFD60A', '#B25000', '#FFD426'),
  systemPink: c('#FF2D55', '#FF375F', '#D30F45', '#FF6482'),
  systemPurple: c('#AF52DE', '#BF5AF2', '#8944AB', '#DA8FFF'),
  systemTeal: c('#30B0C7', '#40C8E0', '#008299', '#5DE6FF'),
  systemIndigo: c('#5856D6', '#5E5CE6', '#3634A3', '#7D7AFF'),
  systemBrown: c('#A2845E', '#AC8E68', '#7F6545', '#B59469'),
  systemMint: c('#00C7BE', '#63E6E2', '#0C817B', '#66D4CF'),
  systemCyan: c('#32ADE6', '#64D2FF', '#0071A4', '#70D7FF'),
  systemGray: c('#8E8E93', '#8E8E93', '#6C6C70', '#AEAEB2'),
  systemGray2: c('#AEAEB2', '#636366', '#8E8E93', '#7C7C80'),
  systemGray3: c('#C7C7CC', '#48484A', '#AEAEB2', '#545456'),
  systemGray4: c('#D1D1D6', '#3A3A3C', '#BCBCC0', '#444446'),
  systemGray5: c('#E5E5EA', '#2C2C2E', '#D8D8DC', '#363638'),
  systemGray6: c('#F2F2F7', '#1C1C1E', '#EBEBF0', '#242426'),

  /** UIColor.tintColor — resolves to the tintColor of the view it is set on; default systemBlue. */
  tintColor: c('#007AFF', '#0A84FF', '#0040DD', '#409CFF'),

  // ── Foreground colors ───────────────────────────────────────────────────────
  label: c('#000000', '#FFFFFF', '#000000', '#FFFFFF'),
  secondaryLabel: c('rgba(60,60,67,0.6)', 'rgba(235,235,245,0.6)', 'rgba(60,60,67,0.8)', 'rgba(235,235,245,0.8)'),
  tertiaryLabel: c('rgba(60,60,67,0.3)', 'rgba(235,235,245,0.3)', 'rgba(60,60,67,0.7)', 'rgba(235,235,245,0.55)'),
  quaternaryLabel: c('rgba(60,60,67,0.18)', 'rgba(235,235,245,0.16)', 'rgba(60,60,67,0.55)', 'rgba(235,235,245,0.4)'),
  link: c('#007AFF', '#0984FF', undefined, undefined, 'HIG17; HC PENDING'),
  placeholderText: c('rgba(60,60,67,0.3)', 'rgba(235,235,245,0.3)', undefined, undefined, 'HIG17; HC PENDING'),
  separator: c('rgba(60,60,67,0.29)', 'rgba(84,84,88,0.65)', 'rgba(60,60,67,0.37)', 'rgba(84,84,88,0.7)', 'HIG17; HC PENDING'),
  opaqueSeparator: c('#C6C6C8', '#38383A', undefined, undefined, 'HIG17; HC PENDING'),

  // ── Background colors (dynamic on userInterfaceLevel) ───────────────────────
  systemBackground: {
    light: '#FFFFFF', dark: '#000000', darkElevated: '#1C1C1E',
    lightHighContrast: '#FFFFFF', darkHighContrast: '#000000', darkElevatedHighContrast: '#242426',
    source: 'HIG17',
  },
  secondarySystemBackground: {
    light: '#F2F2F7', dark: '#1C1C1E', darkElevated: '#2C2C2E',
    lightHighContrast: '#EBEBF0', darkHighContrast: '#242426', darkElevatedHighContrast: '#363638',
    source: 'HIG17',
  },
  tertiarySystemBackground: {
    light: '#FFFFFF', dark: '#2C2C2E', darkElevated: '#3A3A3C',
    lightHighContrast: '#FFFFFF', darkHighContrast: '#363638', darkElevatedHighContrast: '#444446',
    source: 'HIG17',
  },
  systemGroupedBackground: {
    light: '#F2F2F7', dark: '#000000', darkElevated: '#1C1C1E',
    lightHighContrast: '#EBEBF0', darkHighContrast: '#000000', darkElevatedHighContrast: '#242426',
    source: 'HIG17',
  },
  secondarySystemGroupedBackground: {
    light: '#FFFFFF', dark: '#1C1C1E', darkElevated: '#2C2C2E',
    lightHighContrast: '#FFFFFF', darkHighContrast: '#242426', darkElevatedHighContrast: '#363638',
    source: 'HIG17',
  },
  tertiarySystemGroupedBackground: {
    light: '#F2F2F7', dark: '#2C2C2E', darkElevated: '#3A3A3C',
    lightHighContrast: '#EBEBF0', darkHighContrast: '#363638', darkElevatedHighContrast: '#444446',
    source: 'HIG17',
  },

  // ── Fill colors ─────────────────────────────────────────────────────────────
  systemFill: c('rgba(120,120,128,0.2)', 'rgba(120,120,128,0.36)', undefined, undefined, 'HIG17; HC PENDING'),
  secondarySystemFill: c('rgba(120,120,128,0.16)', 'rgba(120,120,128,0.32)', undefined, undefined, 'HIG17; HC PENDING'),
  tertiarySystemFill: c('rgba(118,118,128,0.12)', 'rgba(118,118,128,0.24)', undefined, undefined, 'HIG17; HC PENDING'),
  quaternarySystemFill: c('rgba(116,116,128,0.08)', 'rgba(118,118,128,0.18)', undefined, undefined, 'HIG17; HC PENDING'),

  // ── Nonadaptable colors ─────────────────────────────────────────────────────
  lightText: c('rgba(255,255,255,0.6)', 'rgba(255,255,255,0.6)', undefined, undefined, 'SDK'),
  darkText: c('#000000', '#000000', undefined, undefined, 'SDK'),

  // ── Fixed UIColor constants (UIColor.h) ─────────────────────────────────────
  black: c('#000000', '#000000', undefined, undefined, 'SDK'),
  darkGray: c('#555555', '#555555', undefined, undefined, 'SDK (0.333 white)'),
  lightGray: c('#AAAAAA', '#AAAAAA', undefined, undefined, 'SDK (0.667 white)'),
  white: c('#FFFFFF', '#FFFFFF', undefined, undefined, 'SDK'),
  gray: c('#808080', '#808080', undefined, undefined, 'SDK (0.5 white)'),
  red: c('#FF0000', '#FF0000', undefined, undefined, 'SDK'),
  green: c('#00FF00', '#00FF00', undefined, undefined, 'SDK'),
  blue: c('#0000FF', '#0000FF', undefined, undefined, 'SDK'),
  cyan: c('#00FFFF', '#00FFFF', undefined, undefined, 'SDK'),
  yellow: c('#FFFF00', '#FFFF00', undefined, undefined, 'SDK'),
  magenta: c('#FF00FF', '#FF00FF', undefined, undefined, 'SDK'),
  orange: c('#FF8000', '#FF8000', undefined, undefined, 'SDK (1.0, 0.5, 0.0)'),
  purple: c('#800080', '#800080', undefined, undefined, 'SDK (0.5, 0.0, 0.5)'),
  brown: c('#996633', '#996633', undefined, undefined, 'SDK (0.6, 0.4, 0.2)'),
  clear: c('rgba(0,0,0,0)', 'rgba(0,0,0,0)', undefined, undefined, 'SDK'),
} satisfies Record<string, DynamicColorSpec>;

export type UIColorName = keyof typeof provisionalColors;

/** Probe output wins over provisional values, variant by variant. */
export const colors: Record<UIColorName, DynamicColorSpec> = (() => {
  const out = { ...provisionalColors } as Record<UIColorName, DynamicColorSpec>;
  const gen = generated as Record<string, Partial<DynamicColorSpec>>;
  for (const [name, spec] of Object.entries(gen)) {
    if (name in out) out[name as UIColorName] = { ...out[name as UIColorName], ...spec } as DynamicColorSpec;
  }
  return out;
})();

export const colorNames = Object.keys(provisionalColors) as UIColorName[];

/** Resolve one variant the way UIKit falls back: elevated → base, high contrast → normal. */
export function resolveColorSpec(spec: DynamicColorSpec, dark: boolean, highContrast: boolean, elevated: boolean): string {
  const base = dark ? 'dark' : 'light';
  const order: (keyof DynamicColorSpec)[] = [];
  if (elevated && highContrast) order.push(`${base}ElevatedHighContrast` as keyof DynamicColorSpec);
  if (elevated) order.push(`${base}Elevated` as keyof DynamicColorSpec);
  if (highContrast) order.push(`${base}HighContrast` as keyof DynamicColorSpec);
  order.push(base);
  for (const k of order) {
    const v = spec[k];
    if (v) return v;
  }
  return spec.light;
}

/** CSS custom property name for a UIColor, e.g. systemBlue → --ui-color-system-blue */
export function colorVar(name: UIColorName | string): string {
  return `--ui-color-${name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').toLowerCase()}`;
}
