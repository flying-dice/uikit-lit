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
type GridCorner = { kx: number; ky: number; corner: (string | number)[][] };
const grid = (generatedMetrics as { bezierGrid?: { ks: number[]; corners: GridCorner[] } }).bezierGrid;

function gridCorner(kx: number, ky: number): number[][] | null {
  if (!grid) return null;
  const ks = grid.ks;
  const clampK = (k: number) => Math.min(ks[ks.length - 1], Math.max(ks[0], k));
  let a = clampK(kx); let b = clampK(ky);
  const swap = b > a;
  if (swap) [a, b] = [b, a];
  const idx = (k: number) => { let i = 0; while (i < ks.length - 2 && ks[i + 1] < k) i++; return i; };
  const i = idx(a); const j = idx(b);
  const get = (x: number, y: number) => grid.corners.find((c) => Math.abs(c.kx - x) < 1e-6 && Math.abs(c.ky - y) < 1e-6);
  const kx0 = ks[i], kx1 = ks[i + 1], ky0 = ks[j], ky1 = ks[Math.min(j + 1, ks.length - 1)];
  const tx = (a - kx0) / (kx1 - kx0 || 1); const ty = (b - ky0) / (ky1 - ky0 || 1);
  const c00 = get(kx0, ky0), c10 = get(kx1, ky0), c01 = get(kx0, Math.min(ky1, kx0)), c11 = get(kx1, Math.min(ky1, kx1));
  const base = [c00, c10, c01, c11].find(Boolean);
  if (!base) return null;
  const pts = (c: GridCorner | undefined) => (c ?? base).corner.slice(0, 5).map((e) => e.slice(1) as number[]);
  const p00 = pts(c00), p10 = pts(c10), p01 = pts(c01), p11 = pts(c11);
  const out = p00.map((el, ei) => el.map((_, vi) => {
    const v0 = p00[ei][vi] * (1 - tx) + p10[ei][vi] * tx;
    const v1 = p01[ei][vi] * (1 - tx) + p11[ei][vi] * tx;
    return v0 * (1 - ty) + v1 * ty;
  }));
  // Swapping axes mirrors the corner across its diagonal and reverses traversal.
  if (!swap) return out;
  const flat: [number, number][] = [];
  out.forEach((el) => { for (let k = 0; k < el.length; k += 2) flat.push([el[k + 1], el[k]]); });
  // Original sequence: L p0 | C c1 c2 p1 | L p2 | C c3 c4 p3 | C c5 c6 p4 ; reversed traversal from p4 back to p0.
  const [p0, c1, c2, p1, p2, c3, c4, p3, c5, c6, p4] = flat;
  void p4;
  return [[...p4], [...c6, ...c5, ...p3], [...p2], [...c4, ...c3, ...p1], [...c2, ...c1, ...p0]] as number[][];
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
    const tr = gridCorner(w / 2 / rr, h / 2 / rr);
    if (!tr) return circularRoundedRectPath(x, y, w, h, rr, corners);
    return gridPath(x, y, w, h, rr, tr, corners);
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

/** Assemble a full path from an interpolated top-right corner (applied to all four corners by symmetry). */
function gridPath(x: number, y: number, w: number, h: number, r: number, tr: number[][], corners: number): string {
  // Top-right corner traverses along the top edge then down; mirror for the others.
  const map = (sx: number, sy: number, ox: number, oy: number, swapXY: boolean) => (X: number, Y: number) => {
    const [u, v] = swapXY ? [Y, X] : [X, Y];
    return `${fmt(ox + sx * u * r)} ${fmt(oy + sy * v * r)}`;
  };
  // For BR/TL we need the corner traversed in the opposite axis order: reuse the TR data with axes swapped.
  const trF = map(-1, 1, x + w, y, false);   // top-right: X leftwards from maxX, Y down from minY
  const brF = map(-1, -1, x + w, y + h, false); // bottom-right: point reflection of TR across the horizontal axis, traversed in reverse
  const blF = map(1, -1, x, y + h, false);  // bottom-left: enters along bottom edge
  const tlF = map(1, 1, x, y, false);        // top-left: mirror of TR across the vertical axis, traversed in reverse
  const seg = (f: (X: number, Y: number) => string, el: number[][], reverse: boolean) => {
    // el = [ [p0], [c1 c2 p1], [p2], [c3 c4 p3], [c5 c6 p4] ] for the canonical TR traversal.
    const flat: [number, number][] = [];
    el.forEach((e) => { for (let k = 0; k < e.length; k += 2) flat.push([e[k], e[k + 1]]); });
    let [p0, c1, c2, p1, p2, c3, c4, p3, c5, c6, p4] = flat;
    if (reverse) [p0, c1, c2, p1, p2, c3, c4, p3, c5, c6, p4] = [p4, c6, c5, p3, p2, c4, c3, p1, c2, c1, p0];
    const P = (p: [number, number]) => f(p[0], p[1]);
    return `L${P(p0)}C${P(c1)} ${P(c2)} ${P(p1)}L${P(p2)}C${P(c3)} ${P(c4)} ${P(p3)}C${P(c5)} ${P(c6)} ${P(p4)}`;
  };
  const on = (bit: number) => (corners & bit) !== 0;
  let d = `M${fmt(on(1) ? x + tr[0][0] * r : x)} ${fmt(y)}`;
  d += on(2) ? seg(trF, tr, false) : `L${fmt(x + w)} ${fmt(y)}`;
  d += on(4) ? seg(brF, tr, true) : `L${fmt(x + w)} ${fmt(y + h)}`;
  d += on(8) ? seg(blF, tr, false) : `L${fmt(x)} ${fmt(y + h)}`;
  d += on(1) ? seg(tlF, tr, true) : '';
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
