/**
 * UIBlurEffect.Style → web material recipe.
 *
 * UIKit composes a material from a CABackdropLayer (gaussianBlur + colorSaturate filters)
 * plus tint/overlay sublayers with compositing filters. The probe reads those filter
 * parameters off `UIVisualEffectView`'s private subviews via KVC and writes
 * `generated/materials.json`, which replaces these EST recipes.
 *
 * CSS mapping:  backdrop-filter: blur(<blurRadius>px) saturate(<saturation>);
 *               then each overlay painted on top with its mix-blend-mode.
 */
import generated from './generated/materials.js';

export const blurEffectStyles = [
  'extraLight', 'light', 'dark', 'extraDark', 'regular', 'prominent',
  'systemUltraThinMaterial', 'systemThinMaterial', 'systemMaterial', 'systemThickMaterial', 'systemChromeMaterial',
  'systemUltraThinMaterialLight', 'systemThinMaterialLight', 'systemMaterialLight', 'systemThickMaterialLight', 'systemChromeMaterialLight',
  'systemUltraThinMaterialDark', 'systemThinMaterialDark', 'systemMaterialDark', 'systemThickMaterialDark', 'systemChromeMaterialDark',
] as const;
export type UIBlurEffectStyle = (typeof blurEffectStyles)[number];

export interface MaterialOverlay { color: string; blendMode: string }
export interface MaterialRecipe { blurRadius: number; saturation: number; overlays: MaterialOverlay[]; source: string }
interface MaterialPair { light: MaterialRecipe; dark: MaterialRecipe }

const r = (blurRadius: number, saturation: number, ...overlays: [string, string?][]): MaterialRecipe => ({
  blurRadius, saturation, overlays: overlays.map(([color, blendMode = 'normal']) => ({ color, blendMode })), source: 'EST',
});

const base: Record<'ultraThin' | 'thin' | 'regular' | 'thick' | 'chrome', MaterialPair> = {
  ultraThin: { light: r(20, 1.8, ['rgba(255,255,255,0.3)']), dark: r(20, 1.8, ['rgba(28,28,30,0.35)']) },
  thin: { light: r(25, 1.8, ['rgba(255,255,255,0.5)']), dark: r(25, 1.8, ['rgba(28,28,30,0.55)']) },
  regular: { light: r(30, 1.8, ['rgba(255,255,255,0.72)']), dark: r(30, 1.8, ['rgba(28,28,30,0.72)']) },
  thick: { light: r(30, 1.8, ['rgba(255,255,255,0.86)']), dark: r(30, 1.8, ['rgba(28,28,30,0.88)']) },
  chrome: { light: r(20, 1.8, ['rgba(249,249,249,0.94)']), dark: r(20, 1.8, ['rgba(29,29,29,0.94)']) },
};

const pairFor = (s: UIBlurEffectStyle): MaterialPair => {
  if (s.includes('UltraThin')) return base.ultraThin;
  if (s.includes('Thin')) return base.thin;
  if (s.includes('Thick')) return base.thick;
  if (s.includes('Chrome')) return base.chrome;
  if (s.startsWith('systemMaterial') || s === 'regular') return base.regular;
  if (s === 'prominent' || s === 'extraLight') return base.thick;
  return base.regular;
};

type Gen = Partial<Record<UIBlurEffectStyle, Partial<MaterialPair>>>;
const gen = generated as Gen;

/** Resolve a blur style for a userInterfaceStyle, honoring the fixed Light/Dark variants. */
export function materialRecipe(style: UIBlurEffectStyle, dark: boolean): MaterialRecipe {
  const g = gen[style];
  const forced: 'light' | 'dark' | null =
    style.endsWith('Light') || style === 'light' || style === 'extraLight' ? 'light'
      : style.endsWith('Dark') || style === 'dark' || style === 'extraDark' ? 'dark' : null;
  const variant = forced ?? (dark ? 'dark' : 'light');
  return (g?.[variant] as MaterialRecipe | undefined) ?? pairFor(style)[variant];
}

export function materialCSS(style: UIBlurEffectStyle, dark: boolean): { backdrop: string; background: string } {
  const m = materialRecipe(style, dark);
  const normal = m.overlays.filter((o) => o.blendMode === 'normal').map((o) => o.color);
  // Stack normal-blend overlays as layered gradients (CSS paints the first on top).
  const background = normal.length
    ? normal.reverse().map((c) => `linear-gradient(${c}, ${c})`).join(', ')
    : 'transparent';
  return { backdrop: `blur(${m.blurRadius}px) saturate(${m.saturation})`, background };
}
