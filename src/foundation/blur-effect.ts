/**
 * UIBlurEffect / UIVibrancyEffect: the effect objects a UIVisualEffectView takes (`<ui-visual-effect-view>`).
 *
 *   const effect = new UIBlurEffect('systemThinMaterial');           // UIBlurEffect(style:)
 *   view.effect = effect.style;                                      // the view's `effect` is the style
 *   const vibrant = UIVibrancyEffect.effect(effect, 'secondaryLabel');
 *
 * Which recipe each consumer uses (measured, WebKit blur-faithful capture, see the card 094 journal):
 *   - `<ui-visual-effect-view>` and the blur-grid probe fixture: the fitted chain below (`css()`); in the WebKit blur-faithful capture
 *     (BLUR=1 BLUREDGE=outside) it scores 97.3 / 97.7 against UIKit (strict 7.2 / 3.9 %) where the generated materialCSS recipe
 *     scored 91.4 / 85.9 (strict 23 / 24 %).
 *   - menus, alerts, action sheets, popovers, toolbar: their own split layers (a blur + saturate backdrop layer and a grey tint layer
 *     whose offset is measured against UIKit's menu / alert fixtures). The tint is a plain background so it still paints where
 *     WebKit's screenshot path drops backdrop-filter; the fitted chain keeps everything in the filter, so the same swap left menus
 *     unchanged but made alert-two-actions (light) 2.5 / 10.1 pts worse (pad / phone), and would draw them transparent in the
 *     board's ordinary capture.
 *   - navigation bar, tab bar, window sheet material: `materialCSS` (tokens/materials.ts, generated recipes); the capture cannot
 *     blur them, so a swap is not measurable and was not made.
 * `layers(dark)` splits a material into the blur (a backdrop filter) and the tint (the overlays painted on top); for the fitted
 * styles the tint is transparent.
 */
import { blurEffectStyles, materialCSS, materialRecipe, type MaterialRecipe, type UIBlurEffectStyle } from '../tokens/materials.js';


/**
 * Backdrop-filter chains fitted to UIKit (probe fixture `blur-grid`: each UIBlurEffect.Style in a UIVisualEffectView over 12 pt
 * colour stripes, iOS 18.2, light and dark). The blur radius is the recipe's (CSS σ = inputRadius); the rest of UIKit's
 * compositing (saturate, luminance curve, brightness, tint overlays) is a per-channel affine map after the blur, fitted as
 * one `contrast(c) brightness(k) saturate(s)` chain (the affine map first: saturate preserves greys, and nothing clips between stages) with no separate tint layer: `[radius, saturate, contrast, brightness]`
 * per appearance. Residual against UIKit: RMS 0.6-2.3 of 255 per swatch pixel (chrome materials worst, from their hue).
 * The fixed Light/Dark styles are the same in both appearances.
 */
