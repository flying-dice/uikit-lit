/**
 * SF Symbols, drawn to UIKit's geometry.
 *
 * Geometry (committed, generated/symbols.ts): for each symbol, its UIImage.size, alignment rect and baseline at every
 * weight and scale, measured from the iOS 18 runtime's CoreGlyphs catalog by `npm run symbols:extract`. Per scale it
 * holds three weight masters (ultralight, regular, black) at 100 pt; other weights blend two of them, plus a stored
 * correction where CoreUI departs from the blend. Placement follows CoreUI: the alignment rect's size rounds up to whole
 * device pixels, each inset around it rounds to the nearest pixel (never below zero), and their sum is UIImage.size.
 *
 * Outlines: Apple's own, when they've been extracted on this machine (apple-assets/, git-ignored) and registered with
 * `registerSystemSymbolOutlines()`, as the simulator, Storybook and the harness do. Otherwise the closest open glyph
 * (Framework7 Icons or Phosphor), fitted to the real alignment rect and thickened or thinned to the real stem weight,
 * so layout is the same either way and only the drawing differs.
 */
import type { UIFontWeightName } from '../tokens/typography.js';
import metrics from './generated/symbols.js';

export type SymbolScaleName = 'small' | 'medium' | 'large';
type ByWeight<T> = Partial<Record<UIFontWeightName, T>>;
interface MetricScale { m: number[]; mu: number[]; mb: number[]; mc?: ByWeight<number[]> }
interface LayerData { c: string; r: string; u: string; b: string; x?: ByWeight<string>; e?: 1; o?: number }
interface OutlineScale extends MetricScale { l: LayerData[] }

/** Committed: measured geometry and the open glyphs. */
export interface SymbolMetricsData {
  source: string;
  /** Quantum of the metrics, in points at `pointSize`. */
  metricUnit: number;
  pointSize: number;
  /** Blend factor of each intermediate weight between its two masters, per scale. */
  weights: Record<SymbolScaleName, ByWeight<number>>;
  /** Former names (SF Symbols renames) → current names. */
  aliases: Record<string, string>;
  /** Stem thickness per scale and weight, in points at `pointSize` (measured from `minus`). */
  thickness: Record<SymbolScaleName, ByWeight<number>>;
  /** `m`: small, medium, large. `d: 'mirror'`: directional (mirrored right-to-left). `g`: open glyph key. */
  symbols: Record<string, { m: MetricScale[]; d?: 'mirror'; g?: string }>;
  /**
   * Open glyphs on a 1000-unit grid over their bounds (y-down): commands, delta-coded coordinates, size, stem thickness,
   * even-odd fill, and `solid` for filled glyphs (which keep their own weight).
   */
  glyphs: Record<string, { c: string; r: string; w: number; h: number; stem: number; e?: 1; solid?: 1 }>;
}
/** Local only (apple-assets/sf-symbols.ts): Apple's outlines, in the same layout plus layers. */
export interface SFSymbolData {
  source: string;
  /** Quanta of outlines and of metrics, in points at `pointSize`. */
  unit: number;
  metricUnit: number;
  pointSize: number;
  weights: Record<SymbolScaleName, ByWeight<number>>;
  aliases: Record<string, string>;
  /** `s`: small, medium, large. `rtl`: a separate right-to-left drawing. `p`: from the private catalog. */
  symbols: Record<string, { s: OutlineScale[]; d?: 'mirror'; rtl?: OutlineScale[]; p?: 1 }>;
}

export interface SymbolLayer {
  /** SVG path data, in points, in the image's coordinate space (y-down, origin at its top left). */
  d: string;
  /** An eraser replaces what's beneath it with its own opacity (0 cuts a gap around an overlapping shape). */
  eraser: boolean;
  opacity: number;
  /** Open glyphs: stroke added (positive) or eroded (negative) to reach the real stem weight, in points. */
  weightAdjust?: number;
  evenOdd?: boolean;
  /** Drawn as an outline of this width instead of filled (the frame shown for a symbol with no open glyph). */
  stroke?: number;
}
export interface SymbolDrawing {
  /** UIImage.size in points. */
  width: number;
  height: number;
  /** UIImage.baselineOffsetFromBottom. */
  baseline: number;
  /** The outline's frame inside the image (alignmentRectInsets), y-down. */
  alignment: { x: number; y: number; width: number; height: number };
  layers: SymbolLayer[];
  /** Mirror horizontally (a directional symbol in a right-to-left layout). */
  mirrored: boolean;
  /** Apple's outline, or an open glyph fitted to its geometry. */
  source: 'apple' | 'open';
}

