/**
 * Chooses and fits the open fallback for each system font design by measuring candidates against the real iOS fonts
 * (apple-assets/fonts, from `npm run fonts:extract`), in Chromium:
 *
 *  - regular: the candidate wght whose ink coverage matches SF regular's (strokes look the same);
 *  - size-adjust: least squares on regular widths, with the kit's SF tracking applied;
 *  - delta: a per-size letter-spacing correction for what remains at regular (the kit applies it only while the
 *    fallback is in use);
 *  - other weights: the wght that matches SF's widths, within ±80 of the ink match so strokes stay comparable;
 *  - upright and italic are fitted separately (each @font-face has its own size-adjust and wght map);
 *  - the candidate with the smallest width error (plus half its cap-height error, in %) wins.
 *
 * Writes scripts/fonts/fallback-fit.json, which scripts/fonts/fallback.py builds the fonts from.
 *
 *   tsx scripts/fonts/fit-fallback.ts [--probe <probe dump.json> …]   (probe dumps add the fixtures' own strings)
 */
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { trackingFor, systemFontVariation, type UIFontDesign, type UIFontWeightName } from '../../src/tokens/typography.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const cache = join(root, 'scripts/fonts/.cache');
const real = join(root, 'apple-assets/fonts');
const args = process.argv.slice(2);
const dumps = args.flatMap((a, i) => (args[i - 1] === '--probe' ? [a] : []));

/** Candidates per design: [upright, italic] (UIKit draws rounded italics upright, so rounded has none). */
const candidates: Record<UIFontDesign, [string, string | null][]> = {
  default: [['Inter[opsz,wght].ttf', 'Inter-Italic[opsz,wght].ttf']],
  rounded: [['Nunito[wght].ttf', null]],
  monospaced: [['RobotoMono[wght].ttf', 'RobotoMono-Italic[wght].ttf'], ['JetBrainsMono[wght].ttf', 'JetBrainsMono-Italic[wght].ttf']],
  serif: [['SourceSerif4[opsz,wght].ttf', 'SourceSerif4-Italic[opsz,wght].ttf']],
};
const sf: Record<UIFontDesign, string> = { default: 'SFUI.woff2', rounded: 'SFUIRounded.woff2', monospaced: 'SFUIMono.woff2', serif: 'NewYork.woff2' };
const sfItalic: Partial<Record<UIFontDesign, string>> = { default: 'SFUIItalic.woff2', monospaced: 'SFUIMonoItalic.woff2', serif: 'NewYorkItalic.woff2' };
const sfFiles = [...Object.values(sf), ...Object.values(sfItalic)] as string[];
const candidateFiles = Object.values(candidates).flat(2).filter((f): f is string => !!f);
for (const f of sfFiles) if (!existsSync(join(real, f))) throw new Error(`apple-assets/fonts/${f} is missing: run npm run fonts:extract first`);
for (const f of candidateFiles) if (!existsSync(join(cache, f))) throw new Error(`scripts/fonts/.cache/${f} is missing: run python3 scripts/fonts/fallback.py fetch`);

const weights: UIFontWeightName[] = ['ultraLight', 'thin', 'light', 'regular', 'medium', 'semibold', 'bold', 'heavy', 'black'];
const weightByValue: Record<string, UIFontWeightName> = { '-0.8': 'ultraLight', '-0.6': 'thin', '-0.4': 'light', '0': 'regular', '0.23': 'medium', '0.3': 'semibold', '0.4': 'bold', '0.56': 'heavy', '0.62': 'black' };
const sizes = [11, 13, 15, 17, 20, 22, 28, 34, 48, 96];
const samples = ['Hamburgefonstiv 0123456789', 'The quick brown fox jumps over the lazy dog', 'Settings General Privacy & Security', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'Wi-Fi Bluetooth Notifications'];

type Row = { text: string; size: number; weight: UIFontWeightName; probe?: boolean };
const probeRows: Row[] = [];
for (const d of dumps) {
  const walk = (n: any) => {
    if (!n || typeof n !== 'object') return;
    const f = n.font ?? n.attributedFont;
    if (typeof n.text === 'string' && n.text.trim() && f?.name?.startsWith('.SFUI-')) {
      probeRows.push({ text: n.text, size: f.pointSize, weight: weightByValue[String(Math.round(f.weight * 100) / 100)] ?? 'regular', probe: true });
    }
    for (const v of Object.values(n)) if (typeof v === 'object') walk(v);
  };
  walk(JSON.parse(readFileSync(d, 'utf8')).fixtures);
}

