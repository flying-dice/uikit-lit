/**
 * SF Symbols against UIKit: UIImage.size of every symbol the probe measured (generated metrics → symbolBoxes, iPad at
 * 2x: 17 pt in each scale, 17 pt semibold, and the exact configurations bars ask for) must come out to the pixel. The
 * geometry is committed, so this holds with the open glyphs (CI) and with Apple's outlines (apple-assets/, local). The
 * probe's own dumps also hold the iPhone (3x) sizes and baselines; those matched 357/357 when the data was extracted.
 */
import { existsSync } from 'node:fs';
import generated from '../src/tokens/generated/metrics.js';
import { drawSFSymbol, registerSystemSymbolOutlines, sfSymbolNames, type SymbolScaleName } from '../src/foundation/sf-symbols.js';
import type { UIFontWeightName } from '../src/tokens/typography.js';

type Box = [number, number];
type Entry = Partial<Record<'medium' | 'large' | 'small' | 'semibold', Box>> & { exact?: Record<string, Box> };
const boxes = ((generated as Record<string, unknown>).symbolBoxes ?? {}) as Record<string, Entry>;
const scale = 2;
const configs: Record<string, [number, UIFontWeightName, SymbolScaleName]> = {
  medium: [17, 'regular', 'medium'], large: [17, 'regular', 'large'], small: [17, 'regular', 'small'], semibold: [17, 'semibold', 'medium'],
};

let checked = 0;
const failures: string[] = [];
for (const [name, entry] of Object.entries(boxes)) {
  const cases: [string, [number, UIFontWeightName, SymbolScaleName], Box][] = [];
  for (const [k, cfg] of Object.entries(configs)) { const b = entry[k as keyof typeof configs]; if (b) cases.push([k, cfg, b]); }
  for (const [k, b] of Object.entries(entry.exact ?? {})) {
    const [size, weight, s] = k.split('-');
    cases.push([k, [Number(size), weight as UIFontWeightName, s as SymbolScaleName], b]);
  }
  for (const [label, [size, weight, s], box] of cases) {
    checked++;
    const d = drawSFSymbol(name, size, weight, s, scale);
    if (!d) { failures.push(`${name}: not bundled`); continue; }
    if (Math.abs(d.width - box[0]) > 0.01 || Math.abs(d.height - box[1]) > 0.01) failures.push(`${name} ${label}: UIKit ${box.join('×')}, kit ${d.width}×${d.height}`);
  }
}
// Every symbol draws: with the open glyphs here, and with Apple's outlines when they've been extracted on this machine.
const draws = (source: 'open' | 'apple') => {
  for (const name of sfSymbolNames()) {
    const d = drawSFSymbol(name, 17, 'regular', 'medium', scale);
    if (!d || d.source !== source || !d.layers.length || d.layers.some((l) => !l.d)) failures.push(`${name}: no ${source} drawing`);
  }
};
draws('open');
const local = new URL('../apple-assets/sf-symbols.ts', import.meta.url);
if (existsSync(local)) {
  registerSystemSymbolOutlines((await import(local.href)).default);
  draws('apple');
}
for (const f of failures) console.log(`FAIL ${f}`);
console.log(`${checked - failures.length}/${checked} symbol sizes match UIKit (iPad, ${scale}x); ${sfSymbolNames().length} symbols draw (open${existsSync(local) ? ' and Apple' : ''})`);
process.exit(failures.length ? 1 : 0);