const geometry = metrics as SymbolMetricsData;
let outlines: SFSymbolData | null = null;

/** Draw Apple's outlines (apple-assets/sf-symbols.register.ts, extracted locally) instead of the open glyphs. */
export function registerSystemSymbolOutlines(data: SFSymbolData) { outlines = data; decoded.clear(); }
/** Whether symbols draw Apple's outlines (extracted on this machine) or the open glyphs. */
export const systemSymbolSource = (): 'apple' | 'open' => (outlines ? 'apple' : 'open');

const scaleIndex: Record<SymbolScaleName, number> = { small: 0, medium: 1, large: 2 };
const lighter = new Set<UIFontWeightName>(['ultraLight', 'thin', 'light']);

export function resolveSFSymbolName(name: string): string { return geometry.symbols[name] ? name : (geometry.aliases[name] ?? name); }
export function hasSFSymbol(name: string): boolean { return !!geometry.symbols[resolveSFSymbolName(name)]; }
export const sfSymbolNames = (): string[] => Object.keys(geometry.symbols);
export const sfSymbolSource = geometry.source;

const ints = (s: string | undefined) => (s ? s.split(',').map(Number) : []);
/** Regular masters (and open glyphs) are stored as deltas from the previous coordinate on the same axis. */
function undelta(s: string): number[] {
  const v = ints(s), prev = [0, 0];
  for (let i = 0; i < v.length; i++) { prev[i & 1] += v[i]; v[i] = prev[i & 1]; }
  return v;
}
const add = (a: number[], b: number[]) => a.map((v, i) => v + (b[i] ?? 0));

interface DecodedLayers { layers: { commands: string; reg: number[]; ul: number[]; blk: number[]; corr: ByWeight<number[]>; eraser: boolean; opacity: number }[] }
const decoded = new Map<string, DecodedLayers | { commands: string; points: number[] }>();
function decodeOutline(name: string, scale: SymbolScaleName, rtl: boolean): DecodedLayers | undefined {
  const key = `apple|${name}|${scale}|${rtl}`;
  const hit = decoded.get(key) as DecodedLayers | undefined;
  if (hit) return hit;
  const sym = outlines?.symbols[name];
  const s = (rtl && sym?.rtl ? sym.rtl : sym?.s)?.[scaleIndex[scale]];
  if (!s) return undefined;
  const d: DecodedLayers = {
    layers: s.l.map((l) => {
      const reg = undelta(l.r);
      const corr: ByWeight<number[]> = {};
      for (const [w, c] of Object.entries(l.x ?? {})) corr[w as UIFontWeightName] = ints(c);
      return { commands: l.c, reg, ul: add(reg, ints(l.u)), blk: add(reg, ints(l.b)), corr, eraser: l.e === 1, opacity: l.o ?? 1 };
    }),
  };
  decoded.set(key, d);
  return d;
}
function decodeGlyph(key: string): { commands: string; points: number[] } | undefined {
  const hit = decoded.get(`open|${key}`) as { commands: string; points: number[] } | undefined;
  if (hit) return hit;
  const g = geometry.glyphs[key];
  if (!g) return undefined;
  const d = { commands: g.c, points: undelta(g.r) };
  decoded.set(`open|${key}`, d);
  return d;
}

/** The values for a weight: a master, or a blend of two plus CoreUI's correction. */
function forWeight(reg: number[], ul: number[], blk: number[], corr: number[] | undefined, weight: UIFontWeightName, t: number): number[] {
  if (weight === 'regular') return reg;
  if (weight === 'ultraLight') return ul;
  if (weight === 'black') return blk;
  const [lo, hi] = lighter.has(weight) ? [ul, reg] : [reg, blk];
  return lo.map((v, i) => v + t * (hi[i] - v) + (corr?.[i] ?? 0));
}

const fmt = (n: number) => String(Math.round(n * 1000) / 1000);
const pixelRound = (v: number, s: number) => Math.round(v * s) / s;
const pixelCeil = (v: number, s: number) => Math.ceil(v * s - 1e-6) / s;

