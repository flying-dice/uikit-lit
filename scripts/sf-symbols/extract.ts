/**
 * `npm run symbols:extract`: reads the SF Symbols the kit draws from an iOS 18 simulator runtime's CoreGlyphs catalog (the
 * same glyphs UIImage(systemName:) draws in the probe) and writes two things:
 *
 * - apple-assets/sf-symbols.ts + sf-symbols.register.ts: Apple's outlines. Git-ignored: they stay on this machine, where
 *   the simulator, Storybook and the fidelity harness load them to show and measure the real thing.
 * - src/foundation/generated/symbols.ts (committed): each symbol's measured geometry (UIImage.size, alignment rect and
 *   baseline per weight and scale), the stem thickness per weight, and the closest open glyph (Framework7 Icons, else
 *   Phosphor; scripts/sf-symbols/open-map.ts), which the kit fits to that geometry wherever the real outlines are absent.
 *
 * Names: every symbol name the repo uses (kit, probe fixtures, simulator, both Projects apps, stories), plus
 * scripts/sf-symbols/names.txt for extras such as the HIG's standard icons. Pass more names as arguments, or
 * `--all` for the whole catalog. Needs macOS, Xcode and an iOS 18.x simulator runtime
 * (`xcrun simctl runtime add …`); SF_SYMBOLS_RUNTIME overrides the runtime path.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import svgpath from 'svgpath';
import { openStem, openSymbolMap, type OpenGlyph } from './open-map.ts';

const root = fileURLToPath(new URL('../..', import.meta.url));
const args = process.argv.slice(2);

function findRuntime(): { bundle: string; label: string } {
  const candidates: string[] = [];
  if (process.env.SF_SYMBOLS_RUNTIME) candidates.push(process.env.SF_SYMBOLS_RUNTIME);
  const dirs = ['/Library/Developer/CoreSimulator/Profiles/Runtimes'];
  const volumes = '/Library/Developer/CoreSimulator/Volumes';
  if (existsSync(volumes)) for (const v of readdirSync(volumes)) dirs.push(join(volumes, v, 'Library/Developer/CoreSimulator/Profiles/Runtimes'));
  for (const d of dirs) if (existsSync(d)) for (const r of readdirSync(d)) if (/^iOS 18\.\d+\.simruntime$/.test(r)) candidates.push(join(d, r));
  const version = (p: string) => (p.match(/iOS (18)\.(\d+)/) ?? []).slice(1).map(Number);
  candidates.sort((a, b) => { const [, x = 0] = version(a); const [, y = 0] = version(b); return y - x; });
  for (const runtime of candidates) {
    const bundle = join(runtime, 'Contents/Resources/RuntimeRoot/System/Library/PrivateFrameworks/SFSymbols.framework/CoreGlyphs.bundle');
    if (!existsSync(join(bundle, 'Assets.car'))) continue;
    let build = '';
    try { build = execFileSync('plutil', ['-extract', 'CFBundleVersion', 'raw', join(runtime, 'Contents/Info.plist')], { encoding: 'utf8' }).trim(); } catch { /* label without build */ }
    const [major, minor] = version(runtime);
    return { bundle, label: `iOS ${major}.${minor}${build ? ` (${build})` : ''} CoreGlyphs` };
  }
  throw new Error('No iOS 18.x simulator runtime with CoreGlyphs found. Install one (Xcode → Settings → Components), or set SF_SYMBOLS_RUNTIME.');
}

const skip = /(^|\/)(node_modules|dist|build|storybook-static|DerivedData|\.git|\.claude|generated|sf-symbols)(\/|$)/;
function* sourceFiles(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (skip.test(relative(root, path))) continue;
    if (statSync(path).isDirectory()) yield* sourceFiles(path);
    else if (/\.(ts|swift|svelte|mdx|json)$/.test(entry)) yield path;
  }
}

