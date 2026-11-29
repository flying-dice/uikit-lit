/**
 * Verifies the UIBezierPath(roundedRect:cornerRadius:) port against CGPath elements dumped by
 * the UIKit probe. Paths are compared as geometry: both are sampled densely and the symmetric
 * Hausdorff distance must be ≤ 0.05 pt (UIKit orders a mirrored corner's elements differently).
 */
import generated from '../src/tokens/generated/metrics.js';
import { continuousRoundedRectPath } from '../src/foundation/continuous-corners.js';

type El = [string, ...number[]];
const g = generated as any;
const cases = (g.bezier ?? []) as { width: number; height: number; radius: number; elements: El[] }[];
const grid = (g.bezierGrid?.corners ?? []) as unknown[];
if (!cases.length) { console.log('no probe bezier data'); process.exit(0); }

const parse = (d: string): El[] => {
  const out: El[] = [];
  const re = /([MLCZ])([^MLCZ]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(d))) out.push([m[1], ...m[2].trim().split(/[\s,]+/).filter(Boolean).map(Number)] as El);
  return out;
};
function sample(els: El[], steps = 24): [number, number][] {
  const pts: [number, number][] = []; let cur: [number, number] = [0, 0]; let start: [number, number] = [0, 0];
  for (const [t, ...v] of els) {
    if (t === 'M') { cur = [v[0], v[1]]; start = cur; pts.push(cur); }
    else if (t === 'L' || t === 'Z') {
      const to: [number, number] = t === 'Z' ? start : [v[0], v[1]];
      for (let i = 1; i <= steps; i++) pts.push([cur[0] + (to[0] - cur[0]) * i / steps, cur[1] + (to[1] - cur[1]) * i / steps]);
      cur = to;
    } else if (t === 'C') {
      const [x1, y1, x2, y2, x, y] = v;
      for (let i = 1; i <= steps; i++) {
        const s = i / steps, u = 1 - s;
        pts.push([u * u * u * cur[0] + 3 * u * u * s * x1 + 3 * u * s * s * x2 + s * s * s * x, u * u * u * cur[1] + 3 * u * u * s * y1 + 3 * u * s * s * y2 + s * s * s * y]);
      }
      cur = [x, y];
    }
  }
  return pts;
}
const hausdorff = (a: [number, number][], b: [number, number][]) => {
  const d = (p: [number, number], set: [number, number][]) => Math.min(...set.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])));
  return Math.max(Math.max(...a.map((p) => d(p, b))), Math.max(...b.map((p) => d(p, a))));
};

let failures = 0;
for (const c of cases) {
  const ours = sample(parse(continuousRoundedRectPath(0, 0, c.width, c.height, c.radius)));
  const theirs = sample(c.elements);
  const err = hausdorff(ours, theirs);
  const ok = err <= 0.05;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${c.width}×${c.height} r=${c.radius}  hausdorff=${err.toFixed(4)} pt`);
}
console.log(`${cases.length - failures}/${cases.length} paths match UIKit (grid samples available: ${grid.length})`);
process.exit(failures ? 1 : 0);