/** SVG path data from commands and absolute coordinates, mapped by `x → ox + x·k`, `y → oy + y·k`. */
function pathData(commands: string, p: number[], ox: number, oy: number, kx: number, ky = kx): string {
  let path = '', i = 0;
  const xy = () => { const s = `${fmt(ox + p[i] * kx)} ${fmt(oy + p[i + 1] * ky)}`; i += 2; return s; };
  for (const c of commands) {
    if (c === 'M' || c === 'L') path += `${c}${xy()}`;
    else if (c === 'Q') path += `Q${xy()} ${xy()}`;
    else if (c === 'C') path += `C${xy()} ${xy()} ${xy()}`;
    else path += 'Z';
  }
  return path;
}

/**
 * The symbol's drawing at a point size, weight and scale, on a display of `displayScale` (UIImage sizes round to its
 * pixels). Undefined for a name the kit has no geometry for.
 */
export function drawSFSymbol(name: string, pointSize: number, weight: UIFontWeightName, scale: SymbolScaleName,
  displayScale = 3, rtl = false): SymbolDrawing | undefined {
  const resolved = resolveSFSymbolName(name);
  const sym = geometry.symbols[resolved];
  if (!sym) return undefined;
  const t = geometry.weights[scale]?.[weight] ?? 0;
  const km = (pointSize / geometry.pointSize) * geometry.metricUnit;
  const ms = sym.m[scaleIndex[scale]];
  const [, , cbw, cbh, arx, ary, arw, arh, base] = forWeight(ms.m, add(ms.m, ms.mu), add(ms.m, ms.mb), ms.mc?.[weight], weight, t).map((v) => v * km);
  const inset = (v: number) => Math.max(0, pixelRound(v, displayScale));
  const left = inset(arx), bottom = inset(ary);
  const width = left + pixelCeil(arw, displayScale) + inset(cbw - arx - arw);
  const height = bottom + pixelCeil(arh, displayScale) + inset(cbh - ary - arh);
  // The outline sits at the bottom left of its pixel-rounded box (y-up), so its top is here, y-down:
  const ox = left, oy = height - bottom - arh;
  const real = outlines?.symbols[resolved];
  const separateRTL = rtl && !!real?.rtl;
  let layers: SymbolLayer[];
  let source: SymbolDrawing['source'] = 'apple';
  const apple = real ? decodeOutline(resolved, scale, separateRTL) : undefined;
  if (apple && outlines) {
    const k = (pointSize / outlines.pointSize) * outlines.unit;
    layers = apple.layers.map((l) => ({ d: pathData(l.commands, forWeight(l.reg, l.ul, l.blk, l.corr[weight], weight, t), ox, oy, k), eraser: l.eraser, opacity: l.opacity }));
  } else {
    source = 'open';
    layers = openLayers(sym.g, { x: ox, y: oy, width: arw, height: arh }, (geometry.thickness[scale]?.[weight] ?? 0) * pointSize / geometry.pointSize);
  }
  return {
    width, height,
    baseline: bottom + pixelRound(base, displayScale),
    alignment: { x: left, y: height - bottom - pixelCeil(arh, displayScale), width: pixelCeil(arw, displayScale), height: pixelCeil(arh, displayScale) },
    layers,
    mirrored: rtl && !separateRTL && sym.d === 'mirror',
    source,
  };
}

/**
 * An open glyph fitted to the real alignment rect: scaled uniformly and centred, then stroked out (or eroded) by the
 * difference between its stem and the real stem at this weight. The rect is first inset by half that difference, so the
 * adjusted ink fills the real frame. Filled glyphs keep their own weight.
 */
