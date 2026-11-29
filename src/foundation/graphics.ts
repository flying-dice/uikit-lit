/**
 * Drawing (UIGraphicsImageRenderer.h, UIBezierPath.h, UIImageAsset.h): draw images in code, with a variant per
 * appearance, the way the Swift Projects build draws its project tiles.
 *
 *   const asset = new UIImageAsset();
 *   for (const style of ['light', 'dark'] as const) {
 *     const traits = new UITraitCollection((t) => { t.userInterfaceStyle = style; });
 *     const renderer = new UIGraphicsImageRenderer({ bounds, format: new UIGraphicsImageRendererFormat(traits) });
 *     asset.register(renderer.image(() => {
 *       UIColor.systemBlue.setFill();
 *       new UIBezierPath({ roundedRect: bounds, cornerRadius: 6 }).fill();
 *       UIImage.systemImage('iphone').withTintColor(UIColor.white, 'alwaysOriginal').draw(CGRectMake(6, 6, 17, 17));
 *     }), traits);
 *   }
 *   imageView.image = asset.image(UITraitCollection.current); // switches variant with the view's appearance
 *
 * The renderer records vector drawing into an SVG image, so symbols draw synchronously and stay sharp at any scale.
 * Colours resolve against the format's trait collection.
 */
import { UITraitCollection, type UITraitValues } from './trait-collection.js';
import { UIImage, UIImageSymbolConfiguration } from './image.js';
import { UIColor, registerColorSetHook } from './color.js';
import { continuousRoundedRectPath } from './continuous-corners.js';
import type { CGRect } from './geometry.js';
import { NSAttributedString } from './attributed-string.js';
import { UIFont, stackFor } from './font.js';
import { fontVariationSettings, textStyles, type UIFontTextStyle, type UIFontWeightName } from '../tokens/typography.js';


/** UIImageAsset: images registered per trait collection; `image(with:)` picks the best match. */
export class UIImageAsset {
  #entries: { traits: Partial<UITraitValues>; image: UIImage }[] = [];

  /** register(_:with:) */
  register(image: UIImage, traits: UITraitCollection | Partial<UITraitValues>) {
    const t = traitDiff(traits);
    this.#entries = this.#entries.filter((e) => !sameTraits(e.traits, t));
    this.#entries.push({ traits: t, image });
    image.imageAsset = this;
  }
  /** unregisterImage(with:) */
  unregisterImage(traits: UITraitCollection | Partial<UITraitValues>) {
    const t = traitDiff(traits);
    this.#entries = this.#entries.filter((e) => !sameTraits(e.traits, t));
  }
  /** image(with:): the registered image whose traits all match, preferring the most specific. */
  image(traits: UITraitCollection = UITraitCollection.current): UIImage {
    let best: UIImage | null = null;
    let bestScore = -1;
    for (const e of this.#entries) {
      const keys = Object.keys(e.traits) as (keyof UITraitValues)[];
      if (!keys.every((k) => traits[k] === e.traits[k])) continue;
      if (keys.length > bestScore) { best = e.image; bestScore = keys.length; }
    }
    const image = best ?? this.#entries[0]?.image;
    if (!image) throw new Error('UIImageAsset has no images');
    return image;
  }
}

/** The appearance traits a variant is registered for (the ones that differ from the defaults). */
function traitDiff(traits: UITraitCollection | Partial<UITraitValues>): Partial<UITraitValues> {
  if (!(traits instanceof UITraitCollection)) return { ...traits };
  const base = new UITraitCollection();
  const out: Partial<Record<keyof UITraitValues, unknown>> = {};
  for (const k of ['userInterfaceStyle', 'accessibilityContrast', 'userInterfaceLevel', 'layoutDirection', 'displayScale'] as const) {
    if (k === 'userInterfaceStyle' || traits[k] !== base[k]) out[k] = traits[k];
  }
  return out as Partial<UITraitValues>;
}
const sameTraits = (a: Partial<UITraitValues>, b: Partial<UITraitValues>) =>
  Object.keys(a).length === Object.keys(b).length && (Object.keys(a) as (keyof UITraitValues)[]).every((k) => a[k] === b[k]);

/** UIGraphicsImageRendererFormat(for:) */
export class UIGraphicsImageRendererFormat {
  scale = 2;
  opaque = false;
  constructor(readonly traitCollection: UITraitCollection = UITraitCollection.current) { this.scale = traitCollection.displayScale || 2; }
  /** UIGraphicsImageRendererFormat.default() */
  static default() { return new UIGraphicsImageRendererFormat(); }
}

