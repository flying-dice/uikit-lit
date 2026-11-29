/**
 * UIFont / UIFontMetrics (UIFont.h, UIFontDescriptor.h, UIFontMetrics.h).
 */
import {
  type UIFontTextStyle, type UIFontWeightName, type UIContentSizeCategory,
  preferredFontMetrics, systemFontMetrics, SYSTEM_FONT_STACK, SYSTEM_FONT_STACK_ROUNDED,
  SYSTEM_FONT_STACK_MONO, SYSTEM_FONT_STACK_SERIF, textStyleVar, provisionalDynamicType, trackingFor,
  systemFontVariation, fontVariationSettings, fallbackTrackingDelta, type UIFontDesign, type SystemFontVariation,
} from '../tokens/typography.js';
import { UITraitCollection } from './trait-collection.js';

export type UIFontDescriptorSystemDesign = UIFontDesign;

export class UIFont {
  private constructor(
    readonly pointSize: number,
    readonly weight: UIFontWeightName,
    readonly textStyle: UIFontTextStyle | null,
    readonly emphasized: boolean,
    readonly design: UIFontDescriptorSystemDesign,
    readonly lineHeight: number,
    readonly ascender: number,
    readonly descender: number,
    readonly tracking: number,
  ) {}
  /** Monospaced (tabular) digits: monospacedDigitSystemFont, or withMonospacedDigits(). */
  monospacedDigits = false;
  /** Set by UIFontMetrics.scaledFont(for:): the text style and unscaled size it scales, so views with
   *  adjustsFontForContentSizeCategory can re-scale it for their own content size category. */
  scaling: { textStyle: UIFontTextStyle; pointSize: number } | null = null;
  /** The font for a trait collection: a UIFontMetrics-scaled font scaled again for `traits`, else this font. */
  adjusted(traits: UITraitCollection): UIFont {
    return this.scaling ? new UIFontMetrics(this.scaling.textStyle).scaledFont(this.withSize(this.scaling.pointSize), traits) : this;
  }
  /** Italic (UIFontDescriptor's .traitItalic). */
  italic = false;
  /**
   * UIFont.leading: the extra space UILabel puts between wrapped lines. preferredFont(forTextStyle:) fonts carry the
   * text style's (body 1.713 pt at the default size, so lines are 22 pt apart); system fonts have none.
   */
  leading = 0;
  /**
   * UIFont.capHeight: the height of a capital letter above the baseline. The system fonts' OS/2 cap heights: SF Pro
   * (and Rounded) 1443 / 2048 em, SF Mono 1434 / 2048, New York 1405 / 2048.
   */
  get capHeight(): number {
    const ratio = this.design === 'monospaced' ? 1434 / 2048 : this.design === 'serif' ? 1405 / 2048 : 1443 / 2048;
    return this.pointSize * ratio;
  }
  #derive(f: UIFont): UIFont {
    f.monospacedDigits = this.monospacedDigits; f.italic = this.italic;
    if (f.pointSize === this.pointSize && f.textStyle === this.textStyle) f.leading = this.leading;
    return f;
  }
  /** UIFont.fontDescriptor */
  get fontDescriptor(): UIFontDescriptor { return new UIFontDescriptor(this); }
  /** UIFont(descriptor:size:) (+fontWithDescriptor:size:): the descriptor's font, at `size` (0 keeps its size). */
  static fontWithDescriptor(descriptor: UIFontDescriptor, size = 0): UIFont {
    const t = descriptor.symbolicTraits;
    let f = descriptor.font;
    if (size && size !== f.pointSize) f = f.withSize(size);
    if (t.includes('traitBold') && !f.symbolicTraitsOf().includes('traitBold')) f = f.bold();
    if (t.includes('traitMonoSpace') && f.design !== 'monospaced') f = f.withDesign('monospaced');
    f = f.#derive(f);
    f.italic = t.includes('traitItalic');
    return f;
  }
  /** @internal The symbolic traits this font has. */
  symbolicTraitsOf(): UIFontDescriptorSymbolicTrait[] {
    const out: UIFontDescriptorSymbolicTrait[] = [];
    if (this.emphasized || ['semibold', 'bold', 'heavy', 'black'].includes(this.weight)) out.push('traitBold');
    if (this.italic) out.push('traitItalic');
    if (this.design === 'monospaced') out.push('traitMonoSpace');
    return out;
  }
  /** The same font with monospaced digits (UIFontDescriptor's monospaced-number feature). */
  withMonospacedDigits(): UIFont { const f = this.#derive(this.withSize(this.pointSize)); f.monospacedDigits = true; return f; }

  /** +[UIFont preferredFontForTextStyle:compatibleWithTraitCollection:] */
  static preferredFont(textStyle: UIFontTextStyle, traits: UITraitCollection = UITraitCollection.current): UIFont {
    const m = preferredFontMetrics(textStyle, traits.preferredContentSizeCategory, traits.legibilityWeight === 'bold');
    const f = new UIFont(m.pointSize, m.weight, textStyle, false, 'default', m.lineHeight, m.ascender, m.descender, m.tracking);
    f.leading = m.leading;
    return f;
  }

  /** +[UIFont systemFontOfSize:weight:] */
  static systemFont(size: number, weight: UIFontWeightName = 'regular'): UIFont {
    const m = systemFontMetrics(size, weight);
    return new UIFont(size, weight, null, false, 'default', m.lineHeight, m.ascender, m.descender, m.tracking);
  }
  static boldSystemFont(size: number) { return UIFont.systemFont(size, 'bold'); }
  /** +[UIFont monospacedSystemFontOfSize:weight:] */
  static monospacedSystemFont(size: number, weight: UIFontWeightName = 'regular') {
    const f = UIFont.systemFont(size, weight);
    return new UIFont(size, weight, null, false, 'monospaced', f.lineHeight, f.ascender, f.descender, 0);
  }
  /** +[UIFont monospacedDigitSystemFontOfSize:weight:] */
  static monospacedDigitSystemFont(size: number, weight: UIFontWeightName = 'regular') {
    const f = UIFont.systemFont(size, weight);
    f.monospacedDigits = true;
    return f;
  }
  static get labelFontSize() { return 17; }
  static get buttonFontSize() { return 18; }
  static get smallSystemFontSize() { return 12; }
  static get systemFontSize() { return 14; }

  /** Applying UIFontDescriptor.SymbolicTraits.traitBold to a text style (HIG "emphasized"). */
  bold(): UIFont {
    if (!this.textStyle) return UIFont.systemFont(this.pointSize, 'bold');
    const m = preferredFontMetrics(this.textStyle, 'large', true);
    return this.#derive(new UIFont(this.pointSize, m.weight, this.textStyle, true, this.design, this.lineHeight, this.ascender, this.descender, this.tracking));
  }
  withWeight(weight: UIFontWeightName): UIFont {
    return this.#derive(new UIFont(this.pointSize, weight, this.textStyle, this.emphasized, this.design, this.lineHeight, this.ascender, this.descender, this.tracking));
  }
  withDesign(design: UIFontDescriptorSystemDesign): UIFont {
    // Each design's font has its own 'trak' table (SF Mono has none).
    return this.#derive(new UIFont(this.pointSize, this.weight, this.textStyle, this.emphasized, design, this.lineHeight, this.ascender, this.descender, trackingFor(this.pointSize, design)));
  }
  /** -[UIFont fontWithSize:] */
  withSize(size: number): UIFont {
    const m = systemFontMetrics(size, this.weight);
    return this.#derive(new UIFont(size, this.weight, null, this.emphasized, this.design, m.lineHeight, m.ascender, m.descender, trackingFor(size, this.design)));
  }

  /** The bundled face, weight and axis values CoreText uses for this font (tokens/typography.ts). */
  get variation(): SystemFontVariation { return systemFontVariation(this.design, this.weight, this.italic); }
  /** CSS `font` shorthand (static values). */
  get css(): string {
    const v = this.variation;
    // UILabel heights are lineHeight rounded up to whole device pixels.
    return `${v.style === 'italic' ? 'italic ' : ''}${v.weight} ${this.pointSize}px/round(up, ${round(this.lineHeight)}px, calc(1px / var(--ui-display-scale, 2))) ${stackFor(this.design)}`;
  }
  /** CSS `letter-spacing` honoring --ui-tracking-scale (plus the open fallback's correction while it is in use). */
  get cssLetterSpacing(): string {
    const d = fallbackTrackingDelta(this.pointSize, this.design);
    return d ? `calc(${round(this.tracking)}px * var(--ui-tracking-scale, 1) + ${d}px * var(--ui-font-fallback, 1))` : `calc(${round(this.tracking)}px * var(--ui-tracking-scale, 1))`;
  }
  /** Declarations that keep following Dynamic Type through CSS variables when this is a text-style font. */
  get cssDeclarations(): string {
    const v = this.variation;
    const settings = ` font-variation-settings: ${fontVariationSettings(v)};`;
    if (this.textStyle && this.design === 'default') {
      const name = textStyleVar(this.textStyle) + (this.emphasized ? '-emphasized' : '');
      // The text-style variable carries the upright weight; an italic takes its own instance (wght and YAXS).
      const italic = v.style === 'italic' ? ` font-style: italic; font-weight: ${v.weight};` : '';
      return `font: var(--ui-font-${name}); letter-spacing: calc(var(--ui-tracking-${textStyleVar(this.textStyle)}) * var(--ui-tracking-scale, 1));${settings}${this.monospacedDigits ? ' font-variant-numeric: tabular-nums;' : ''}${italic}`;
    }
    // Rounded has no italic face, and UIKit draws it upright: no synthesized oblique either.
    const synthesis = this.italic && v.style === 'normal' ? ' font-synthesis-style: none;' : '';
    return `font: ${this.css}; letter-spacing: ${this.cssLetterSpacing};${settings}${this.monospacedDigits ? ' font-variant-numeric: tabular-nums;' : ''}${synthesis}`;
  }
}