const FITTED: Record<string, { light: [number, number, number, number]; dark: [number, number, number, number] }> = {
  extraLight: { light: [20, 1.8, 0.123, 1.751], dark: [20, 1.8, 0.123, 1.751] },
  light: { light: [30, 2.45, 0.435, 1.309], dark: [30, 2.45, 0.435, 1.309] },
  dark: { light: [20, 1.85, 0.649, 0.431], dark: [20, 1.85, 0.649, 0.431] },
  regular: { light: [30, 2.3, 0.46, 1.307], dark: [20, 1.85, 0.656, 0.431] },
  prominent: { light: [20, 1.85, 0.121, 1.752], dark: [20, 1.9, 0.644, 0.431] },
  systemUltraThinMaterial: { light: [22.5, 0.9, 0.47, 1.318], dark: [22.5, 1, 0.689, 0.8] },
  systemThinMaterial: { light: [29.5, 0.9, 0.378, 1.51], dark: [29.5, 1.85, 0.462, 0.615] },
  systemMaterial: { light: [29.5, 0.65, 0.289, 1.702], dark: [29.5, 2.3, 0.342, 0.478] },
  systemThickMaterial: { light: [45, 0.8, 0.113, 1.859], dark: [45, 6, 0.092, 0.301] },
  systemChromeMaterial: { light: [22.5, 0.4, 0.24, 1.74], dark: [22.5, 2.95, 0.293, 0.525] },
  systemUltraThinMaterialLight: { light: [22.5, 0.9, 0.47, 1.319], dark: [22.5, 0.9, 0.47, 1.319] },
  systemThinMaterialLight: { light: [29.5, 0.85, 0.392, 1.508], dark: [29.5, 0.85, 0.392, 1.508] },
  systemMaterialLight: { light: [29.5, 0.75, 0.243, 1.704], dark: [29.5, 0.75, 0.243, 1.704] },
  systemThickMaterialLight: { light: [45, 0.75, 0.116, 1.86], dark: [45, 0.75, 0.116, 1.86] },
  systemChromeMaterialLight: { light: [22.5, 0.4, 0.239, 1.74], dark: [22.5, 0.4, 0.239, 1.74] },
  systemUltraThinMaterialDark: { light: [22.5, 1, 0.69, 0.8], dark: [22.5, 1, 0.69, 0.8] },
  systemThinMaterialDark: { light: [29.5, 1.65, 0.527, 0.612], dark: [29.5, 1.65, 0.527, 0.612] },
  systemMaterialDark: { light: [29.5, 2.4, 0.324, 0.478], dark: [29.5, 2.4, 0.324, 0.478] },
  systemThickMaterialDark: { light: [45, 6, 0.103, 0.299], dark: [45, 6, 0.103, 0.299] },
  systemChromeMaterialDark: { light: [22.5, 2.95, 0.288, 0.522], dark: [22.5, 2.95, 0.288, 0.522] },
};
FITTED.extraDark = FITTED.dark; // not in iOS (unavailable); the kit aliases it to dark

/** UIBlurEffect.Style spellings as Swift writes them (`.systemMaterial`). */
export const UIBlurEffectStyles: readonly UIBlurEffectStyle[] = blurEffectStyles;

/** UIVisualEffect */
export abstract class UIVisualEffect {}

export class UIBlurEffect extends UIVisualEffect {
  readonly style: UIBlurEffectStyle;
  constructor(style: UIBlurEffectStyle = 'regular') {
    super();
    if (!blurEffectStyles.includes(style)) throw new RangeError(`unknown UIBlurEffect.Style "${style}"`);
    this.style = style;
  }
  /** UIBlurEffect(style:) */
  static effect(style: UIBlurEffectStyle) { return new UIBlurEffect(style); }
  /** The fixed-appearance styles (…Light, …Dark, extraLight, dark, …) ignore the trait collection. */
  get forcedAppearance(): 'light' | 'dark' | null {
    const s = this.style;
    return s.endsWith('Light') || s === 'light' || s === 'extraLight' ? 'light' : s.endsWith('Dark') || s === 'dark' || s === 'extraDark' ? 'dark' : null;
  }
  /** The material's recipe for an appearance (blur radius, saturation, overlays). */
  recipe(dark: boolean): MaterialRecipe { return materialRecipe(this.style, dark); }
  /** The CSS pair: `backdrop` for backdrop-filter, `background` for the tint. */
  css(dark: boolean): { backdrop: string; background: string } {
    const f = FITTED[this.style]?.[dark ? 'dark' : 'light'];
    if (!f) return materialCSS(this.style, dark);
    return { backdrop: `blur(${f[0]}px) contrast(${f[2]}) brightness(${f[3]}) saturate(${f[1]})`, background: 'transparent' };
  }
  /** The blur and the tint as separate layers: `blur` is the backdrop-filter, `tint` the background painted over it. */
  layers(dark: boolean): { blur: string; tint: string } {
    const c = this.css(dark);
    return { blur: c.backdrop, tint: c.background };
  }
}

/** UIVibrancyEffect(blurEffect:style:): content drawn with the label or fill colours over the blur. */
export class UIVibrancyEffect extends UIVisualEffect {
  constructor(readonly blurEffect: UIBlurEffect, readonly style: 'label' | 'secondaryLabel' | 'tertiaryLabel' | 'quaternaryLabel' | 'fill' | 'secondaryFill' | 'tertiaryFill' | 'separator' = 'label') { super(); }
  static effect(blurEffect: UIBlurEffect, style: UIVibrancyEffect['style'] = 'label') { return new UIVibrancyEffect(blurEffect, style); }
}