/** UIGraphicsImageRendererContext: the drawing state while an image is rendered. */
export class UIGraphicsImageRendererContext {
  /** @internal */ parts: string[] = [];
  /** @internal */ fillColor = 'black';
  /** @internal */ strokeColor = 'black';
  constructor(readonly format: UIGraphicsImageRendererFormat, readonly bounds: CGRect) {}
  /** fill(_:) — fills a rect with the current fill colour. */
  fill(rect: CGRect) { new UIBezierPath({ rect }).fill(); }
  /** stroke(_:) */
  stroke(rect: CGRect) { new UIBezierPath({ rect }).stroke(); }
}

const contexts: UIGraphicsImageRendererContext[] = [];
/** The renderer context being drawn into (UIGraphicsGetCurrentContext). */
export function currentGraphicsContext(): UIGraphicsImageRendererContext {
  const c = contexts.at(-1);
  if (!c) throw new Error('No current graphics context: draw inside UIGraphicsImageRenderer.image(_:)');
  return c;
}
const resolve = (color: UIColor | string, ctx: UIGraphicsImageRendererContext) =>
  (typeof color === 'string' ? UIColor.css(color) : color).resolvedColor(ctx.format.traitCollection);
const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** UIGraphicsImageRenderer(size:format:) / (bounds:format:) */
export class UIGraphicsImageRenderer {
  readonly format: UIGraphicsImageRendererFormat;
  readonly bounds: CGRect;
  constructor(init: { size: { width: number; height: number }; format?: UIGraphicsImageRendererFormat } | { bounds: CGRect; format?: UIGraphicsImageRendererFormat }) {
    this.format = init.format ?? UIGraphicsImageRendererFormat.default();
    this.bounds = 'bounds' in init ? init.bounds : { origin: { x: 0, y: 0 }, size: init.size };
  }
  /** image(actions:) */
  image(actions: (context: UIGraphicsImageRendererContext) => void): UIImage {
    const ctx = new UIGraphicsImageRendererContext(this.format, this.bounds);
    contexts.push(ctx);
    const previous = UITraitCollection.current;
    UITraitCollection.current = this.format.traitCollection;
    try { actions(ctx); } finally { contexts.pop(); UITraitCollection.current = previous; }
    const { origin: { x, y }, size: { width, height } } = this.bounds;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}">${ctx.parts.join('')}</svg>`;
    return UIImage.named(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, { width, height });
  }
}

/** UIBezierPath (rect, rounded rect with continuous corners, oval). */
export class UIBezierPath {
  lineWidth = 1;
  readonly #d: string;
  constructor(init: { rect: CGRect } | { roundedRect: CGRect; cornerRadius: number } | { ovalIn: CGRect }) {
    if ('roundedRect' in init) {
      const { origin: { x, y }, size: { width, height } } = init.roundedRect;
      this.#d = continuousRoundedRectPath(x, y, width, height, init.cornerRadius);
    } else if ('ovalIn' in init) {
      const { origin: { x, y }, size: { width: w, height: h } } = init.ovalIn;
      const rx = w / 2, ry = h / 2;
      this.#d = `M${x + rx},${y}A${rx},${ry} 0 1 1 ${x + rx},${y + h}A${rx},${ry} 0 1 1 ${x + rx},${y}Z`;
    } else {
      const { origin: { x, y }, size: { width, height } } = init.rect;
      this.#d = `M${x},${y}H${x + width}V${y + height}H${x}Z`;
    }
  }
  /** UIBezierPath.cgPath: the path as SVG path data (for clipping a view or a drag preview). */
  get cgPath(): string { return this.#d; }
  fill() { const c = currentGraphicsContext(); c.parts.push(`<path d="${this.#d}" fill="${attr(c.fillColor)}"/>`); }
  stroke() { const c = currentGraphicsContext(); c.parts.push(`<path d="${this.#d}" fill="none" stroke="${attr(c.strokeColor)}" stroke-width="${this.lineWidth}"/>`); }
}

// UIColor.setFill() / setStroke() set the current context's colours.
registerColorSetHook((color, kind) => {
  const c = currentGraphicsContext();
  if (kind === 'fill') c.fillColor = resolve(color, c); else c.strokeColor = resolve(color, c);
});

/** -[UIImage drawInRect:] */
declare module './image.js' {
  interface UIImage { draw(rect: CGRect): void }
}
UIImage.prototype.draw = function (this: UIImage, rect: CGRect) {
  const c = currentGraphicsContext();
  if (this.systemName) {
    const tc = c.format.traitCollection;
    const r = UIImage.renderSymbol(this.systemName, this.symbolConfiguration ?? new UIImageSymbolConfiguration(), tc.preferredContentSizeCategory, tc.displayScale, tc.isRTL);
    if (!r) return;
    const color = this.tintColor ? resolve(this.tintColor, c) : 'black';
    const inner = r.svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    const viewBox = /viewBox="([^"]+)"/.exec(r.svg)?.[1] ?? `0 0 ${r.width} ${r.height}`;
    c.parts.push(`<svg x="${rect.origin.x}" y="${rect.origin.y}" width="${rect.size.width}" height="${rect.size.height}" viewBox="${viewBox}" overflow="visible" style="color:${attr(color)}" color="${attr(color)}">${inner}</svg>`);
  } else if (this.src) {
    c.parts.push(`<image href="${attr(this.src)}" x="${rect.origin.x}" y="${rect.origin.y}" width="${rect.size.width}" height="${rect.size.height}" preserveAspectRatio="xMidYMid slice"/>`);
  }
};