export class UIFontMetrics {
  constructor(readonly textStyle: UIFontTextStyle = 'body') {}
  static get default() { return new UIFontMetrics('body'); }
  /** -[UIFontMetrics scaledValueForValue:compatibleWithTraitCollection:] */
  scaledValue(value: number, traits: UITraitCollection = UITraitCollection.current): number {
    const at = (c: UIContentSizeCategory) => provisionalDynamicType[c][this.textStyle][0];
    return value * (at(traits.preferredContentSizeCategory) / at('large'));
  }
  /** -[UIFontMetrics scaledFontForFont:compatibleWithTraitCollection:] */
  scaledFont(font: UIFont, traits: UITraitCollection = UITraitCollection.current): UIFont {
    const scaled = font.withSize(Math.round(this.scaledValue(font.pointSize, traits) * 100) / 100);
    scaled.scaling = { textStyle: this.textStyle, pointSize: font.pointSize };
    return scaled;
  }
}

export function stackFor(design: UIFontDescriptorSystemDesign): string {
  switch (design) {
    case 'rounded': return SYSTEM_FONT_STACK_ROUNDED;
    case 'monospaced': return SYSTEM_FONT_STACK_MONO;
    case 'serif': return SYSTEM_FONT_STACK_SERIF;
    default: return SYSTEM_FONT_STACK;
  }
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/** CSS for a fixed-size system font, e.g. bar button items (bars don't scale with Dynamic Type). */
export function systemFontCSS(size: number, weight: UIFontWeightName = 'regular'): string {
  return UIFont.systemFont(size, weight).cssDeclarations;
}

/** CSS for a Dynamic Type text style. */
export function textStyleCSS(style: UIFontTextStyle, emphasized = false): string {
  const v = textStyleVar(style);
  return `font: var(--ui-font-${v}${emphasized ? '-emphasized' : ''}); letter-spacing: calc(var(--ui-tracking-${v}) * var(--ui-tracking-scale, 1));`;
}

/** UIFontDescriptor.SymbolicTraits */
export type UIFontDescriptorSymbolicTrait = 'traitBold' | 'traitItalic' | 'traitMonoSpace' | 'traitCondensed' | 'traitExpanded' | 'traitTightLeading' | 'traitLooseLeading';

/** UIFontDescriptor: a font's description; withSymbolicTraits(_:) adds bold / italic / monospace. */
export class UIFontDescriptor {
  constructor(readonly font: UIFont, readonly symbolicTraits: UIFontDescriptorSymbolicTrait[] = font.symbolicTraitsOf()) {}
  get pointSize() { return this.font.pointSize; }
  /** withSymbolicTraits(_:) — a descriptor with exactly these traits (null when unsupported, as in UIKit). */
  withSymbolicTraits(traits: UIFontDescriptorSymbolicTrait[]): UIFontDescriptor | null {
    const supported: UIFontDescriptorSymbolicTrait[] = ['traitBold', 'traitItalic', 'traitMonoSpace'];
    if (traits.some((t) => !supported.includes(t))) return null;
    return new UIFontDescriptor(this.font, [...new Set(traits)]);
  }
}
