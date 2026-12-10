/**
 * UIColor system + semantic colors (UIInterface.h, iOS 18.6 SDK).
 *
 * Every name below is exactly the Swift spelling of a UIColor class property
 * declared in UIInterface.h. Values are *provisional* until a UIKit probe run
 * overwrites them through `generated/colors.json` (see harness/generate-tokens.ts).
 *
 * Variant keys mirror the UITraitCollection axes the kit resolves dynamic colors on:
 *   userInterfaceStyle (light/dark) × userInterfaceLevel (base/elevated)
 * The kit has no Increase Contrast: colors resolve at normal contrast only.
 *
 * Provenance codes:
 *   HIG17  – Apple Human Interface Guidelines color tables as published for iOS 17/18
 *   SDK    – fixed value documented in the SDK header comments
 */
import generated from './generated/colors.js';
import { fleetColors } from './fleet.js';

export type ColorVariant = 'light' | 'dark' | 'lightElevated' | 'darkElevated';

export interface DynamicColorSpec {
  light: string;
  dark: string;
  lightElevated?: string;
  darkElevated?: string;
  /** provenance of the values */
  source: string;
}

const c = (light: string, dark: string, source = 'HIG17'): DynamicColorSpec => ({ light, dark, source });

export const provisionalColors = {
  // ── System colors (UIInterface.h "System colors") ───────────────────────────
  systemRed: c('#FF3B30', '#FF453A'),
  systemGreen: c('#34C759', '#30D158'),
  systemBlue: c('#007AFF', '#0A84FF'),
  systemOrange: c('#FF9500', '#FF9F0A'),
  systemYellow: c('#FFCC00', '#FFD60A'),
  systemPink: c('#FF2D55', '#FF375F'),
  systemPurple: c('#AF52DE', '#BF5AF2'),
  systemTeal: c('#30B0C7', '#40C8E0'),
  systemIndigo: c('#5856D6', '#5E5CE6'),
  systemBrown: c('#A2845E', '#AC8E68'),
  systemMint: c('#00C7BE', '#63E6E2'),
  systemCyan: c('#32ADE6', '#64D2FF'),
  systemGray: c('#8E8E93', '#8E8E93'),
  systemGray2: c('#AEAEB2', '#636366'),
  systemGray3: c('#C7C7CC', '#48484A'),
  systemGray4: c('#D1D1D6', '#3A3A3C'),
  systemGray5: c('#E5E5EA', '#2C2C2E'),
  systemGray6: c('#F2F2F7', '#1C1C1E'),

  /** UIColor.tintColor — resolves to the tintColor of the view it is set on; default systemBlue. */
  tintColor: c('#007AFF', '#0A84FF'),

  // ── Foreground colors ───────────────────────────────────────────────────────
  label: c('#000000', '#FFFFFF'),
  secondaryLabel: c('rgba(60,60,67,0.6)', 'rgba(235,235,245,0.6)'),
  tertiaryLabel: c('rgba(60,60,67,0.3)', 'rgba(235,235,245,0.3)'),
  quaternaryLabel: c('rgba(60,60,67,0.18)', 'rgba(235,235,245,0.16)'),
  link: c('#007AFF', '#0984FF', 'HIG17'),
  placeholderText: c('rgba(60,60,67,0.3)', 'rgba(235,235,245,0.3)', 'HIG17'),
  separator: c('rgba(60,60,67,0.29)', 'rgba(84,84,88,0.65)', 'HIG17'),
  opaqueSeparator: c('#C6C6C8', '#38383A', 'HIG17'),

  // ── Background colors (dynamic on userInterfaceLevel) ───────────────────────
  systemBackground: {
    light: '#FFFFFF', dark: '#000000', darkElevated: '#1C1C1E',
    source: 'HIG17',
  },
  secondarySystemBackground: {
    light: '#F2F2F7', dark: '#1C1C1E', darkElevated: '#2C2C2E',
    source: 'HIG17',
  },
  tertiarySystemBackground: {
    light: '#FFFFFF', dark: '#2C2C2E', darkElevated: '#3A3A3C',
    source: 'HIG17',
  },
  systemGroupedBackground: {
    light: '#F2F2F7', dark: '#000000', darkElevated: '#1C1C1E',
    source: 'HIG17',
  },
  secondarySystemGroupedBackground: {
    light: '#FFFFFF', dark: '#1C1C1E', darkElevated: '#2C2C2E',
    source: 'HIG17',
  },
  tertiarySystemGroupedBackground: {
    light: '#F2F2F7', dark: '#2C2C2E', darkElevated: '#3A3A3C',
    source: 'HIG17',
  },

  // ── Fill colors ─────────────────────────────────────────────────────────────
  systemFill: c('rgba(120,120,128,0.2)', 'rgba(120,120,128,0.36)', 'HIG17'),
  secondarySystemFill: c('rgba(120,120,128,0.16)', 'rgba(120,120,128,0.32)', 'HIG17'),
  tertiarySystemFill: c('rgba(118,118,128,0.12)', 'rgba(118,118,128,0.24)', 'HIG17'),
  quaternarySystemFill: c('rgba(116,116,128,0.08)', 'rgba(118,118,128,0.18)', 'HIG17'),

  // ── Nonadaptable colors ─────────────────────────────────────────────────────
  lightText: c('rgba(255,255,255,0.6)', 'rgba(255,255,255,0.6)', 'SDK'),
  darkText: c('#000000', '#000000', 'SDK'),

  // ── Fixed UIColor constants (UIColor.h) ─────────────────────────────────────
  black: c('#000000', '#000000', 'SDK'),
  darkGray: c('#555555', '#555555', 'SDK (0.333 white)'),
  lightGray: c('#AAAAAA', '#AAAAAA', 'SDK (0.667 white)'),
  white: c('#FFFFFF', '#FFFFFF', 'SDK'),
  gray: c('#808080', '#808080', 'SDK (0.5 white)'),
  red: c('#FF0000', '#FF0000', 'SDK'),
  green: c('#00FF00', '#00FF00', 'SDK'),
  blue: c('#0000FF', '#0000FF', 'SDK'),
  cyan: c('#00FFFF', '#00FFFF', 'SDK'),
  yellow: c('#FFFF00', '#FFFF00', 'SDK'),
  magenta: c('#FF00FF', '#FF00FF', 'SDK'),
  orange: c('#FF8000', '#FF8000', 'SDK (1.0, 0.5, 0.0)'),
  purple: c('#800080', '#800080', 'SDK (0.5, 0.0, 0.5)'),
  brown: c('#996633', '#996633', 'SDK (0.6, 0.4, 0.2)'),
  clear: c('rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'SDK'),
} satisfies Record<string, DynamicColorSpec>;

export type UIColorName = keyof typeof provisionalColors;

/** Probe output wins over provisional values, variant by variant. */
export const colors: Record<UIColorName, DynamicColorSpec> = (() => {
  const out = { ...provisionalColors } as Record<UIColorName, DynamicColorSpec>;
  const gen = generated as Record<string, Partial<DynamicColorSpec>>;
  for (const [name, spec] of Object.entries(gen)) {
    if (name in out) out[name as UIColorName] = { ...out[name as UIColorName], ...spec } as DynamicColorSpec;
  }
  // Fleet last: the measured UIKit values above are the reference, these are the look.
  for (const [name, spec] of Object.entries(fleetColors)) {
    // Replace, not merge: UIKit's elevated and accessible variants would otherwise survive and win in elevated contexts.
    if (name in out) out[name as UIColorName] = { ...spec } as DynamicColorSpec;
  }
  return out;
})();

export const colorNames = Object.keys(provisionalColors) as UIColorName[];

/** Resolve one variant the way UIKit falls back: elevated → base. */
export function resolveColorSpec(spec: DynamicColorSpec, dark: boolean, elevated: boolean): string {
  const base = dark ? 'dark' : 'light';
  const order: (keyof DynamicColorSpec)[] = [];
  if (elevated) order.push(`${base}Elevated` as keyof DynamicColorSpec);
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
