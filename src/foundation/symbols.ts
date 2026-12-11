/**
 * Symbol lookup for UIImage(systemName:). Apple's SF Symbols are bundled (sf-symbols.ts: the iOS 18 runtime's outlines,
 * drawn as UIKit draws them). Apps add their own symbols, as an asset catalog's custom symbols would, with
 * `UIImage.registerSymbols()` (SVG drawings), `UIImage.registerSymbolTemplate()` (an SF Symbols template exported from
 * the SF Symbols app, every weight and scale kept) or `UIImage.registerSymbolProvider()` (a function).
 */
import type { UIFontWeightName } from '../tokens/typography.js';
import { hasSFSymbol, resolveSFSymbolName, symbolSVG, type SymbolDrawing } from './sf-symbols.js';
import metrics from './generated/symbols.js';

/** A custom symbol drawing. */
export interface SymbolGlyph {
  /** Box in points at pointSize 17, medium scale, regular weight. */
  width: number;
  height: number;
  /** Inner SVG for `viewBox`. */
  svg: string;
  viewBox: string;
  /** UIImage.baselineOffsetFromBottom at the same size (default 0: a bar then centres the symbol, not the baseline). */
  baseline?: number;
  /** Per weight and scale drawings (`'regular-medium'`, `'semibold-large'`…) from an SF Symbols template. */
  variants?: Partial<Record<`${UIFontWeightName}-${'small' | 'medium' | 'large'}`, { svg: string; viewBox: string; aspect: number }>>;
}

/** Custom symbols' size per scale relative to medium (SF Symbols' small and large are about 0.78× and 1.29×). */
export const customSymbolScaleFactor = { small: 0.783, medium: 1, large: 1.29 } as const;

const registry = new Map<string, SymbolGlyph>();
const providers: Array<(name: string) => SymbolGlyph | undefined> = [];

export function registerSymbols(glyphs: Record<string, { svg: string; viewBox: string; width?: number; height?: number; baseline?: number }>) {
  for (const [name, g] of Object.entries(glyphs)) {
    const [, , vw, vh] = g.viewBox.split(/[\s,]+/).map(Number);
    const h = g.height ?? 17;
    registry.set(name, { width: g.width ?? (vw / vh) * h, height: h, svg: g.svg, viewBox: g.viewBox, baseline: g.baseline });
  }
}

/**
 * Registers trusted SVG source imported by an app's build. An import path uses its filename without
 * the .svg extension as the symbol name. Use explicit object keys to give imports other names.
 */
export function registerBundledSvgSymbols(sources: Readonly<Record<string, string>>) {
  const parser = new DOMParser();
  const symbols = Object.entries(sources).map(([key, source]) => {
    const name = key.slice(key.lastIndexOf('/') + 1).replace(/\.svg$/, '');
    const svg = parser.parseFromString(source, 'image/svg+xml').documentElement;
    const viewBox = svg.getAttribute('viewBox');
    if (svg.localName !== 'svg' || svg.namespaceURI !== 'http://www.w3.org/2000/svg' || !viewBox) {
      throw new TypeError(`Bundled SVG symbol ${name} requires an SVG root with a viewBox`);
    }
    return [name, { viewBox, svg: `<g fill="currentColor">${svg.innerHTML}</g>` }] as const;
  });
  registerSymbols(Object.fromEntries(symbols));
}

/** A function that draws custom symbols by name (consulted after the bundled SF Symbols and registered symbols). */
export function registerSymbolProvider(provider: (name: string) => SymbolGlyph | undefined) {
  providers.unshift(provider);
}

const templateWeights: Record<string, UIFontWeightName> = {
  Ultralight: 'ultraLight', Thin: 'thin', Light: 'light', Regular: 'regular', Medium: 'medium',
  Semibold: 'semibold', Bold: 'bold', Heavy: 'heavy', Black: 'black',
};
const templateScales: Record<string, 'small' | 'medium' | 'large'> = { S: 'small', M: 'medium', L: 'large' };

