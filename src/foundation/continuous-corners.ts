/**
 * Port of +[UIBezierPath bezierPathWithRoundedRect:cornerRadius:] (iOS 7+), i.e. the
 * "continuous" corner curve CALayer.cornerCurve = .continuous draws.
 *
 * The control-point table is the published reverse-engineering of UIKit's path
 * (each corner = line → cubic → line → cubic → cubic, extent 1.52866483 × radius).
 * The probe dumps CGPath elements of real UIBezierPath(roundedRect:cornerRadius:)
 * instances for a grid of sizes/radii into `generated/metrics.json → bezier`, and
 * harness/compare.ts checks this function against them point by point.
 *
 * When the radius is too large for the continuous curve to fit (radius × 1.52866483 >
 * half the shorter side) UIKit falls back to circular arcs — capsules are true capsules.
 */

export const CONTINUOUS_EXTENT = 1.52866483;

const fmt = (n: number) => (Math.round(n * 1000) / 1000).toString();

/**
 * SVG path data (absolute coordinates) for a continuous rounded rect.
 * `corners` bits: 1 = top-left, 2 = top-right, 4 = bottom-right, 8 = bottom-left.
 */
export function continuousRoundedRectPath(x: number, y: number, w: number, h: number, radius: number, corners = 0b1111): string {
  if (w <= 0 || h <= 0) return '';
  const r = Math.max(0, radius);
  if (r === 0) return `M${fmt(x)} ${fmt(y)}H${fmt(x + w)}V${fmt(y + h)}H${fmt(x)}Z`;
  const half = Math.min(w, h) / 2;
  if (r * CONTINUOUS_EXTENT > half) return circularRoundedRectPath(x, y, w, h, Math.min(r, half), corners);

  const TL = (X: number, Y: number) => `${fmt(x + X * r)} ${fmt(y + Y * r)}`;
  const TR = (X: number, Y: number) => `${fmt(x + w - X * r)} ${fmt(y + Y * r)}`;
  const BR = (X: number, Y: number) => `${fmt(x + w - X * r)} ${fmt(y + h - Y * r)}`;
  const BL = (X: number, Y: number) => `${fmt(x + X * r)} ${fmt(y + h - Y * r)}`;
  const on = (bit: number) => (corners & bit) !== 0;
  const d: string[] = [];
  d.push(on(1) ? `M${TL(1.52866483, 0)}` : `M${fmt(x)} ${fmt(y)}`);
  if (on(2)) {
    d.push(`L${TR(1.52866471, 0)}`,
      `C${TR(1.08849323, 0)} ${TR(0.86840689, 0)} ${TR(0.66993427, 0.065496)}`,
      `L${TR(0.63149399, 0.074911)}`,
      `C${TR(0.37282392, 0.16905899)} ${TR(0.16906013, 0.37282401)} ${TR(0.07491176, 0.63149399)}`,
      `C${TR(0, 0.86840701)} ${TR(0, 1.08849299)} ${TR(0, 1.52866483)}`);
  } else d.push(`L${fmt(x + w)} ${fmt(y)}`);
  if (on(4)) {
    d.push(`L${BR(0, 1.52866471)}`,
      `C${BR(0, 1.08849323)} ${BR(0, 0.86840689)} ${BR(0.06549569, 0.66993493)}`,
      `L${BR(0.07491111, 0.63149399)}`,
      `C${BR(0.16905883, 0.37282392)} ${BR(0.37282392, 0.16905883)} ${BR(0.63149399, 0.07491111)}`,
      `C${BR(0.86840689, 0)} ${BR(1.08849323, 0)} ${BR(1.52866471, 0)}`);
  } else d.push(`L${fmt(x + w)} ${fmt(y + h)}`);
  if (on(8)) {
    d.push(`L${BL(1.52866483, 0)}`,
      `C${BL(1.08849299, 0)} ${BL(0.86840701, 0)} ${BL(0.66993397, 0.06549569)}`,
      `L${BL(0.63149399, 0.07491111)}`,
      `C${BL(0.37282401, 0.16905883)} ${BL(0.16905883, 0.37282392)} ${BL(0.07491111, 0.63149399)}`,
      `C${BL(0, 0.86840689)} ${BL(0, 1.08849323)} ${BL(0, 1.52866471)}`);
  } else d.push(`L${fmt(x)} ${fmt(y + h)}`);
  if (on(1)) {
    d.push(`L${TL(0, 1.52866483)}`,
      `C${TL(0, 1.08849299)} ${TL(0, 0.86840701)} ${TL(0.065496, 0.66993397)}`,
      `L${TL(0.074911, 0.63149399)}`,
      `C${TL(0.16905899, 0.37282401)} ${TL(0.37282401, 0.16905899)} ${TL(0.63149399, 0.074911)}`,
      `C${TL(0.86840701, 0)} ${TL(1.08849299, 0)} ${TL(1.52866483, 0)}`);
  }
  d.push('Z');
  return d.join('');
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
