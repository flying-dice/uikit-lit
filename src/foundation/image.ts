/**
 * UIImage / UIImage.SymbolConfiguration (UIImage.h, UIImageSymbolConfiguration.h).
 */
import type { UIFontTextStyle, UIFontWeightName } from '../tokens/typography.js';
import { preferredFontMetrics } from '../tokens/typography.js';
import type { UIColor } from './color.js';
import type { UIImageAsset } from './graphics.js';
import { customSymbolScaleFactor, hasSymbol, lookupCustomSymbol, registerBundledSvgSymbols, registerSymbolProvider, registerSymbolTemplate, registerSymbols, symbolMarkup } from './symbols.js';
import { drawSFSymbol, hasSFSymbol } from './sf-symbols.js';
import { UITraitCollection } from './trait-collection.js';

export type UIImageSymbolScale = 'default' | 'unspecified' | 'small' | 'medium' | 'large';
export type UIImageSymbolWeight = 'unspecified' | UIFontWeightName;
export type UIImageRenderingMode = 'automatic' | 'alwaysOriginal' | 'alwaysTemplate';

export class UIImageSymbolConfiguration {
  constructor(
    readonly pointSize: number | null = null,
    readonly weight: UIImageSymbolWeight = 'unspecified',
    readonly scale: UIImageSymbolScale = 'unspecified',
    readonly textStyle: UIFontTextStyle | null = null,
  ) {}
  static withPointSize(pointSize: number, weight: UIImageSymbolWeight = 'unspecified', scale: UIImageSymbolScale = 'unspecified') {
    return new UIImageSymbolConfiguration(pointSize, weight, scale);
  }
  static withTextStyle(textStyle: UIFontTextStyle, scale: UIImageSymbolScale = 'unspecified') {
    return new UIImageSymbolConfiguration(null, 'unspecified', scale, textStyle);
  }
  /** UIImage.SymbolConfiguration(font:) (+configurationWithFont:): sized and weighted to match a font. */
  static configurationWithFont(font: { pointSize: number; weight: UIImageSymbolWeight; textStyle: UIFontTextStyle | null }, scale: UIImageSymbolScale = 'unspecified') {
    return font.textStyle ? new UIImageSymbolConfiguration(null, font.weight, scale, font.textStyle) : new UIImageSymbolConfiguration(font.pointSize, font.weight, scale);
  }
  static withWeight(weight: UIImageSymbolWeight) { return new UIImageSymbolConfiguration(null, weight); }
  /** UIImage.SymbolConfiguration(font:): the font's text style (so it scales), else its size and weight. */
  static withFont(font: { pointSize: number; weight: UIFontWeightName; textStyle: UIFontTextStyle | null }, scale: UIImageSymbolScale = 'unspecified') {
    return font.textStyle ? new UIImageSymbolConfiguration(null, font.weight, scale, font.textStyle) : new UIImageSymbolConfiguration(font.pointSize, font.weight, scale);
  }
  static withScale(scale: UIImageSymbolScale) { return new UIImageSymbolConfiguration(null, 'unspecified', scale); }
  /** -[UIImageSymbolConfiguration configurationByApplyingConfiguration:] */
  applying(other: UIImageSymbolConfiguration | null | undefined): UIImageSymbolConfiguration {
    if (!other) return this;
    return new UIImageSymbolConfiguration(
      other.pointSize ?? (other.textStyle ? null : this.pointSize),
      other.weight !== 'unspecified' ? other.weight : this.weight,
      other.scale !== 'unspecified' ? other.scale : this.scale,
      other.textStyle ?? (other.pointSize ? null : this.textStyle),
    );
  }

  /** Resolved point size / weight / scale (a text style resolves to its default size; the kit has no Dynamic Type). */
  resolve() {
    let size = this.pointSize ?? 17;
    let weight: UIFontWeightName = this.weight === 'unspecified' ? 'regular' : this.weight;
    if (this.textStyle) {
      const m = preferredFontMetrics(this.textStyle);
      size = m.pointSize;
      if (this.weight === 'unspecified') weight = m.weight;
    }
    const scale = this.scale === 'unspecified' || this.scale === 'default' ? 'medium' : this.scale;
    return { size, weight, scale };
  }
}

export class UIImage {
  private constructor(
    readonly systemName: string | null,
    readonly src: string | null,
    readonly symbolConfiguration: UIImageSymbolConfiguration | null,
    readonly renderingMode: UIImageRenderingMode = 'automatic',
    readonly naturalSize: { width: number; height: number } | null = null,
  ) {}