const fam = (f: string) => 'F' + f.replace(/[^A-Za-z0-9]/g, '');
const faces = [
  ...sfFiles.map((f) => `@font-face { font-family: ${fam(f)}; src: url(data:font/woff2;base64,${readFileSync(join(real, f)).toString('base64')}); font-weight: 1 1000; }`),
  ...candidateFiles.map((f) => `@font-face { font-family: ${fam(f)}; src: url(data:font/ttf;base64,${readFileSync(join(cache, f)).toString('base64')}); font-weight: 1 1000; }`),
];
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<style>${faces.join('\n')} span { white-space: pre; position: absolute; }</style><body></body>`);

type Q = { family: string; wght: number; size: number; text: string; ls: number; k?: number; axes?: Record<string, number> };
const measure = (qs: Q[]) => page.evaluate(async (qs: Q[]) => {
  const spans = qs.map((q) => {
    const e = document.createElement('span');
    // size-adjust is applied as a font-size factor with opsz held at the CSS size, as @font-face size-adjust does.
    const axes = Object.entries(q.axes ?? {}).map(([t, v]) => `, '${t}' ${v}`).join('');
    e.setAttribute('style', `font-family: ${q.family}; font-weight: ${q.wght}; font-size: ${q.size * (q.k ?? 1)}px; font-variation-settings: 'opsz' ${q.size}${axes}; letter-spacing: ${q.ls}px`);
    e.textContent = q.text; document.body.append(e); return e;
  });
  document.body.getBoundingClientRect(); await document.fonts.ready;
  const w = spans.map((e) => e.getBoundingClientRect().width); spans.forEach((e) => e.remove()); return w;
}, qs);
const glyphMetrics = (family: string, wght: number, k = 1) => page.evaluate(async ([family, wght, k]) => {
  await document.fonts.load(`${wght} 100px ${family}`);
  const c = document.createElement('canvas').getContext('2d')!;
  c.font = `${wght} ${100 * k}px ${family}`;
  return { cap: c.measureText('H').actualBoundingBoxAscent / 100, x: c.measureText('x').actualBoundingBoxAscent / 100 };
}, [family, wght, k] as const);
const ink = (family: string, wght: number, k = 1) => page.evaluate(async ([family, wght, k]) => {
  await document.fonts.load(`${wght} 34px ${family}`);
  const c = document.createElement('canvas'); c.width = 1600; c.height = 120; const g = c.getContext('2d')!;
  g.font = `${wght} ${34 * k}px ${family}`; g.fillText('Hamburgefonstiv 0123456789 ABCDEFG', 4, 80);
  const d = g.getImageData(0, 0, c.width, c.height).data; let a = 0; for (let i = 3; i < d.length; i += 4) a += d[i];
  return a / 255;
}, [family, wght, k] as const);

const n = (t: string) => [...t].length;
const grid = Array.from({ length: 91 }, (_, i) => 100 + i * 10);
const nearest = (values: number[], target: number) => values.reduce((b, x, i) => (Math.abs(x - target) < Math.abs(values[b] - target) ? i : b), 0);

/** Fits one candidate face against one SF face (design + style). */
async function fitFace(design: UIFontDesign, italic: boolean, cand: string) {
  const sfFam = fam(italic ? sfItalic[design]! : sf[design]);
  const cf = fam(cand);
  const v = (w: UIFontWeightName) => systemFontVariation(design, w, italic);
  const rows: Row[] = [];
  for (const w of weights) for (const s of sizes) for (const t of samples) rows.push({ text: t, size: s, weight: w });
  if (design === 'default' && !italic) rows.push(...new Map(probeRows.map((r) => [`${r.text}|${r.size}|${r.weight}`, r])).values());
  const T = await measure(rows.map((r) => ({ family: sfFam, wght: v(r.weight).weight, axes: v(r.weight).axes, size: r.size, text: r.text, ls: trackingFor(r.size, design) })));
  const sfInk: Record<string, number> = {};
  for (const w of weights) sfInk[w] = await ink(sfFam, v(w).weight);
  const regIdx = rows.map((_, i) => i).filter((i) => rows[i].weight === 'regular' && !rows[i].probe);
  let k = 1, inkRegular = 400;
  for (let it = 0; it < 3; it++) {
    const inks: number[] = []; for (const g of grid) inks.push(await ink(cf, g, k));
    inkRegular = grid[nearest(inks, sfInk.regular)];
    const U = await measure(regIdx.map((i) => ({ family: cf, wght: inkRegular, size: rows[i].size, text: rows[i].text, ls: 0 })));
    let num = 0, den = 0;
    regIdx.forEach((i, j) => { num += U[j] * (T[i] - n(rows[i].text) * trackingFor(rows[i].size, design)); den += U[j] ** 2; });
    k = num / den;
  }
  // The per-size correction at regular.
  const R0 = await measure(regIdx.map((i) => ({ family: cf, wght: inkRegular, size: rows[i].size, text: rows[i].text, ls: trackingFor(rows[i].size, design), k })));
  const delta: Record<number, number> = {};
  for (const sz of sizes) {
    const js = regIdx.map((i, j) => [i, j]).filter(([i]) => rows[i].size === sz);
    delta[sz] = Math.round(js.reduce((s, [i, j]) => s + (T[i] - R0[j]) / n(rows[i].text), 0) / js.length * 10000) / 10000;
  }
  const dFor = (sz: number) => {
    if (sz <= sizes[0]) return delta[sizes[0]];
    if (sz >= sizes[sizes.length - 1]) return delta[sizes[sizes.length - 1]];
    const i = sizes.findIndex((x) => x >= sz); const [a, b] = [sizes[i - 1], sizes[i]];
    return delta[a] + (delta[b] - delta[a]) * (sz - a) / (b - a);
  };
  // Other weights: the width match within ±80 of the ink match.
  const inks: number[] = []; for (const g of grid) inks.push(await ink(cf, g, k));
  const map: Record<string, number> = { regular: inkRegular };
  for (const w of weights.filter((w) => w !== 'regular')) {
    const inkMatch = grid[nearest(inks, sfInk[w])];
    const window = grid.filter((g) => Math.abs(g - inkMatch) <= 80);
    const wr = rows.map((_, i) => i).filter((i) => rows[i].weight === w && !rows[i].probe && [13, 17, 22, 28].includes(rows[i].size));
    const U = await measure(window.flatMap((g) => wr.map((i) => ({ family: cf, wght: g, size: rows[i].size, text: rows[i].text, ls: trackingFor(rows[i].size, design) + dFor(rows[i].size), k }))));
    let best = inkMatch, bestE = Infinity;
    // Ties (a monospaced font's widths don't change with weight) go to the ink match.
    window.forEach((g, gi) => {
      const e = wr.reduce((s, i, j) => s + ((U[gi * wr.length + j] - T[i]) / T[i]) ** 2, 0) + 1e-7 * Math.abs(g - inkMatch) / 80;
      if (e < bestE) { bestE = e; best = g; }
    });
    map[w] = best;
  }
  // The font's wght remap must be monotonic in SF's weight order.
  for (let i = 1; i < weights.length; i++) map[weights[i]] = Math.max(map[weights[i]], map[weights[i - 1]]);
  const R = await measure(rows.map((r) => ({ family: cf, wght: map[r.weight], size: r.size, text: r.text, ls: trackingFor(r.size, design) + dFor(r.size), k })));
  const stat = (pick: (r: Row) => boolean) => {
    const idx = rows.map((_, i) => i).filter((i) => pick(rows[i]));
    if (!idx.length) return null;
    const rel = idx.map((i) => Math.abs(R[i] - T[i]) / T[i]).sort((a, b) => a - b);
    return { rows: idx.length, meanAbsPct: +(rel.reduce((a, b) => a + b, 0) / idx.length * 100).toFixed(2), p90AbsPct: +(rel[Math.floor(idx.length * 0.9)] * 100).toFixed(2), maxAbsPt: +Math.max(...idx.map((i) => Math.abs(R[i] - T[i]))).toFixed(2) };
  };
  const g = await glyphMetrics(cf, map.regular, k), sg = await glyphMetrics(sfFam, v('regular').weight);
  return {
    source: cand, sizeAdjust: +k.toFixed(4),
    weights: Object.fromEntries(weights.map((w) => [w, { sf: v(w).weight, wght: map[w] }])),
    delta, capHeightRatio: +(g.cap / sg.cap).toFixed(4), xHeightRatio: +(g.x / sg.x).toFixed(4),
    widths: {
      all: stat((r) => !r.probe), regular: stat((r) => !r.probe && r.weight === 'regular'), semibold: stat((r) => !r.probe && r.weight === 'semibold'),
      bold: stat((r) => !r.probe && r.weight === 'bold'), probeStrings: stat((r) => !!r.probe),
    },
  };
}

const result: Record<string, unknown> = {};
for (const design of Object.keys(candidates) as UIFontDesign[]) {
  const fits = [];
  for (const [upright, italic] of candidates[design]) {
    const normal = await fitFace(design, false, upright);
    const it = italic && sfItalic[design] ? await fitFace(design, true, italic) : null;
    const score = +(normal.widths.all!.meanAbsPct + Math.abs(normal.capHeightRatio - 1) * 50).toFixed(3);
    console.log(design, upright, JSON.stringify({ score, normal: { ...normal, delta: undefined }, italic: it && { sizeAdjust: it.sizeAdjust, widths: it.widths.all } }));
    fits.push({ score, normal, italic: it });
  }
  fits.sort((a, b) => a.score - b.score);
  result[design] = { ...fits[0], alternatives: fits.slice(1).map((f) => ({ source: f.normal.source, score: f.score, widths: f.normal.widths.all, capHeightRatio: f.normal.capHeightRatio })) };
}
await browser.close();
writeFileSync(join(root, 'scripts/fonts/fallback-fit.json'), JSON.stringify({ measured: 'Chromium, against apple-assets/fonts (iOS 18 runtime)', ...result }, null, 2) + '\n');
console.log('wrote scripts/fonts/fallback-fit.json');
