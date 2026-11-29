/**
 * Verifies the UIBezierPath(roundedRect:cornerRadius:) port against CGPath elements dumped by
 * the UIKit probe (generated/metrics.ts → bezier). Fails if any point differs by > 0.01 pt.
 */
import generated from '../src/tokens/generated/metrics.js';
import { continuousRoundedRectPath } from '../src/foundation/continuous-corners.js';

type El = [string, ...number[]];
const cases = (generated as any).bezier as { width: number; height: number; radius: number; elements: El[] }[];
if (!cases?.length) { console.log('no probe bezier data'); process.exit(0); }

const parse = (d: string) => {
  const out: El[] = [];
  const re = /([MLCQAHVZ])([^MLCQAHVZ]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(d))) out.push([m[1], ...m[2].trim().split(/[\s,]+/).filter(Boolean).map(Number)] as El);
  return out;
};

let failures = 0;
for (const c of cases) {
  // UIKit closes with an explicit line to the start point; ours closes with Z — normalise both.
  const ours = parse(continuousRoundedRectPath(0, 0, c.width, c.height, c.radius)).filter((e) => e[0] !== 'Z');
  const theirs = c.elements.filter((e, i, a) => !(i === a.length - 1 && e[0] === 'L' && e[1] === a[0][1] && e[2] === a[0][2]));
  const ptsOurs = ours.flatMap((e) => e.slice(1) as number[]);
  const ptsTheirs = theirs.flatMap((e) => e.slice(1) as number[]);
  const typesOurs = ours.map((e) => e[0]).join('');
  const typesTheirs = theirs.map((e) => e[0]).join('');
  let maxErr = 0;
  if (ptsOurs.length === ptsTheirs.length) for (let i = 0; i < ptsOurs.length; i++) maxErr = Math.max(maxErr, Math.abs(ptsOurs[i] - ptsTheirs[i]));
  const ok = typesOurs === typesTheirs && ptsOurs.length === ptsTheirs.length && maxErr <= 0.01;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${c.width}×${c.height} r=${c.radius}  ours=${typesOurs.length} els (${typesOurs.slice(0, 12)}…) uikit=${typesTheirs.length} els (${typesTheirs.slice(0, 12)}…)  maxErr=${maxErr.toFixed(4)}`);
}
process.exit(failures ? 1 : 0);