function openLayers(key: string | undefined, rect: { x: number; y: number; width: number; height: number }, stem: number): SymbolLayer[] {
  const g = key ? geometry.glyphs[key] : undefined;
  const glyph = key ? decodeGlyph(key) : undefined;
  if (!g || !glyph) {
    // No open glyph: a rounded frame of the real size and weight, so layout and weight still read correctly.
    const r = Math.min(rect.width, rect.height) / 4, h = stem / 2;
    const [x0, y0, x1, y1] = [rect.x + h, rect.y + h, rect.x + rect.width - h, rect.y + rect.height - h];
    const d = `M${fmt(x0 + r)} ${fmt(y0)}H${fmt(x1 - r)}Q${fmt(x1)} ${fmt(y0)} ${fmt(x1)} ${fmt(y0 + r)}V${fmt(y1 - r)}`
      + `Q${fmt(x1)} ${fmt(y1)} ${fmt(x1 - r)} ${fmt(y1)}H${fmt(x0 + r)}Q${fmt(x0)} ${fmt(y1)} ${fmt(x0)} ${fmt(y1 - r)}V${fmt(y0 + r)}`
      + `Q${fmt(x0)} ${fmt(y0)} ${fmt(x0 + r)} ${fmt(y0)}Z`;
    return [{ d, eraser: false, opacity: 1, stroke: stem }];
  }
  // Thinning stops at 40% of the glyph's stem, past which fine details (a controller's buttons) vanish; thickening at
  // 60%, past which narrow gaps close.
  const weightFor = (scale: number) => (g.solid ? 0 : Math.min(Math.max(stem - g.stem * scale, -0.4 * g.stem * scale), 0.6 * g.stem * scale));
  let s = Math.min(rect.width / g.w, rect.height / g.h);
  let adjust = weightFor(s);
  s = Math.max(1e-6, Math.min((rect.width - adjust) / g.w, (rect.height - adjust) / g.h));
  adjust = weightFor(s);
  const ox = rect.x + (rect.width - g.w * s) / 2, oy = rect.y + (rect.height - g.h * s) / 2;
  return [{ d: pathData(glyph.commands, glyph.points, ox, oy, s), eraser: false, opacity: 1, weightAdjust: adjust, evenOdd: g.e === 1 }];
}

let maskId = 0;
/** Inner SVG markup for a drawing, in a `0 0 width height` viewBox, filled with currentColor. */
export function symbolSVG(drawing: SymbolDrawing): string {
  let out = '';
  for (const l of drawing.layers) {
    const rule = l.evenOdd ? ' fill-rule="evenodd"' : '';
    if (l.stroke !== undefined) { out += `<path d="${l.d}" fill="none" stroke="currentColor" stroke-width="${fmt(l.stroke)}"/>`; continue; }
    if (l.eraser) {
      // Replace what's beneath the shape: mask it out of everything drawn so far, then paint it at its opacity.
      const id = `uikit-symbol-mask-${++maskId}`;
      out = `<mask id="${id}" maskUnits="userSpaceOnUse" x="-50%" y="-50%" width="200%" height="200%"><rect x="-100%" y="-100%" width="300%" height="300%" fill="#fff"/><path d="${l.d}" fill="#000"/></mask><g mask="url(#${id})">${out}</g>`;
      if (l.opacity > 0) out += `<path d="${l.d}" fill="currentColor"${l.opacity < 1 ? ` fill-opacity="${l.opacity}"` : ''}/>`;
      continue;
    }
    const a = l.weightAdjust ?? 0;
    if (a > 0.01) {
      // Open glyph lighter than the real weight: grow it by half the difference on each side. The grown rim is a stroke clipped
      // to the outside of the glyph, so each pixel paints once (fill and stroke overlapping would darken the rim of a
      // translucent tint such as tertiaryLabel); a vector clip, unlike a mask, stays sharp when the SVG is drawn to a canvas.
      const id = `uikit-symbol-rim-${++maskId}`;
      out += `<clipPath id="${id}"><path clip-rule="evenodd" d="M-1000 -1000H1000V1000H-1000Z${l.d}"/></clipPath><path d="${l.d}" fill="currentColor"${rule}/>`
        + `<path d="${l.d}" fill="none" stroke="currentColor" stroke-width="${fmt(a)}" stroke-linejoin="round" clip-path="url(#${id})"/>`;
    } else if (a < -0.01) {
      // Heavier than the real weight: erode it by masking off a band along its outline.
      const id = `uikit-symbol-mask-${++maskId}`;
      out += `<mask id="${id}" maskUnits="userSpaceOnUse" x="-50%" y="-50%" width="200%" height="200%"><path d="${l.d}" fill="#fff"${rule} stroke="#000" stroke-width="${fmt(-a)}" stroke-linejoin="round"/></mask><path d="${l.d}" fill="currentColor"${rule} mask="url(#${id})"/>`;
    } else {
      out += `<path d="${l.d}" fill="currentColor"${rule}${l.opacity < 1 ? ` fill-opacity="${l.opacity}"` : ''}/>`;
    }
  }
  return drawing.mirrored ? `<g transform="matrix(-1 0 0 1 ${fmt(drawing.width)} 0)">${out}</g>` : out;
}
