/**
 * Shared by the symbol generators (extract.ts, refit-phosphor.ts): turns an open icon (Framework7, Phosphor or our own) into
 * the kit's glyph record, fitted to a real symbol's measured frame and stem.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import svgpath from 'svgpath';
import { openStem, openSymbolMap, ownGlyphs, type OpenGlyph } from './open-map.ts';

const root = fileURLToPath(new URL('../..', import.meta.url));
const f7Dir = join(root, 'node_modules/framework7-icons/svg');
const phDir = join(root, 'node_modules/@phosphor-icons/core/assets');
export function openGlyphFor(name: string): OpenGlyph | undefined {
  if (openSymbolMap[name]) return openSymbolMap[name];
  const icon = name.replace(/\./g, '_');
  return existsSync(join(f7Dir, `${icon}.svg`)) ? { set: 'f7', icon } : undefined;
}
export const glyphKey = (g: OpenGlyph) => `${g.set}:${g.icon}${g.set === 'phosphor' && g.fill ? '-fill' : ''}${g.set === 'f7' && g.repeat ? `*${g.repeat}` : ''}${g.weight ? `~w${g.weight}` : ''}${g.fit ? `~f${g.fit}` : ''}${g.shift ? `~s${g.shift}` : ''}${g.bodyFill ? `~l${g.bodyFill}` : ''}${g.stretch !== undefined ? `~x${g.stretch ? 1 : 0}` : ''}`;
type Seg = [string, ...number[]];
/** An open icon as one outline, in a 1000-unit grid over its bounds (y-down), with its stem thickness in that grid. */
export function loadGlyph(g: OpenGlyph, frame?: { width: number; height: number; stem: number }) {
  const file = g.set === 'f7' ? join(f7Dir, `${g.icon}.svg`) : join(phDir, g.fill ? 'fill' : 'regular', `${g.icon}${g.fill ? '-fill' : ''}.svg`);
  const svg = g.set === 'own' ? `<svg><path d="${ownGlyphs[g.icon]}"/></svg>` : readFileSync(file, 'utf8');
  if (/<(rect|circle|ellipse|line|polyline|polygon)\b/.test(svg)) console.warn(`  ${relative(root, file)}: shapes other than <path> are ignored`);
  const segs: Seg[] = [];
  for (const [, d] of svg.matchAll(/<path\b[^>]*?\sd="([^"]+)"/g)) {
    let x = 0, y = 0, sx = 0, sy = 0;
    for (const seg of (svgpath(d).abs().unarc().unshort() as unknown as { segments: Seg[] }).segments) {
      const [c, ...v] = seg;
      if (c === 'M') { [x, y] = v; sx = x; sy = y; segs.push(['M', x, y]); }
      else if (c === 'L') { [x, y] = v; segs.push(['L', x, y]); }
      else if (c === 'H') { x = v[0]; segs.push(['L', x, y]); }
      else if (c === 'V') { y = v[0]; segs.push(['L', x, y]); }
      else if (c === 'C') { segs.push(['C', ...v]); x = v[4]; y = v[5]; }
      else if (c === 'Q') { segs.push(['Q', ...v]); x = v[2]; y = v[3]; }
      else if (c === 'Z' || c === 'z') { segs.push(['Z']); x = sx; y = sy; }
    }
  }
  // Bounds, sampling curves.
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, px = 0, py = 0;
  const see = (a: number, b: number) => { minX = Math.min(minX, a); maxX = Math.max(maxX, a); minY = Math.min(minY, b); maxY = Math.max(maxY, b); };
  for (const [c, ...v] of segs) {
    if (c === 'M' || c === 'L') { see(v[0], v[1]); [px, py] = v; }
    else if (c === 'C' || c === 'Q') {
      for (let i = 1; i <= 16; i++) {
        const t = i / 16, u = 1 - t;
        const [bx, by] = c === 'C'
          ? [u * u * u * px + 3 * u * u * t * v[0] + 3 * u * t * t * v[2] + t * t * t * v[4], u * u * u * py + 3 * u * u * t * v[1] + 3 * u * t * t * v[3] + t * t * t * v[5]]
          : [u * u * px + 2 * u * t * v[0] + t * t * v[2], u * u * py + 2 * u * t * v[1] + t * t * v[3]];
        see(bx, by);
      }
      [px, py] = v.slice(-2);
    }
  }
  const stemUnits = measureStem(segs, /fill-rule="evenodd"/.test(svg));
  // SF's priority marks: the open mark repeated, as wide apart as SF spaces them (about one mark width).
  const repeat = g.set === 'f7' ? g.repeat ?? 1 : 1;
  // With the real frame the marks are spaced so the group has the rect's aspect (SF's exclamationmark.3 is 2.4:1), else 1.9 mark widths.
  const step = repeat > 1 && frame ? Math.max((maxX - minX) * 1.2, ((maxY - minY) * (frame.width / frame.height) - (maxX - minX)) / (repeat - 1)) : (maxX - minX) * 1.9;
  const all: Seg[] = [];
  for (let r = 0; r < repeat; r++) for (const [c, ...v] of segs) all.push([c, ...v.map((n, i) => (i % 2 === 0 ? n + r * step : n))] as Seg);
  maxX += (repeat - 1) * step;
  const k = 1000 / Math.max(maxX - minX, maxY - minY);
  // `stretch`: SF's ink fills its alignment rect, so a drawing of another aspect (Framework7's bookmark is 0.73, SF's 0.61) has
  // its height stretched to the rect's aspect and the kit's fit then fills the rect on both axes. Opt-in: stretching also
  // thins horizontal strokes, which blurs fine drawings such as the globe.
  const aspect = (maxX - minX) / (maxY - minY), rectAspect = frame ? frame.width / frame.height : aspect;
  const sy = frame && g.stretch && repeat === 1 ? aspect / rectAspect : 1;
  // `fit`: the real symbol's ink sits inside its alignment rect by this fraction, so the open drawing is padded (its box
  // grows, its strokes stay) and the kit's fit to the rect then scales the ink down to match.
  const fit = g.fit ?? 1, padX = ((maxX - minX) * k * (1 / fit - 1)) / 2, padY = ((maxY - minY) * k * sy * (1 / fit - 1)) / 2;
  // `shift`: the real ink sits off the centre of its rect by this fraction of the rect (+y down): pad one side more.
  const [shiftX, shiftY] = g.shift ?? [0, 0];
  const offX = shiftX * ((maxX - minX) * k + 2 * padX), offY = shiftY * ((maxY - minY) * k * sy + 2 * padY);
  const isSolid = g.set === 'f7' ? /_fill$/.test(g.icon) : g.set === 'own' ? true : !!g.fill;
  let commands = '';
  const coords: number[] = [];
  for (const [c, ...v] of all) { commands += c; v.forEach((n, i) => coords.push(Math.round((n - (i % 2 === 0 ? minX : minY)) * k * (i % 2 === 0 ? 1 : sy) + (i % 2 === 0 ? padX + offX : padY + offY)))); }
  const prev = [0, 0];
  const delta = coords.map((n, i) => { const d = n - prev[i % 2]; prev[i % 2] = n; return d; });
  const W = (maxX - minX) * k + 2 * padX, H = (maxY - minY) * k * sy + 2 * padY;
  let stem = stemFor(g, stemUnits, isSolid) * k;
  // `weight`: the real symbol's strokes are this fraction of its weight's stem (SF's archivebox: about 0.74). The kit
  // thickens or erodes a glyph by (real stem - glyph stem) x scale, so a glyph stem larger by (1 - weight) x the real stem
  // (in glyph units) leaves the strokes that much thinner. `frame` is the symbol's alignment rect and stem at 100 pt.
  if (g.weight && frame && !isSolid) stem += (1 - g.weight) * (frame.stem / Math.min(frame.width / W, frame.height / H));
  return {
    c: commands, r: delta.join(','), w: Math.round(W), h: Math.round(H),
    ...(g.bodyFill ? { f: g.bodyFill } : {}),
    stem: Math.round(stem * 10) / 10, ...(/fill-rule="evenodd"/.test(svg) ? { e: 1 } : {}),
    // Filled glyphs keep their weight: stroking one out would close its knockouts (a clock's hands, a checkmark).
    ...(isSolid ? { solid: 1 } : {}),
  };
}

