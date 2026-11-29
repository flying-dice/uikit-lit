/**
 * SF Symbols cannot be redistributed for the web (Apple's SF Symbols license restricts
 * them to Apple-platform software). UIImage(systemName:) therefore resolves through a
 * provider registry. Register real glyphs with `UIImage.registerSymbols()` /
 * `UIImage.registerSymbolProvider()` (e.g. SVGs you export from the SF Symbols app for
 * your own Apple-platform mockups).
 *
 * The glyphs below are geometric STAND-INS so the components have something to draw.
 * Their *boxes* (width × height at 17 pt, medium scale) are what layout depends on;
 * the probe records the real boxes (UIImage.size of each symbol per configuration) into
 * generated/metrics.json → symbolBoxes, which override these.
 */
import generatedMetrics from '../tokens/generated/metrics.js';
import type { UIFontWeightName } from '../tokens/typography.js';

export interface SymbolGlyph {
  /** Box in points at pointSize 17, medium scale, regular weight. */
  width: number;
  height: number;
  /** Inner SVG for a viewBox of `0 0 width height`; `sw` = stroke width in the same units. */
  draw: (sw: number) => string;
  /** Inner SVG from a registered real symbol (overrides `draw`). */
  svg?: string;
  viewBox?: string;
  /**
   * Per weight and scale drawings (`'regular-medium'`, `'semibold-large'`…) from an SF Symbols template, so a symbol
   * matches the weight of the text next to it, as the HIG asks.
   */
  variants?: Partial<Record<`${UIFontWeightName}-${'small' | 'medium' | 'large'}`, { svg: string; viewBox: string; aspect: number }>>;
}

