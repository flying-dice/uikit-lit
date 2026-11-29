/**
 * UIColor (UIColor.h / UIInterface.h). Dynamic colors are resolved two ways:
 *  - in CSS, through `--ui-color-*` custom properties re-declared on trait boundaries;
 *  - in JS, through `resolvedColor(with:)` for code that needs a literal value.
 */
import { colors, colorVar, resolveColorSpec, type UIColorName, colorNames } from '../tokens/colors.js';
import { UITraitCollection } from './trait-collection.js';

type Provider = (traits: UITraitCollection) => UIColor | string;

class UIColorClass {
  private constructor(
    readonly systemName: UIColorName | null,
    private readonly literal: string | null,
    private readonly provider: Provider | null,
    private readonly alphaMultiplier = 1,
  ) {}

  static named(name: UIColorName) { return new UIColorClass(name, null, null); }
  /** UIColor(red:green:blue:alpha:) with components 0–1 */
  static rgba(red: number, green: number, blue: number, alpha = 1) {
    const f = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 255);
    return new UIColorClass(null, `rgba(${f(red)},${f(green)},${f(blue)},${alpha})`, null);
  }
  /** UIColor(white:alpha:) (`UIColor.white` is the system colour, as in Swift) */
  static withWhite(white: number, alpha = 1) { return UIColorClass.rgba(white, white, white, alpha); }
  /** Any CSS color literal. */
  static css(value: string) { return new UIColorClass(null, value, null); }
  /** UIColor(dynamicProvider:) */
  static dynamic(provider: Provider) { return new UIColorClass(null, null, provider); }

  /** -[UIColor colorWithAlphaComponent:] */
  withAlphaComponent(alpha: number) {
    return new UIColorClass(this.systemName, this.literal, this.provider, alpha);
  }

  /** -[UIColor resolvedColorWithTraitCollection:] → CSS color string */
  resolvedColor(traits: UITraitCollection = UITraitCollection.current): string {
    let value: string;
    if (this.systemName) {
      value = resolveColorSpec(colors[this.systemName], traits.isDark, traits.isHighContrast, traits.isElevated);
    } else if (this.provider) {
      const prev = UITraitCollection.current;
      UITraitCollection.current = traits;
      try {
        const r = this.provider(traits);
        value = typeof r === 'string' ? r : r.resolvedColor(traits);
      } finally {
        UITraitCollection.current = prev;
      }
    } else {
      value = this.literal ?? 'transparent';
    }
    return this.alphaMultiplier === 1 ? value : applyAlpha(value, this.alphaMultiplier);
  }

  /** CSS expression that stays dynamic (resolves through custom properties). */
  get cssValue(): string {
    // UIColor.tintColor resolves to the tint of the view it is set on.
    if (this.systemName === 'tintColor' && this.alphaMultiplier === 1) return 'var(--ui-tint)';
    if (this.systemName && this.alphaMultiplier === 1) return `var(${colorVar(this.systemName)})`;
    if (this.systemName) return `color-mix(in srgb, var(${colorVar(this.systemName)}) ${this.alphaMultiplier * 100}%, transparent)`;
    if (this.provider) return this.resolvedColor();
    return this.alphaMultiplier === 1 ? (this.literal ?? 'transparent') : applyAlpha(this.literal ?? 'transparent', this.alphaMultiplier);
  }

  toString() { return this.cssValue; }

  /** -[UIColor setFill]: the fill colour for drawing in a UIGraphicsImageRenderer. */
  setFill() { colorSetHook?.(this, 'fill'); }
  /** -[UIColor setStroke] */
  setStroke() { colorSetHook?.(this, 'stroke'); }
  /** -[UIColor set] */
  set() { this.setFill(); this.setStroke(); }
}

let colorSetHook: ((color: UIColor, kind: 'fill' | 'stroke') => void) | null = null;
/** @internal Drawing (graphics.ts) receives setFill / setStroke. */
export function registerColorSetHook(hook: (color: UIColor, kind: 'fill' | 'stroke') => void) { colorSetHook = hook; }


function applyAlpha(color: string, alpha: number): string {
  return `color-mix(in srgb, ${color} ${Math.round(alpha * 1000) / 10}%, transparent)`;
}

// Static accessors mirroring `UIColor.systemBlue`, `UIColor.label`, `UIColor.white`, …
type ColorStatics = { readonly [K in UIColorName]: UIColor };
for (const name of colorNames) {
  Object.defineProperty(UIColorClass, name, { get: () => UIColorClass.named(name), enumerable: true, configurable: true });
}
export type UIColor = UIColorClass;
export const UIColor = UIColorClass as typeof UIColorClass & ColorStatics;
export interface UIColorConstructor extends ColorStatics {}
/** @deprecated UIColor carries the system colours (UIColor.systemBlue). */
export const SystemColor = UIColor;

/**
 * Turn an attribute value into a CSS color expression:
 *   "systemBlue" / "secondaryLabel" → var(--ui-color-…)   (any UIColor name)
 *   "tint"                         → inherited tint color
 *   anything else                  → passed through as a CSS color
 */
export function cssColor(value: string | UIColor | null | undefined, fallback = 'transparent'): string {
  if (value == null || value === '') return fallback;
  if (value instanceof UIColor) return value.cssValue;
  if (value === 'tint' || value === 'tintColor') return 'var(--ui-tint)';
  if ((colorNames as string[]).includes(value)) return `var(${colorVar(value)})`;
  return value;
}

export { colorVar };
