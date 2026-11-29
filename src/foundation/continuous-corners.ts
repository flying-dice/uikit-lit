/**
 * Port of +[UIBezierPath bezierPathWithRoundedRect:cornerRadius:] (iOS 7+), i.e. the
 * "continuous" corner curve CALayer.cornerCurve = .continuous draws.
 *
 * Control points start from the published reverse-engineering of UIKit's path (each corner =
 * line → cubic → line → cubic → cubic, extent 1.52866483 × radius), corrected against the
 * probe: in iOS 18 the first cubic ends exactly where the following (degenerate) line ends.
 * The probe dumps CGPath elements of real UIBezierPath(roundedRect:cornerRadius:)
 * instances for a grid of sizes/radii into `generated/metrics.json → bezier`, and
 * harness/compare.ts checks this function against them point by point.
 *
 * When the radius is too large for the continuous curve to fit (radius × 1.52866483 >
 * half a side) UIKit morphs the curve (probe data: it does NOT fall back to circular arcs);
 * that regime is interpolated from the probe's bezier grid, circular arcs being the fallback
 * only when no probe data is available.
 */
import generatedMetrics from '../tokens/generated/metrics.js';

export const CONTINUOUS_EXTENT = 1.52866483;

const fmt = (n: number) => (Math.round(n * 1000) / 1000).toString();

/**
 * When the continuous curve does not fit (half-side / radius < 1.52866483 on either axis) UIKit
 * morphs the corner toward a circular arc with a formula that is not public. The probe samples
 * UIBezierPath over a (kx, ky) grid; corners in that regime are bilinearly interpolated from it.
 * Each grid corner is the top-right corner as [L, C, L, C, C] with points relative to the
 * (maxX, minY) vertex in units of r: X measured leftwards, Y downwards.
 */
type El = (string | number)[];
type GridEntry = { kx: number; ky: number; tr: El[]; br: El[]; bl: El[]; tl: El[] };
const grid = (generatedMetrics as { bezierGrid?: { ks: number[]; corners: GridEntry[] } }).bezierGrid;
type Corner = 'tr' | 'br' | 'bl' | 'tl';

/** Bilinear interpolation of all four corners at (kx, ky) with ky ≤ kx (the grid's half). */
function interpolate(kx: number, ky: number): Record<Corner, El[]> | null {
  if (!grid?.corners?.length || !('tr' in grid.corners[0])) return null;
  const ks = grid.ks;
  const clamp = (k: number) => Math.min(ks[ks.length - 1], Math.max(ks[0], k));
  const a = clamp(kx); const b = Math.min(clamp(ky), a);
  const idx = (k: number) => { let i = 0; while (i < ks.length - 2 && ks[i + 1] < k) i++; return i; };
  const i = idx(a); const j = idx(b);
  const get = (x: number, y: number) => grid.corners.find((c) => Math.abs(c.kx - x) < 1e-6 && Math.abs(c.ky - Math.min(y, x)) < 1e-6);
  const kx0 = ks[i], kx1 = ks[i + 1], ky0 = ks[j], ky1 = ks[j + 1] ?? ks[j];
  const c00 = get(kx0, ky0), c10 = get(kx1, ky0), c01 = get(kx0, ky1), c11 = get(kx1, ky1);
  const base = c00 ?? c10 ?? c01 ?? c11;
  if (!base) return null;
  const tx = kx1 > kx0 ? (a - kx0) / (kx1 - kx0) : 0;
  const ty = ky1 > ky0 ? (b - ky0) / (ky1 - ky0) : 0;
  const out = {} as Record<Corner, El[]>;
  for (const k of ['tr', 'br', 'bl', 'tl'] as Corner[]) {
    const src = (c: GridEntry | undefined) => (c ?? base)[k];
    out[k] = base[k].map((el, ei) => [el[0], ...el.slice(1).map((_, vi) => {
      const v = (c: GridEntry | undefined) => Number(src(c)[ei][vi + 1]);
      return (v(c00) * (1 - tx) + v(c10) * tx) * (1 - ty) + (v(c01) * (1 - tx) + v(c11) * tx) * ty;
    })]);
  }
  return out;
}

/** Natural reversal of a corner's element list (geometry preserved; element types may reorder). */
function reverseCorner(els: El[]): El[] {
  // Flatten to a polyline of segments starting at the first element's point.
  const start = els[0].slice(1) as number[];
  type Seg = { t: string; pts: number[][] };
  const segs: Seg[] = []; let cur = start;
  for (const el of els.slice(1)) {
    const v = el.slice(1) as number[];
    const pts: number[][] = []; for (let q = 0; q < v.length; q += 2) pts.push([v[q], v[q + 1]]);
    segs.push({ t: String(el[0]), pts: [cur, ...pts] }); cur = pts[pts.length - 1];
  }
  const out: El[] = [['L', ...cur]];
  for (const sg of segs.reverse()) {
    const p = [...sg.pts].reverse();
    out.push([sg.t, ...p.slice(1).flat()]);
  }
  return out;
}