/**
 * The stroke thickness a glyph was drawn with, in its own units: its outline is filled onto a grid, and twice the median
 * distance-to-edge along the ridge of that distance field (the stroke's centre line) is the thickness. A ring, a bar, a
 * chevron measure true; the set's own `minus` bar is not a safe stand-in (Framework7's `line.3.horizontal` bars are 3.5
 * units, its `minus` 4.2).
 */
function measureStem(segs: Seg[], evenOdd: boolean): number | undefined {
  const polys: Array<Array<[number, number]>> = [];
  let cur: Array<[number, number]> = [], px = 0, py = 0;
  const close = () => { if (cur.length > 2) polys.push(cur); cur = []; };
  for (const [c, ...v] of segs) {
    if (c === 'M') { close(); [px, py] = v; cur = [[px, py]]; }
    else if (c === 'L') { [px, py] = v; cur.push([px, py]); }
    else if (c === 'C' || c === 'Q') {
      for (let i = 1; i <= 24; i++) {
        const t = i / 24, u = 1 - t;
        cur.push(c === 'C'
          ? [u * u * u * px + 3 * u * u * t * v[0] + 3 * u * t * t * v[2] + t * t * t * v[4], u * u * u * py + 3 * u * u * t * v[1] + 3 * u * t * t * v[3] + t * t * t * v[5]]
          : [u * u * px + 2 * u * t * v[0] + t * t * v[2], u * u * py + 2 * u * t * v[1] + t * t * v[3]]);
      }
      [px, py] = v.slice(-2);
    } else if (c === 'Z') { close(); }
  }
  close();
  if (!polys.length) return undefined;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const poly of polys) for (const [x, y] of poly) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const N = 1000, cell = Math.max(maxX - minX, maxY - minY) / N;
  const W = Math.ceil((maxX - minX) / cell) + 2, H = Math.ceil((maxY - minY) / cell) + 2;
  const inside = new Uint8Array(W * H);
  for (let r = 0; r < H; r++) {
    const y = minY + (r - 0.5) * cell;
    const xs: Array<[number, number]> = [];
    for (const poly of polys) for (let i = 0; i < poly.length; i++) {
      const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length];
      if ((y0 <= y) !== (y1 <= y)) xs.push([x0 + ((y - y0) / (y1 - y0)) * (x1 - x0), y1 > y0 ? 1 : -1]);
    }
    xs.sort((a, b) => a[0] - b[0]);
    let wind = 0;
    for (let i = 0; i < xs.length - 1; i++) {
      wind += xs[i][1];
      if (!(evenOdd ? (i + 1) % 2 === 1 : wind !== 0)) continue;
      for (let c = Math.ceil((xs[i][0] - minX) / cell + 0.5); c < (xs[i + 1][0] - minX) / cell + 0.5; c++) if (c >= 0 && c < W) inside[r * W + c] = 1;
    }
  }
  // Squared distance to the nearest outside cell (Felzenszwalb & Huttenlocher), one axis at a time.
  const INF = 1e12, d = new Float64Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = inside[i] ? INF : 0;
  const pass = (n: number, get: (i: number) => number, put: (i: number, v: number) => void) => {
    const v = new Int32Array(n), z = new Float64Array(n + 1);
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) {
      let sIdx: number;
      for (;;) { sIdx = ((get(q) + q * q) - (get(v[k]) + v[k] * v[k])) / (2 * q - 2 * v[k]); if (sIdx <= z[k] && k > 0) k--; else break; }
      k++; v[k] = q; z[k] = sIdx; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; put(q, (q - v[k]) ** 2 + get(v[k])); }
  };
  const tmp = new Float64Array(W * H);
  for (let c = 0; c < W; c++) pass(H, (i) => d[i * W + c], (i, val) => { tmp[i * W + c] = val; });
  for (let r = 0; r < H; r++) pass(W, (i) => tmp[r * W + i], (i, val) => { d[r * W + i] = val; });
  const ridge: number[] = [];
  for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) {
    const v = d[r * W + c];
    if (v <= 0) continue;
    let top = true;
    for (let dr = -1; dr <= 1 && top; dr++) for (let dc = -1; dc <= 1; dc++) if (d[(r + dr) * W + c + dc] > v) { top = false; break; }
    if (top) ridge.push(Math.sqrt(v));
  }
  if (ridge.length < 8) return undefined;
  ridge.sort((a, b) => a - b);
  return (2 * ridge[Math.floor(ridge.length / 2)] - 1) * cell; // the edge lies half a cell inside the first outside cell centre
}

/**
 * The thickness the kit matches to the real symbol's weight, in the drawing's units: the set's regular stem (its `minus`
 * bar) by default, which UIKit's strokes sit close to for most symbols (strokes measured to the pixel at the symbol's
 * own weight were thinner than `minus` for magnifyingglass and gear, and a measured stem thickened them past UIKit's).
 * `stem: 'measured'` uses the stem measured from the drawing instead (line.3.horizontal, whose Framework7 bars are thinner
 * than its `minus`), and any `weight` does too, since it is relative to the true stroke.
 */
export function stemFor(g: OpenGlyph, measured: number | undefined, solid: boolean): number {
  const nominal = openStem[g.set];
  if (typeof g.stem === 'number') return g.stem;
  if (solid || !measured || !(g.stem === 'measured' || g.weight)) return nominal;
  return measured >= nominal * 0.75 && measured <= nominal * 1.15 ? measured : nominal;
}