function repoNames(): Set<string> {
  const names = new Set<string>();
  // Dotted names anywhere (the extractor drops the ones that aren't symbols), single words where a symbol is expected.
  const dotted = /['"`]([a-z0-9]+(?:\.[a-z0-9]+)+)['"`]/g;
  const word = /(?:systemName|systemImage|image|symbol|icon|Image)\s*[:(=]\s*['"`]([a-z0-9]+(?:\.[a-z0-9]+)*)['"`]/g;
  const quoted = /['"`]([a-z][a-z0-9]*(?:\.[a-z0-9]+)*)['"`]\s*:\s*glyph\(/g; // the kit's former stand-in table
  // In the apps (examples/), any quoted word: their symbol names sit in model code too (IssuePriority → "exclamationmark").
  const anyWord = /['"`]([a-z][a-z0-9]*)['"`]/g;
  for (const dir of ['src', 'examples', 'stories', 'harness']) {
    if (!existsSync(join(root, dir))) continue;
    for (const file of sourceFiles(join(root, dir))) {
      const text = readFileSync(file, 'utf8');
      for (const re of dir === 'examples' ? [dotted, word, quoted, anyWord] : [dotted, word, quoted]) for (const m of text.matchAll(re)) names.add(m[1]);
    }
  }
  const fixtures = JSON.parse(readFileSync(join(root, 'harness/fixtures.json'), 'utf8')) as { symbols?: string[] };
  for (const s of fixtures.symbols ?? []) names.add(s);
  const extras = join(root, 'scripts/sf-symbols/names.txt');
  if (existsSync(extras)) for (const line of readFileSync(extras, 'utf8').split('\n')) { const n = line.replace(/#.*/, '').trim(); if (n) names.add(n); }
  return names;
}

// --reuse: rebuild the committed geometry and open glyphs from apple-assets/ (no runtime needed; for open-map.ts edits).
const reuse = args.includes('--reuse') && existsSync(join(root, 'apple-assets/sf-symbols.ts'));
let label = '';
let realJSON: string;
if (reuse) {
  const literal = /JSON\.parse\(("(?:[^"\\]|\\.)*")\)/.exec(readFileSync(join(root, 'apple-assets/sf-symbols.ts'), 'utf8'))?.[1];
  if (!literal) throw new Error('apple-assets/sf-symbols.ts: no data');
  realJSON = JSON.parse(literal) as string;
  label = (JSON.parse(realJSON) as { source: string }).source;
  console.log(`Reusing apple-assets/sf-symbols.ts (${label})`);
} else {
  const runtime = findRuntime();
  label = runtime.label;
  let names = [...repoNames(), ...args.filter((a) => !a.startsWith('--'))];
  if (args.includes('--all')) names = ['--all'];
  // Tab bars switch to a symbol's .fill variant when selected (UITabBar), so carry each name's fill counterpart.
  names = [...new Set(names.flatMap((n) => (n.endsWith('.fill') ? [n] : [n, `${n}.fill`])))].sort();
  const work = join(tmpdir(), `uikit-lit-sf-symbols-${process.pid}`);
  mkdirSync(work, { recursive: true });
  writeFileSync(join(work, 'names.txt'), names.join('\n'));
  const json = join(work, 'symbols.json');
  console.log(`Extracting from ${label}: ${names.length} candidate names`);
  execFileSync('swift', [join(root, 'scripts/sf-symbols/extract.swift'), runtime.bundle, join(work, 'names.txt'), json, label], { stdio: 'inherit' });
  realJSON = readFileSync(json, 'utf8');
}

type ByWeight<T> = Partial<Record<string, T>>;
interface RealScale { m: number[]; mu: number[]; mb: number[]; mc?: ByWeight<number[]>; l: unknown[] }
interface RealData {
  source: string; unit: number; metricUnit: number; pointSize: number; weights: Record<string, ByWeight<number>>;
  aliases: Record<string, string>; symbols: Record<string, { s: RealScale[]; d?: string; rtl?: RealScale[]; p?: 1 }>;
}
const real = JSON.parse(realJSON) as RealData;
const header = `// AUTO-GENERATED by scripts/sf-symbols/extract.ts from the ${label} catalog. Do not edit; run \`npm run symbols:extract\`.`;

// ── Apple's outlines: local only ─────────────────────────────────────────────────────────────────────────────────────
const assets = join(root, 'apple-assets');
mkdirSync(assets, { recursive: true });
writeFileSync(join(assets, 'sf-symbols.ts'), [
  header, '// Apple artwork: git-ignored, never commit or publish.',
  "import type { SFSymbolData } from '../src/foundation/sf-symbols.js';", '',
  `const data: SFSymbolData = JSON.parse(${JSON.stringify(JSON.stringify(real))});`, 'export default data;', '',
].join('\n'));
writeFileSync(join(assets, 'sf-symbols.register.ts'), [
  header, "// Draws Apple's SF Symbols in place of the open glyphs. The simulator, Storybook and the harness load every",
  '// apple-assets/*.register.ts that exists (an eager import.meta.glob), so a checkout without them still runs.',
  "import data from './sf-symbols.js';", "import { registerSystemSymbolOutlines } from '../src/foundation/sf-symbols.js';", '',
  'registerSystemSymbolOutlines(data);', '',
].join('\n'));

// ── Committed: measured geometry + the closest open glyphs ──────────────────────────────────────────────────────────
const lighter = new Set(['ultraLight', 'thin', 'light']);
const weightNames = ['ultraLight', 'thin', 'light', 'regular', 'medium', 'semibold', 'bold', 'heavy', 'black'];
const scaleNames = ['small', 'medium', 'large'];
function metricsFor(sc: RealScale, scale: string, weight: string): number[] {
  const ul = sc.m.map((v, i) => v + sc.mu[i]), blk = sc.m.map((v, i) => v + sc.mb[i]);
  if (weight === 'regular') return sc.m;
  if (weight === 'ultraLight') return ul;
  if (weight === 'black') return blk;
  const t = real.weights[scale]?.[weight] ?? 0, corr = sc.mc?.[weight];
  const [lo, hi] = lighter.has(weight) ? [ul, sc.m] : [sc.m, blk];
  return lo.map((v, i) => v + t * (hi[i] - v) + (corr?.[i] ?? 0));
}
// Stem thickness per scale and weight, in points at 100 pt: the height of `minus`, which is one bar.
const minus = real.symbols.minus;
if (!minus) throw new Error('minus must be extracted (it measures stem thickness)');
const thickness: Record<string, Record<string, number>> = {};
scaleNames.forEach((scale, i) => {
  thickness[scale] = Object.fromEntries(weightNames.map((w) => [w, Math.round(metricsFor(minus.s[i], scale, w)[7] * real.metricUnit * 1000) / 1000]));
});

const f7Dir = join(root, 'node_modules/framework7-icons/svg');
const phDir = join(root, 'node_modules/@phosphor-icons/core/assets');
function openGlyphFor(name: string): OpenGlyph | undefined {
  if (openSymbolMap[name]) return openSymbolMap[name];
  const icon = name.replace(/\./g, '_');
  return existsSync(join(f7Dir, `${icon}.svg`)) ? { set: 'f7', icon } : undefined;
}
const glyphKey = (g: OpenGlyph) => `${g.set}:${g.icon}${g.set === 'phosphor' && g.fill ? '-fill' : ''}${g.set === 'f7' && g.repeat ? `*${g.repeat}` : ''}`;
type Seg = [string, ...number[]];
/** An open icon as one outline, in a 1000-unit grid over its bounds (y-down), with its stem thickness in that grid. */
function loadGlyph(g: OpenGlyph) {
  const file = g.set === 'f7' ? join(f7Dir, `${g.icon}.svg`) : join(phDir, g.fill ? 'fill' : 'regular', `${g.icon}${g.fill ? '-fill' : ''}.svg`);
  const svg = readFileSync(file, 'utf8');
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
  // SF's priority marks: the open mark repeated, as wide apart as SF spaces them (about one mark width).
  const repeat = g.set === 'f7' ? g.repeat ?? 1 : 1;
  const step = (maxX - minX) * 1.9;
  const all: Seg[] = [];
  for (let r = 0; r < repeat; r++) for (const [c, ...v] of segs) all.push([c, ...v.map((n, i) => (i % 2 === 0 ? n + r * step : n))] as Seg);
  maxX += (repeat - 1) * step;
  const k = 1000 / Math.max(maxX - minX, maxY - minY);
  let commands = '';
  const coords: number[] = [];
  for (const [c, ...v] of all) { commands += c; v.forEach((n, i) => coords.push(Math.round((n - (i % 2 === 0 ? minX : minY)) * k))); }
  const prev = [0, 0];
  const delta = coords.map((n, i) => { const d = n - prev[i % 2]; prev[i % 2] = n; return d; });
  return {
    c: commands, r: delta.join(','), w: Math.round((maxX - minX) * k), h: Math.round((maxY - minY) * k),
    stem: Math.round(openStem[g.set] * k * 10) / 10, ...(/fill-rule="evenodd"/.test(svg) ? { e: 1 } : {}),
    // Filled glyphs keep their weight: stroking one out would close its knockouts (a clock's hands, a checkmark).
    ...((g.set === 'f7' ? /_fill$/.test(g.icon) : g.fill) ? { solid: 1 } : {}),
  };
}

const glyphs: Record<string, ReturnType<typeof loadGlyph>> = {};
const symbols: Record<string, { m: Omit<RealScale, 'l'>[]; d?: 'mirror'; g?: string }> = {};
const unmapped: string[] = [];
for (const [name, sym] of Object.entries(real.symbols)) {
  const entry: (typeof symbols)[string] = { m: sym.s.map(({ m, mu, mb, mc }) => (mc ? { m, mu, mb, mc } : { m, mu, mb })) };
  if (sym.d || sym.rtl) entry.d = 'mirror';
  const og = openGlyphFor(name);
  if (og) { const key = glyphKey(og); glyphs[key] ??= loadGlyph(og); entry.g = key; } else unmapped.push(name);
  symbols[name] = entry;
}
const committed = { source: label, metricUnit: real.metricUnit, pointSize: real.pointSize, weights: real.weights, aliases: real.aliases, thickness, symbols, glyphs };
const out = join(root, 'src/foundation/generated/symbols.ts');
mkdirSync(join(root, 'src/foundation/generated'), { recursive: true });
const json2 = JSON.stringify(committed);
writeFileSync(out, [
  header,
  '// Measured geometry of each SF Symbol (no Apple artwork) and the open glyphs drawn in its place: Framework7 Icons',
  '// (MIT, © Vladimir Kharlampidi) and Phosphor Icons (MIT, © Phosphor Icons). See THIRD_PARTY_NOTICES.md.',
  "import type { SymbolMetricsData } from '../sf-symbols.js';", '',
  `const data: SymbolMetricsData = JSON.parse(${JSON.stringify(json2)});`, 'export default data;', '',
].join('\n'));
console.log(`Wrote apple-assets/sf-symbols.ts (Apple's outlines, local only, ${(Buffer.byteLength(JSON.stringify(real)) / 1024).toFixed(0)} KB)`);
console.log(`Wrote ${relative(root, out)} (${(Buffer.byteLength(json2) / 1024).toFixed(0)} KB): ${Object.keys(symbols).length} symbols, ${Object.keys(glyphs).length} open glyphs${unmapped.length ? `; no open glyph for ${unmapped.length}: ${unmapped.join(', ')}` : ''}`);