const transpose = (els: El[]): El[] => els.map((e) => [e[0], ...(() => { const v = e.slice(1) as number[]; const o: number[] = []; for (let q = 0; q < v.length; q += 2) o.push(v[q + 1], v[q]); return o; })()]);

/** The four corners for a w×h rect at radius r, from the probe grid (wide rects directly; tall rects by transposition). */
function gridCorners(w: number, h: number, r: number): Record<Corner, El[]> | null {
  const kx = w / 2 / r; const ky = h / 2 / r;
  if (ky <= kx) return interpolate(kx, ky);
  // Tall: transpose of the wide rect (h × w). Its TR ↔ wide BL, BR ↔ BR, BL ↔ TR, TL ↔ TL, each traversed in reverse.
  const wide = interpolate(ky, kx);
  if (!wide) return null;
  return { tr: reverseCorner(transpose(wide.bl)), br: reverseCorner(transpose(wide.br)), bl: reverseCorner(transpose(wide.tr)), tl: reverseCorner(transpose(wide.tl)) };
}

/**
 * SVG path data (absolute coordinates) for a continuous rounded rect.
 * `corners` bits: 1 = top-left, 2 = top-right, 4 = bottom-right, 8 = bottom-left.
 */
export function continuousRoundedRectPath(x: number, y: number, w: number, h: number, radius: number, corners = 0b1111): string {
  if (w <= 0 || h <= 0) return '';
  const r = Math.max(0, radius);
  if (r === 0) return `M${fmt(x)} ${fmt(y)}H${fmt(x + w)}V${fmt(y + h)}H${fmt(x)}Z`;
  const half = Math.min(w, h) / 2;
  if (r * CONTINUOUS_EXTENT > half) {
    const rr = Math.min(r, half);
    const cs = gridCorners(w, h, rr);
    if (!cs) return circularRoundedRectPath(x, y, w, h, rr, corners);
    return gridPath(x, y, w, h, rr, cs, corners);
  }

  const TL = (X: number, Y: number) => `${fmt(x + X * r)} ${fmt(y + Y * r)}`;
  const TR = (X: number, Y: number) => `${fmt(x + w - X * r)} ${fmt(y + Y * r)}`;
  const BR = (X: number, Y: number) => `${fmt(x + w - X * r)} ${fmt(y + h - Y * r)}`;
  const BL = (X: number, Y: number) => `${fmt(x + X * r)} ${fmt(y + h - Y * r)}`;
  const on = (bit: number) => (corners & bit) !== 0;
  const d: string[] = [];
  d.push(on(1) ? `M${TL(1.52866483, 0)}` : `M${fmt(x)} ${fmt(y)}`);
  if (on(2)) {
    d.push(`L${TR(1.52866471, 0)}`,
      `C${TR(1.08849323, 0)} ${TR(0.86840689, 0)} ${TR(0.63149399, 0.074911)}`,
      `L${TR(0.63149399, 0.074911)}`,
      `C${TR(0.37282392, 0.16905899)} ${TR(0.16906013, 0.37282401)} ${TR(0.07491176, 0.63149399)}`,
      `C${TR(0, 0.86840701)} ${TR(0, 1.08849299)} ${TR(0, 1.52866483)}`);
  } else d.push(`L${fmt(x + w)} ${fmt(y)}`);
  if (on(4)) {
    d.push(`L${BR(0, 1.52866471)}`,
      `C${BR(0, 1.08849323)} ${BR(0, 0.86840689)} ${BR(0.07491111, 0.63149399)}`,
      `L${BR(0.07491111, 0.63149399)}`,
      `C${BR(0.16905883, 0.37282392)} ${BR(0.37282392, 0.16905883)} ${BR(0.63149399, 0.07491111)}`,
      `C${BR(0.86840689, 0)} ${BR(1.08849323, 0)} ${BR(1.52866471, 0)}`);
  } else d.push(`L${fmt(x + w)} ${fmt(y + h)}`);
  if (on(8)) {
    d.push(`L${BL(1.52866483, 0)}`,
      `C${BL(1.08849299, 0)} ${BL(0.86840701, 0)} ${BL(0.63149399, 0.07491111)}`,
      `L${BL(0.63149399, 0.07491111)}`,
      `C${BL(0.37282401, 0.16905883)} ${BL(0.16905883, 0.37282392)} ${BL(0.07491111, 0.63149399)}`,
      `C${BL(0, 0.86840689)} ${BL(0, 1.08849323)} ${BL(0, 1.52866471)}`);
  } else d.push(`L${fmt(x)} ${fmt(y + h)}`);
  if (on(1)) {
    d.push(`L${TL(0, 1.52866483)}`,
      `C${TL(0, 1.08849299)} ${TL(0, 0.86840701)} ${TL(0.074911, 0.63149399)}`,
      `L${TL(0.074911, 0.63149399)}`,
      `C${TL(0.16905899, 0.37282401)} ${TL(0.37282401, 0.16905899)} ${TL(0.63149399, 0.074911)}`,
      `C${TL(0.86840701, 0)} ${TL(1.08849299, 0)} ${TL(1.52866483, 0)}`);
  }
  d.push('Z');
  return d.join('');
}