const S = (d: string, sw: number, extra = '') =>
  `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
const F = (d: string, extra = '') => `<path d="${d}" fill="currentColor"${extra}/>`;
const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

const glyph = (width: number, height: number, draw: (sw: number) => string): SymbolGlyph => ({ width, height, draw });

export const builtinSymbols: Record<string, SymbolGlyph> = {
  'chevron.forward': glyph(9, 16, (sw) => S(`M${sw / 2 + 0.5} ${sw / 2 + 0.5}L${9 - sw / 2 - 0.5} 8L${sw / 2 + 0.5} ${16 - sw / 2 - 0.5}`, sw)),
  'chevron.backward': glyph(9, 16, (sw) => S(`M${9 - sw / 2 - 0.5} ${sw / 2 + 0.5}L${sw / 2 + 0.5} 8L${9 - sw / 2 - 0.5} ${16 - sw / 2 - 0.5}`, sw)),
  'chevron.down': glyph(16, 9, (sw) => S(`M${sw / 2 + 0.5} ${sw / 2 + 0.5}L8 ${9 - sw / 2 - 0.5}L${16 - sw / 2 - 0.5} ${sw / 2 + 0.5}`, sw)),
  'chevron.up': glyph(16, 9, (sw) => S(`M${sw / 2 + 0.5} ${9 - sw / 2 - 0.5}L8 ${sw / 2 + 0.5}L${16 - sw / 2 - 0.5} ${9 - sw / 2 - 0.5}`, sw)),
  'chevron.up.chevron.down': glyph(10, 17, (sw) => S('M1.5 6L5 2.2L8.5 6M1.5 11L5 14.8L8.5 11', sw)),
  checkmark: glyph(16, 15, (sw) => S('M1.5 8.2L6 13.2L14.5 1.8', sw)),
  xmark: glyph(14, 14, (sw) => S('M1.5 1.5L12.5 12.5M12.5 1.5L1.5 12.5', sw)),
  'xmark.circle.fill': glyph(20, 20, () => F(circle(10, 10, 10)) + S('M6.6 6.6L13.4 13.4M13.4 6.6L6.6 13.4', 1.9, ' stroke="var(--ui-symbol-secondary, #fff)"')),
  magnifyingglass: glyph(17, 17, (sw) => S(`${circle(7, 7, 6)}M11.4 11.4L16 16`, sw)),
  plus: glyph(16, 16, (sw) => S('M8 1.5V14.5M1.5 8H14.5', sw)),
  minus: glyph(16, 16, (sw) => S('M1.5 8H14.5', sw)),
  'plus.circle.fill': glyph(20, 20, () => F(circle(10, 10, 10)) + S('M10 5.5V14.5M5.5 10H14.5', 2, ' stroke="var(--ui-symbol-secondary, #fff)"')),
  'minus.circle.fill': glyph(20, 20, () => F(circle(10, 10, 10)) + S('M5.5 10H14.5', 2, ' stroke="var(--ui-symbol-secondary, #fff)"')),
  'line.3.horizontal': glyph(18, 12, (sw) => S('M1.5 1.5H16.5M1.5 6H16.5M1.5 10.5H16.5', sw)),
  'info.circle': glyph(20, 20, (sw) => S(circle(10, 10, 9), sw) + F(circle(10, 6, 1.3)) + S('M10 9.2V14.6', sw * 1.2)),
  ellipsis: glyph(18, 18, () => F(circle(3, 9, 1.7) + circle(9, 9, 1.7) + circle(15, 9, 1.7))),
  'ellipsis.circle': glyph(20, 20, (sw) => S(circle(10, 10, 9), sw) + F(circle(6, 10, 1.25) + circle(10, 10, 1.25) + circle(14, 10, 1.25))),
  'sidebar.left': glyph(22, 17, (sw) => S('M3.5 1.5H18.5A2 2 0 0 1 20.5 3.5V13.5A2 2 0 0 1 18.5 15.5H3.5A2 2 0 0 1 1.5 13.5V3.5A2 2 0 0 1 3.5 1.5ZM8 1.5V15.5M3.8 4.5H5.8M3.8 7H5.8M3.8 9.5H5.8', sw)),
  'mic.fill': glyph(12, 17, (sw) => F('M6 0.5A3 3 0 0 1 9 3.5V8.5A3 3 0 0 1 3 8.5V3.5A3 3 0 0 1 6 0.5Z') + S('M1 8.2A5 5 0 0 0 11 8.2M6 13.3V16.3', sw)),
  circle: glyph(20, 20, (sw) => S(circle(10, 10, 9), sw)),
  'checkmark.circle.fill': glyph(20, 20, () => F(circle(10, 10, 10)) + S('M5.6 10.3L8.6 13.3L14.4 6.8', 1.9, ' stroke="var(--ui-symbol-secondary, #fff)"')),
  house: glyph(22, 18, (sw) => S('M1.5 9L11 1.5L20.5 9M4 7V16.5H9V11.5H13V16.5H18V7', sw)),
  'house.fill': glyph(22, 18, (sw) => F('M11 1L21 9H18V17H13V12H9V17H4V9H1Z') + S('M1.5 9L11 1.5L20.5 9', sw)),
  star: glyph(19, 18, (sw) => S('M9.5 1.3L11.9 6.6L17.7 7.2L13.4 11.1L14.6 16.8L9.5 13.9L4.4 16.8L5.6 11.1L1.3 7.2L7.1 6.6Z', sw)),
  'star.fill': glyph(19, 18, () => F('M9.5 0.8L12.2 6.3L18.3 7L13.8 11.2L15 17.3L9.5 14.3L4 17.3L5.2 11.2L0.7 7L6.8 6.3Z')),
  gear: glyph(20, 20, (sw) => S(`${circle(10, 10, 3)}M10 1.5V4M10 16V18.5M1.5 10H4M16 10H18.5M4 4L5.8 5.8M14.2 14.2L16 16M4 16L5.8 14.2M14.2 5.8L16 4${circle(10, 10, 6.2)}`, sw)),
  gearshape: glyph(20, 20, (sw) => S(`${circle(10, 10, 3)}M10 1.5V4M10 16V18.5M1.5 10H4M16 10H18.5M4 4L5.8 5.8M14.2 14.2L16 16M4 16L5.8 14.2M14.2 5.8L16 4${circle(10, 10, 6.2)}`, sw)),
  folder: glyph(21, 17, (sw) => S('M1.5 3.5A2 2 0 0 1 3.5 1.5H8L10 3.5H17.5A2 2 0 0 1 19.5 5.5V13.5A2 2 0 0 1 17.5 15.5H3.5A2 2 0 0 1 1.5 13.5Z', sw)),
  'folder.fill': glyph(21, 17, () => F('M1 3.5A2.5 2.5 0 0 1 3.5 1H8.2L10.2 3H17.5A2.5 2.5 0 0 1 20 5.5V13.5A2.5 2.5 0 0 1 17.5 16H3.5A2.5 2.5 0 0 1 1 13.5Z')),
  person: glyph(17, 17, (sw) => S(`${circle(8.5, 5, 3.6)}M1.5 15.5C2.5 11.8 5.2 10.2 8.5 10.2S14.5 11.8 15.5 15.5Z`, sw)),
  'person.fill': glyph(17, 17, () => F(`${circle(8.5, 5, 4)}M1 16C1.8 11.6 4.8 9.8 8.5 9.8S15.2 11.6 16 16Z`)),
  'person.crop.circle': glyph(20, 20, (sw) => S(`${circle(10, 10, 9)}${circle(10, 8, 3.2)}M4.2 16.2C5.4 13.6 7.5 12.6 10 12.6S14.6 13.6 15.8 16.2`, sw)),
  trash: glyph(16, 18, (sw) => S('M1.5 4H14.5M5.5 4V2.2A0.8 0.8 0 0 1 6.3 1.4H9.7A0.8 0.8 0 0 1 10.5 2.2V4M3 4L4 16.5H12L13 4M6.5 7V13.5M9.5 7V13.5', sw)),
  heart: glyph(19, 17, (sw) => S('M9.5 15.8C4 12 1.5 9.1 1.5 5.6A4.1 4.1 0 0 1 9.5 3.9A4.1 4.1 0 0 1 17.5 5.6C17.5 9.1 15 12 9.5 15.8Z', sw)),
  'heart.fill': glyph(19, 17, () => F('M9.5 16.4C3.8 12.4 1 9.3 1 5.6A4.6 4.6 0 0 1 9.5 3.2A4.6 4.6 0 0 1 18 5.6C18 9.3 15.2 12.4 9.5 16.4Z')),
  bell: glyph(17, 19, (sw) => S('M8.5 1.5A5 5 0 0 1 13.5 6.5V11L15.5 14H1.5L3.5 11V6.5A5 5 0 0 1 8.5 1.5ZM6.5 16.3A2 2 0 0 0 10.5 16.3', sw)),
  'bell.fill': glyph(17, 19, () => F('M8.5 1A5.5 5.5 0 0 1 14 6.5V10.8L16.2 14.5H0.8L3 10.8V6.5A5.5 5.5 0 0 1 8.5 1ZM6 16H11A2.5 2.5 0 0 1 6 16Z')),
  'square.and.arrow.up': glyph(15, 20, (sw) => S('M7.5 1.5V12M3.8 5L7.5 1.3L11.2 5M5 8H2.5A1 1 0 0 0 1.5 9V17.5A1 1 0 0 0 2.5 18.5H12.5A1 1 0 0 0 13.5 17.5V9A1 1 0 0 0 12.5 8H10', sw)),
  'square.and.pencil': glyph(19, 19, (sw) => S('M9 3.5H3.5A2 2 0 0 0 1.5 5.5V15.5A2 2 0 0 0 3.5 17.5H13.5A2 2 0 0 0 15.5 15.5V10M15.6 1.6L17.4 3.4L9 11.8L6.6 12.4L7.2 10Z', sw)),
  clock: glyph(20, 20, (sw) => S(`${circle(10, 10, 9)}M10 4.5V10L13.5 12`, sw)),
  photo: glyph(21, 17, (sw) => S(`M3.5 1.5H17.5A2 2 0 0 1 19.5 3.5V13.5A2 2 0 0 1 17.5 15.5H3.5A2 2 0 0 1 1.5 13.5V3.5A2 2 0 0 1 3.5 1.5ZM1.8 12.5L6.5 8L10.5 12L13.5 9.5L19.2 14${circle(13.5, 5.8, 1.5)}`, sw)),
  calendar: glyph(19, 18, (sw) => S('M3.5 2.5H15.5A2 2 0 0 1 17.5 4.5V14.5A2 2 0 0 1 15.5 16.5H3.5A2 2 0 0 1 1.5 14.5V4.5A2 2 0 0 1 3.5 2.5ZM1.5 6.5H17.5M5.5 1V3.5M13.5 1V3.5', sw)),
  'music.note': glyph(13, 18, (sw) => S(`M8.5 14V1.5L12 3`, sw) + F(circle(5.2, 14.2, 3.3))),
  'list.bullet': glyph(18, 13, (sw) => S('M6 1.5H16.5M6 6.5H16.5M6 11.5H16.5', sw) + F(circle(2, 1.5, 1.2) + circle(2, 6.5, 1.2) + circle(2, 11.5, 1.2))),
  'square.grid.2x2': glyph(18, 18, (sw) => S('M2.5 1.5H7A1 1 0 0 1 8 2.5V7A1 1 0 0 1 7 8H2.5A1 1 0 0 1 1.5 7V2.5A1 1 0 0 1 2.5 1.5ZM11 1.5H15.5A1 1 0 0 1 16.5 2.5V7A1 1 0 0 1 15.5 8H11A1 1 0 0 1 10 7V2.5A1 1 0 0 1 11 1.5ZM2.5 10H7A1 1 0 0 1 8 11V15.5A1 1 0 0 1 7 16.5H2.5A1 1 0 0 1 1.5 15.5V11A1 1 0 0 1 2.5 10ZM11 10H15.5A1 1 0 0 1 16.5 11V15.5A1 1 0 0 1 15.5 16.5H11A1 1 0 0 1 10 15.5V11A1 1 0 0 1 11 10Z', sw)),
  'arrow.clockwise': glyph(16, 19, (sw) => S('M14 11A6 6 0 1 1 8 5H11M8.6 2L11.4 5L8.6 8', sw)),
  'arrow.up': glyph(14, 17, (sw) => S('M7 15.5V2M1.8 7L7 1.8L12.2 7', sw)),
  'arrow.down': glyph(14, 17, (sw) => S('M7 1.5V15M1.8 10L7 15.2L12.2 10', sw)),
  pencil: glyph(17, 17, (sw) => S('M11.8 2.2L14.8 5.2L5.4 14.6L1.6 15.4L2.4 11.6Z', sw)),
  'doc.on.doc': glyph(17, 19, (sw) => S('M5.5 4.5V2.5A1 1 0 0 1 6.5 1.5H14.5A1 1 0 0 1 15.5 2.5V13.5A1 1 0 0 1 14.5 14.5H12.5M2.5 4.5H10.5A1 1 0 0 1 11.5 5.5V16.5A1 1 0 0 1 10.5 17.5H2.5A1 1 0 0 1 1.5 16.5V5.5A1 1 0 0 1 2.5 4.5Z', sw)),
  'wifi': glyph(19, 14, (sw) => S('M1.5 5A11.5 11.5 0 0 1 17.5 5M4.3 8A7.5 7.5 0 0 1 14.7 8M7 11A3.5 3.5 0 0 1 12 11', sw)),
  'battery.100': glyph(27, 13, (sw) => S('M3.5 1H21.5A2.5 2.5 0 0 1 24 3.5V9.5A2.5 2.5 0 0 1 21.5 12H3.5A2.5 2.5 0 0 1 1 9.5V3.5A2.5 2.5 0 0 1 3.5 1Z', sw * 0.6, ' opacity="0.4"') + F('M4 3H21A1 1 0 0 1 22 4V9A1 1 0 0 1 21 10H4A1 1 0 0 1 3 9V4A1 1 0 0 1 4 3ZM25.2 4.6A1.6 1.6 0 0 1 25.2 8.4Z')),
  'cellularbars': glyph(18, 12, () => F('M1 8.5H4V12H1ZM5.6 6H8.6V12H5.6ZM10.2 3.5H13.2V12H10.2ZM14.8 1H17.8V12H14.8Z')),
};

/** UIImage.SymbolWeight → stroke width (pt at 17pt) for the stand-in glyphs. */
export const standInStroke: Record<UIFontWeightName, number> = {
  ultraLight: 0.55, thin: 0.85, light: 1.2, regular: 1.55, medium: 1.8, semibold: 2.05, bold: 2.35, heavy: 2.75, black: 3.1,
};

/** UIImage.SymbolScale multipliers relative to .medium (EST; probe records real ratios). */
export const symbolScaleFactor = { small: 0.783, medium: 1, large: 1.29 } as const;

type Box = [number, number];
type SymbolBoxes = Record<string, Box | (Partial<Record<'medium' | 'large' | 'small' | 'semibold', Box>> & { exact?: Record<string, Box> })>;
const rawBoxes = ((generatedMetrics as Record<string, unknown>).symbolBoxes ?? {}) as SymbolBoxes;
const boxesFor = (name: string) => {
  const b = rawBoxes[name];
  return Array.isArray(b) ? { medium: b } : b;
};
const probeBoxes = new Proxy({} as Record<string, Box | undefined>, { get: (_, k: string) => boxesFor(k)?.medium });

/**
 * UIImage.size at 17 pt for a symbol scale/weight, from the probe. Semibold and heavier weights
 * at large/small scale apply the medium-scale weight ratio.
 */
export function probedSymbolBox(name: string, scale: 'small' | 'medium' | 'large', weight: UIFontWeightName): Box | undefined {
  const b = boxesFor(aliases[name] ?? name) ?? boxesFor(name);
  if (!b?.medium) return undefined;
  const base = b[scale] ?? b.medium;
  const heavy = weight === 'semibold' || weight === 'bold' || weight === 'heavy' || weight === 'black';
  if (!heavy || !b.semibold) return base;
  return [base[0] * (b.semibold[0] / b.medium[0]), base[1] * (b.semibold[1] / b.medium[1])];
}

/** UIImage.size probed at exactly this point size, weight and scale (configurations UIKit's bars use), if measured. */
export function probedExactSymbolBox(name: string, size: number, scale: 'small' | 'medium' | 'large', weight: UIFontWeightName): Box | undefined {
  const b = boxesFor(aliases[name] ?? name) ?? boxesFor(name);
  return b?.exact?.[`${size}-${weight}-${scale}`];
}

const registry = new Map<string, SymbolGlyph>();
const providers: Array<(name: string) => SymbolGlyph | undefined> = [];

export function registerSymbols(glyphs: Record<string, { svg: string; viewBox: string; width?: number; height?: number }>) {
  for (const [name, g] of Object.entries(glyphs)) {
    const [, , vw, vh] = g.viewBox.split(/[\s,]+/).map(Number);
    const h = g.height ?? 17;
    registry.set(name, { width: g.width ?? (vw / vh) * h, height: h, draw: () => g.svg, svg: g.svg, viewBox: g.viewBox });
  }
}

/** Whether the kit draws a stand-in for this symbol (providers then only need to fill the rest). */
export function registerSymbolProvider(provider: (name: string) => SymbolGlyph | undefined) {
  providers.unshift(provider);
}

const templateWeights: Record<string, UIFontWeightName> = {
  Ultralight: 'ultraLight', Thin: 'thin', Light: 'light', Regular: 'regular', Medium: 'medium',
  Semibold: 'semibold', Bold: 'bold', Heavy: 'heavy', Black: 'black',
};
const templateScales: Record<string, 'small' | 'medium' | 'large'> = { S: 'small', M: 'medium', L: 'large' };

/**
 * Registers a symbol from an SF Symbols export template (SF Symbols app: File → Export Template), keeping each weight
 * and scale it contains. For local use: SF Symbols' licence limits them to software for Apple platforms, so don't
 * ship them in a web build. Browser only (measures the drawings).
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
  registry.set(name, { width: 17 * base.aspect, height: 17, svg: base.svg, viewBox: base.viewBox, draw: () => base.svg, variants });
}

const aliases: Record<string, string> = {
  'chevron.right': 'chevron.forward', 'chevron.left': 'chevron.backward',
  'gearshape.fill': 'gearshape', 'gear.fill': 'gear', 'sidebar.leading': 'sidebar.left',
};

/**
 * SF Symbols renames (SF Symbols 6–7): the HIG's standard icons use the new names (Copy is document.on.document);
 * the old names keep working, so each pair resolves both ways.
 */
const renames: [string, string][] = [
  ['doc.on.doc', 'document.on.document'], ['doc.on.clipboard', 'document.on.clipboard'], ['doc', 'document'],
  ['doc.text', 'text.document'], ['doc.richtext', 'richtext.page'], ['doc.text.magnifyingglass', 'text.page.badge.magnifyingglass'],
  ['doc.badge.plus', 'document.badge.plus'], ['doc.fill', 'document.fill'], ['doc.on.doc.fill', 'document.on.document.fill'],
];
const renamed = new Map<string, string>(renames.flatMap(([a, b]) => [[a, b], [b, a]] as [string, string][]));

export function hasBuiltinSymbol(name: string): boolean { const o = renamed.get(name); return !!builtinSymbols[aliases[name] ?? name] || (!!o && !!builtinSymbols[o]); }

export function lookupSymbol(name: string): SymbolGlyph | undefined {
  const n = aliases[name] ?? name;
  const other = renamed.get(name);
  const fromProviders = (key: string) => providers.map((p) => p(key)).find(Boolean);
  const g = registry.get(name) ?? registry.get(n) ?? (other ? registry.get(other) : undefined) ?? fromProviders(name)
    ?? (other ? fromProviders(other) : undefined) ?? builtinSymbols[n] ?? (other ? builtinSymbols[other] : undefined);
  if (!g) return undefined;
  const box = probeBoxes[name] ?? probeBoxes[n] ?? (other ? probeBoxes[other] : undefined);
  // Keep the drawing's own coordinate space; only the rendered box takes UIKit's measured size.
  return box ? { ...g, viewBox: g.viewBox ?? `0 0 ${g.width} ${g.height}`, width: box[0], height: box[1] } : g;
}

/** SF Symbols '.fill' variant if one exists (UITabBar switches to fill variants automatically). */
export function fillVariant(name: string): string {
  if (name.endsWith('.fill')) return name;
  const f = `${name}.fill`;
  return lookupSymbol(f) || probeBoxes[f] ? f : name;
}

export const isStandIn = (name: string) => !registry.has(name) && !registry.has(aliases[name] ?? name);

builtinSymbols['plus.circle'] = glyph(20, 20, (sw) => S(`${circle(10, 10, 9)}M10 5.8V14.2M5.8 10H14.2`, sw));