  /** UIImage(systemName:withConfiguration:) */
  static systemImage(name: string, configuration: UIImageSymbolConfiguration | null = null): UIImage {
    return new UIImage(name, null, configuration, 'alwaysTemplate');
  }
  /** UIImage(named:) — any URL on the web. */
  static named(src: string, size?: { width: number; height: number }): UIImage {
    return new UIImage(null, src, null, 'alwaysOriginal', size ?? null);
  }
  withConfiguration(configuration: UIImageSymbolConfiguration): UIImage {
    return this.#copy(new UIImage(this.systemName, this.src, (this.symbolConfiguration ?? new UIImageSymbolConfiguration()).applying(configuration), this.renderingMode, this.naturalSize));
  }
  withRenderingMode(mode: UIImageRenderingMode): UIImage {
    return this.#copy(new UIImage(this.systemName, this.src, this.symbolConfiguration, mode, this.naturalSize));
  }
  /** withTintColor(_:renderingMode:) */
  withTintColor(color: UIColor | string, renderingMode: UIImageRenderingMode = 'automatic'): UIImage {
    const image = this.#copy(new UIImage(this.systemName, this.src, this.symbolConfiguration, renderingMode, this.naturalSize));
    image.tintColor = color;
    return image;
  }
  #copy(image: UIImage) { image.tintColor = this.tintColor; image.imageAsset = this.imageAsset; return image; }
  get isSymbolImage() { return this.systemName !== null; }
  /** The colour withTintColor(_:) applied. */
  tintColor: UIColor | string | null = null;
  /** UIImage.imageAsset: set when the image is registered on a UIImageAsset (variants per appearance). */
  imageAsset: UIImageAsset | null = null;
  /** The variant for a trait collection (imageAsset?.image(with:)), or this image. */
  resolved(traits: UITraitCollection): UIImage { return this.imageAsset ? this.imageAsset.image(traits) : this; }
  /** UIImage.size in points (symbols: the glyph's content bounds, rounded to the current display's pixels). */
  get size(): { width: number; height: number } {
    if (this.systemName) {
      const r = UIImage.renderSymbol(this.systemName, this.symbolConfiguration ?? new UIImageSymbolConfiguration());
      return r ? { width: r.width, height: r.height } : { width: 0, height: 0 };
    }
    return this.naturalSize ?? { width: 0, height: 0 };
  }
  /** UIImage.baselineOffsetFromBottom (symbols). */
  get baselineOffsetFromBottom(): number | null {
    if (!this.systemName) return null;
    return UIImage.renderSymbol(this.systemName, this.symbolConfiguration ?? new UIImageSymbolConfiguration())?.baseline ?? null;
  }

  static registerSymbols = registerSymbols;
  static registerBundledSvgSymbols = registerBundledSvgSymbols;
  static registerSymbolProvider = registerSymbolProvider;
  /** Register a custom symbol from an SF Symbols template (every weight and scale it contains). */
  static registerSymbolTemplate = registerSymbolTemplate;
  /** Whether UIImage(systemName:) can draw a name (a bundled SF Symbol, a former name of one, or a custom symbol). */
  static hasSymbol = hasSymbol;
  /** Whether a name is one of the bundled SF Symbols (or a former name of one). */
  static hasSystemSymbol = hasSFSymbol;

  /**
   * Render a symbol to SVG markup, with UIImage.size and baselineOffsetFromBottom in points. Sizes round to the pixels of
   * `displayScale` (the trait collection's); `rtl` mirrors directional symbols.
   */
  static renderSymbol(name: string, config: UIImageSymbolConfiguration,
    displayScale = UITraitCollection.current.displayScale, rtl = UITraitCollection.current.isRTL): { svg: string; width: number; height: number; baseline: number; alignment?: { x: number; y: number; width: number; height: number } } | null {
    const { size, weight, scale } = config.resolve();
    const drawing = drawSFSymbol(name, size, weight, scale, displayScale, rtl);
    if (drawing) {
      const { width, height } = drawing;
      return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" overflow="visible" aria-hidden="true">${symbolMarkup(drawing, name)}</svg>`,
        width, height, baseline: drawing.baseline, alignment: drawing.alignment,
      };
    }
    const glyph = lookupCustomSymbol(name);
    if (!glyph) { missingSymbol(name); return null; }
    // A template-registered symbol draws the variant for the requested weight and scale (matching adjacent text).
    const variant = glyph.variants?.[`${weight}-${scale}`] ?? glyph.variants?.[`${weight}-medium`] ?? glyph.variants?.[`regular-${scale}`];
    const k = (size / 17) * customSymbolScaleFactor[scale];
    const height = round(glyph.height * k);
    const width = round(variant ? height * variant.aspect : glyph.width * k);
    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${variant?.viewBox ?? glyph.viewBox}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid meet" overflow="visible" aria-hidden="true">${variant?.svg ?? glyph.svg}</svg>`,
      width, height, baseline: round((glyph.baseline ?? 0) * k),
    };
  }
}

const warned = new Set<string>();
function missingSymbol(name: string) {
  if (warned.has(name)) return;
  warned.add(name);
  console.warn(`[uikit-lit] No symbol "${name}": not one of the bundled SF Symbols or a registered custom symbol. To bundle another SF Symbol, add it to scripts/sf-symbols/names.txt and run \`npm run symbols:extract\`.`);
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Accept "star.fill", "sf:star.fill", a URL, or a UIImage. */
export function toImage(value: string | UIImage | null | undefined): UIImage | null {
  if (!value) return null;
  if (value instanceof UIImage) return value;
  if (/^(https?:|data:|blob:|\/|\.\/|\.\.\/)/.test(value) || /\.(png|jpe?g|gif|webp|svg|avif)(\?|$)/i.test(value)) return UIImage.named(value);
  return UIImage.systemImage(value.replace(/^sf:/, ''));
}