/**
 * Registers a custom symbol from an SF Symbols template (SF Symbols app: File → Export Template, the format Xcode's asset
 * catalogs take), keeping each weight and scale it contains. Browser only (measures the drawings).
 */
export function registerSymbolTemplate(name: string, templateSVG: string) {
  const doc = new DOMParser().parseFromString(templateSVG, 'image/svg+xml');
  const measure = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  measure.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden;visibility:hidden');
  document.body.append(measure);
  const variants: NonNullable<SymbolGlyph['variants']> = {};
  try {
    for (const g of doc.querySelectorAll('g[id]')) {
      const m = /^(Ultralight|Thin|Light|Regular|Medium|Semibold|Bold|Heavy|Black)-(S|M|L)$/.exec(g.id);
      if (!m) continue;
      const wrap = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      const clone = document.importNode(g, true) as SVGGElement;
      clone.querySelectorAll('[class]').forEach((e) => e.removeAttribute('class'));
      wrap.append(clone);
      measure.append(wrap);
      const box = wrap.getBBox();
      wrap.remove();
      // The template's margin guides give the symbol's advance width; the drawing's bounds give its height.
      const line = (id: string) => doc.getElementById(id) as Element | null;
      const left = Number(line(`left-margin-${g.id}`)?.getAttribute('x1') ?? box.x);
      const right = Number(line(`right-margin-${g.id}`)?.getAttribute('x1') ?? box.x + box.width);
      const x = Math.min(left, box.x), w = Math.max(right, box.x + box.width) - x;
      clone.setAttribute('fill', 'currentColor');
      variants[`${templateWeights[m[1]]}-${templateScales[m[2]]}`] = { svg: clone.outerHTML, viewBox: `${x} ${box.y} ${w} ${box.height}`, aspect: w / box.height };
    }
  } finally {
    measure.remove();
  }
  const base = variants['regular-medium'] ?? Object.values(variants)[0];
  if (!base) throw new Error(`registerSymbolTemplate: ${name} has no weight / scale variants`);
  registry.set(name, { width: 17 * base.aspect, height: 17, svg: base.svg, viewBox: base.viewBox, variants });
}

/** An app-registered symbol (registerSymbols / registerSymbolTemplate / registerSymbolProvider). */
export function lookupCustomSymbol(name: string): SymbolGlyph | undefined {
  return registry.get(name) ?? providers.map((p) => p(name)).find(Boolean);
}

/** Whether UIImage(systemName:) can draw this name: a bundled SF Symbol (or a former name of one) or a custom symbol. */
export function hasSymbol(name: string): boolean { return hasSFSymbol(name) || !!lookupCustomSymbol(name); }

/** SF Symbols '.fill' variant if one exists (UITabBar switches to fill variants automatically). */
export function fillVariant(name: string): string {
  const resolved = resolveSFSymbolName(name);
  if (resolved.endsWith('.fill')) return name;
  const f = `${resolved}.fill`;
  return hasSymbol(f) ? f : name;
}

type OpenGlyphData = { f?: number };
/**
 * Inner SVG markup for a symbol drawing: symbolSVG's, plus the filled body of a symbol whose real drawing also fills it at
 * a fraction of the tint (iphone, ipad: a hierarchical layer, `f` in the glyph's data), the glyph's first sub-path
 * beneath the outline.
 */
export function symbolMarkup(drawing: SymbolDrawing, name?: string): string {
  if (drawing.source !== 'open' || !name) return symbolSVG(drawing);
  const glyphKey = metrics.symbols[resolveSFSymbolName(name)]?.g;
  const fill = glyphKey ? (metrics.glyphs[glyphKey] as OpenGlyphData | undefined)?.f : undefined;
  const l = drawing.layers[0];
  if (!fill || !l) return symbolSVG(drawing);
  const body = `<path d="${l.d.slice(0, l.d.indexOf('Z') + 1)}" fill="currentColor" fill-opacity="${fill}"/>`;
  const inner = body + symbolSVG({ ...drawing, mirrored: false });
  return drawing.mirrored ? `<g transform="matrix(-1 0 0 1 ${Math.round(drawing.width * 1000) / 1000} 0)">${inner}</g>` : inner;
}
