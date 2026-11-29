/**
 * UIFont / UIFontMetrics (UIFont.h, UIFontDescriptor.h, UIFontMetrics.h).
 */
import {
  type UIFontTextStyle, type UIFontWeightName, type UIContentSizeCategory,
  preferredFontMetrics, systemFontMetrics, cssWeight, SYSTEM_FONT_STACK, SYSTEM_FONT_STACK_ROUNDED,
  SYSTEM_FONT_STACK_MONO, textStyleVar, provisionalDynamicType,
} from '../tokens/typography.js';
import { UITraitCollection } from './trait-collection.js';

export type UIFontDescriptorSystemDesign = 'default' | 'rounded' | 'serif' | 'monospaced';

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
  #derive(f: UIFont): UIFont { f.monospacedDigits = this.monospacedDigits; f.italic = this.italic; return f; }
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
    return new UIFont(m.pointSize, m.weight, textStyle, false, 'default', m.lineHeight, m.ascender, m.descender, m.tracking);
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
    return this.#derive(new UIFont(this.pointSize, this.weight, this.textStyle, this.emphasized, design, this.lineHeight, this.ascender, this.descender, this.tracking));
  }
  /** -[UIFont fontWithSize:] */
  withSize(size: number): UIFont {
    const m = systemFontMetrics(size, this.weight);
    return this.#derive(new UIFont(size, this.weight, null, this.emphasized, this.design, m.lineHeight, m.ascender, m.descender, m.tracking));
  }

  /** CSS `font` shorthand (static values). */
  get css(): string {
    // UILabel heights are lineHeight rounded up to whole device pixels.
    return `${cssWeight[this.weight]} ${this.pointSize}px/round(up, ${round(this.lineHeight)}px, calc(1px / var(--ui-display-scale, 2))) ${stackFor(this.design)}`;
  }
  /** CSS `letter-spacing` honoring --ui-tracking-scale. */
  get cssLetterSpacing(): string {
    return `calc(${round(this.tracking)}px * var(--ui-tracking-scale, 1))`;
  }
  /** Declarations that keep following Dynamic Type through CSS variables when this is a text-style font. */
  get cssDeclarations(): string {
    if (this.textStyle && this.design === 'default') {
      const v = textStyleVar(this.textStyle) + (this.emphasized ? '-emphasized' : '');
      return `font: var(--ui-font-${v}); letter-spacing: calc(var(--ui-tracking-${textStyleVar(this.textStyle)}) * var(--ui-tracking-scale, 1));${this.monospacedDigits ? ' font-variant-numeric: tabular-nums;' : ''}${this.italic ? ' font-style: italic;' : ''}`;
    }
    return `font: ${this.css}; letter-spacing: ${this.cssLetterSpacing};${this.monospacedDigits ? ' font-variant-numeric: tabular-nums;' : ''}${this.italic ? ' font-style: italic;' : ''}`;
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
    case 'serif': return 'ui-serif, "New York", Georgia, serif';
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