/** Assemble a path from four per-corner element lists (each in its corner's local frame). */
function gridPath(x: number, y: number, w: number, h: number, r: number, cs: Record<Corner, El[]>, corners: number): string {
  const frames: Record<Corner, (X: number, Y: number) => string> = {
    tr: (X, Y) => `${fmt(x + w - X * r)} ${fmt(y + Y * r)}`,
    br: (X, Y) => `${fmt(x + w - X * r)} ${fmt(y + h - Y * r)}`,
    bl: (X, Y) => `${fmt(x + X * r)} ${fmt(y + h - Y * r)}`,
    tl: (X, Y) => `${fmt(x + X * r)} ${fmt(y + Y * r)}`,
  };
  const emit = (k: Corner) => cs[k].map((e) => {
    const v = e.slice(1) as number[]; const pts: string[] = [];
    for (let q = 0; q < v.length; q += 2) pts.push(frames[k](v[q], v[q + 1]));
    return `${e[0]}${pts.join(' ')}`;
  }).join('');
  const on = (bit: number) => (corners & bit) !== 0;
  // UIKit moves to TOP_LEFT(1.52866483, 0) even when the corner is clamped, and in the
  // clamped regime the TL curve ends short of that point, so close it with a line.
  const start = on(1) ? frames.tl(1.52866483, 0) : `${fmt(x)} ${fmt(y)}`;
  let d = `M${start}`;
  d += on(2) ? emit('tr') : `L${fmt(x + w)} ${fmt(y)}`;
  d += on(4) ? emit('br') : `L${fmt(x + w)} ${fmt(y + h)}`;
  d += on(8) ? emit('bl') : `L${fmt(x)} ${fmt(y + h)}`;
  d += on(1) ? `${emit('tl')}L${start}` : '';
  return `${d}Z`;
}

export function circularRoundedRectPath(x: number, y: number, w: number, h: number, r: number, corners = 0b1111): string {
  const [tl, tr, br, bl] = [corners & 1, corners & 2, corners & 4, corners & 8].map((c) => (c ? r : 0));
  return [
    `M${fmt(x + tl)} ${fmt(y)}`,
    `H${fmt(x + w - tr)}`, tr ? `A${fmt(tr)} ${fmt(tr)} 0 0 1 ${fmt(x + w)} ${fmt(y + tr)}` : '',
    `V${fmt(y + h - br)}`, br ? `A${fmt(br)} ${fmt(br)} 0 0 1 ${fmt(x + w - br)} ${fmt(y + h)}` : '',
    `H${fmt(x + bl)}`, bl ? `A${fmt(bl)} ${fmt(bl)} 0 0 1 ${fmt(x)} ${fmt(y + h - bl)}` : '',
    `V${fmt(y + tl)}`, tl ? `A${fmt(tl)} ${fmt(tl)} 0 0 1 ${fmt(x + tl)} ${fmt(y)}` : '',
    'Z',
  ].join('');
}

/** CACornerMask bits (kCALayerMinXMinYCorner = 1, MaxXMinY = 2, MinXMaxY = 4, MaxXMaxY = 8) → our TL,TR,BR,BL bits. */
export function cornerMaskToBits(mask: number): number {
  let bits = 0;
  if (mask & 1) bits |= 1; // minX minY → top-left
  if (mask & 2) bits |= 2; // maxX minY → top-right
  if (mask & 8) bits |= 4; // maxX maxY → bottom-right
  if (mask & 4) bits |= 8; // minX maxY → bottom-left
  return bits;
}

/**
 * Keeps `clip-path: path(...)` on `target` in sync with its size.
 * Equivalent to setting layer.cornerRadius + cornerCurve + masksToBounds.
 */
export class ContinuousCorners {
  private ro: ResizeObserver | null = null;
  private w = 0;
  private h = 0;
  constructor(
    private target: HTMLElement,
    public radius: number | 'capsule',
    public curve: 'continuous' | 'circular' = 'continuous',
    public corners = 0b1111,
  ) {}

  attach() {
    if (this.ro || typeof ResizeObserver === 'undefined') return;
    this.ro = new ResizeObserver((entries) => {
      const box = entries[0].borderBoxSize?.[0];
      this.w = box ? box.inlineSize : this.target.offsetWidth;
      this.h = box ? box.blockSize : this.target.offsetHeight;
      this.apply();
    });
    this.ro.observe(this.target);
  }

  detach() { this.ro?.disconnect(); this.ro = null; }

  update(radius: number | 'capsule', curve: 'continuous' | 'circular' = this.curve, corners = this.corners) {
    this.radius = radius; this.curve = curve; this.corners = corners;
    this.apply();
  }

  apply() {
    const { w, h } = this;
    if (!w || !h) return;
    const r = this.radius === 'capsule' ? Math.min(w, h) / 2 : this.radius;
    const d = this.curve === 'continuous'
      ? continuousRoundedRectPath(0, 0, w, h, r, this.corners)
      : circularRoundedRectPath(0, 0, w, h, Math.min(r, Math.min(w, h) / 2), this.corners);
    this.target.style.clipPath = `path('${d}')`;
  }
}