/** -[NSAttributedString size] and -[NSAttributedString drawAtPoint:] (one line, drawn as SVG text in the renderer). */
declare module './attributed-string.js' {
  interface NSAttributedString { size(): { width: number; height: number }; draw(at: { x: number; y: number }): void }
}

/** The UIFont a run draws with: its font attribute, else UIFont.preferredFont(forTextStyle: .body). */
function runFont(font: string | UIFont | undefined, traits: UITraitCollection): UIFont {
  if (font instanceof UIFont) return font;
  if (!font) return UIFont.preferredFont('body', traits);
  const [head, a, b] = font.split(/[:.]/);
  if ((textStyles as readonly string[]).includes(head)) {
    const f = UIFont.preferredFont(head as UIFontTextStyle, traits);
    return a === 'emphasized' ? f.bold() : f;
  }
  if (head === 'monospaced') return UIFont.monospacedSystemFont(Number(a) || 17, (b as UIFontWeightName) || 'regular');
  return UIFont.systemFont(Number(a) || 17, (b as UIFontWeightName) || (head === 'boldSystem' ? 'bold' : 'regular'));
}

let measureContext: CanvasRenderingContext2D | null | undefined;
/** The advance width of `text` in `font`: a canvas measurement, or an estimate where there is no canvas. */
function textWidth(text: string, font: UIFont): number {
  if (measureContext === undefined) {
    measureContext = typeof document !== 'undefined' && typeof document.createElement === 'function'
      ? document.createElement('canvas').getContext?.('2d') ?? null : null;
  }
  if (!measureContext) return text.length * font.pointSize * 0.6;
  const v = font.variation;
  measureContext.font = `${v.style === 'italic' ? 'italic ' : ''}${v.weight} ${font.pointSize}px ${stackFor(font.design)}`;
  return measureContext.measureText(text).width + font.tracking * text.length;
}

NSAttributedString.prototype.size = function (this: NSAttributedString) {
  const traits = UITraitCollection.current;
  let width = 0, height = 0;
  for (const run of this.runs) {
    const font = runFont(run.attributes.font, traits);
    width += textWidth(run.text, font);
    height = Math.max(height, font.lineHeight);
  }
  return { width, height };
};

NSAttributedString.prototype.draw = function (this: NSAttributedString, at: { x: number; y: number }) {
  const c = currentGraphicsContext();
  const traits = c.format.traitCollection;
  const fonts = this.runs.map((run) => runFont(run.attributes.font, traits));
  const ascender = Math.max(0, ...fonts.map((f) => f.ascender));
  const descender = Math.min(0, ...fonts.map((f) => f.descender));
  const lineHeight = Math.max(0, ...fonts.map((f) => f.lineHeight));
  // The glyph box is centred in the line, as UIKit lays out a single line: baseline = top + leading / 2 + ascender.
  const baseline = at.y + (lineHeight - (ascender - descender)) / 2 + ascender;
  let x = at.x;
  this.runs.forEach((run, i) => {
    const font = fonts[i];
    const color = resolve(run.attributes.foregroundColor ?? UIColor.label, c);
    const text = run.text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    c.parts.push(`<text x="${x}" y="${baseline}" font-family="${attr(stackFor(font.design))}" font-size="${font.pointSize}" font-weight="${font.variation.weight}"${font.variation.style === 'italic' ? ' font-style="italic"' : ''} letter-spacing="${font.tracking}" style="font-variation-settings: ${attr(fontVariationSettings(font.variation))}" fill="${attr(color)}">${text}</text>`);
    x += textWidth(run.text, font);
  });
};
