/**
 * Regression gate: captures every fixture in WebKit, scores it against UIKit with the same pixel comparison as
 * compare.ts (harness/pixel-diff.ts) and checks the mismatch against the pinned harness/baseline.json.
 *
 *   npm run regress                 capture, compare, exit 1 on a confirmed rise (> 0.05 points)
 *   npm run regress -- --update     rewrite harness/baseline.json from this run
 *   options: --threshold 0.05  --uikit probe-out  --web <dir> (skip the capture, score an existing capture)
 *            --all (print every fixture)  --browser webkit  --baseline <file>
 *
 * A fixture that rose is re-captured alone up to 3 times and the median of those is what counts, so residual
 * capture noise does not fail the run. A capture error on any fixture is a failure (exit 2): no fixture is skipped.
 */
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pixelDiff, DEVICE_PX } from './pixel-diff.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : 'true']);
  return acc;
}, []));
const threshold = Number(args.threshold ?? 0.05);
const uikitDir = args.uikit ?? join(root, 'probe-out');
const baselinePath = args.baseline ?? join(root, 'harness/baseline.json');
const browser = args.browser ?? 'webkit';
const tmp = mkdtempSync(join(tmpdir(), 'uikit-lit-regress-'));
let bundle = null;

function capture(out, extra = []) {
  const r = spawnSync('npx', ['tsx', join(root, 'harness/capture-web.ts'), '--browser', browser, '--no-lab', '--out', out, ...extra], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const m = /bundle kept at (.+)/.exec(r.stdout); if (m) bundle = m[1].trim();
  if (r.status !== 0) { console.error(r.stdout, r.stderr); throw new Error('capture failed'); }
  return r;
}

/** Scores one capture dir: { device: { fixture: { light: {mismatch,strict,drift}, dark } } } plus the capture errors. */
function score(webDir, only = null) {
  const res = {}; const errors = [];
  for (const idiom of ['pad', 'phone']) {
    const dumpPath = join(uikitDir, idiom, 'dump.json'); const geoPath = join(webDir, idiom, 'geometry.json');
    if (!existsSync(dumpPath) || !existsSync(geoPath)) continue;
    const dump = JSON.parse(readFileSync(dumpPath, 'utf8')); const geo = JSON.parse(readFileSync(geoPath, 'utf8'));
    res[idiom] = {};
    for (const [id, fx] of Object.entries(dump.fixtures ?? {})) {
      if (only && !only.has(id)) continue;
      const web = geo[id];
      if (!fx.tree) continue; // UIKit side failed: nothing to compare (compare.ts skips it too)
      if (!web || web.error) { errors.push(`${idiom}/${id}: ${web?.error ?? 'not captured'}`); continue; }
      const scale = idiom === 'pad' ? 2 : 3;
      const pad = (web.clipPad ?? [0, 0, 0, 0]).map((v) => Math.round(v * scale));
      res[idiom][id] = {};
      for (const style of ['light', 'dark']) {
        const d = pixelDiff(join(uikitDir, idiom, 'snapshots', `${id}-${style}.png`), join(webDir, idiom, 'snapshots', `${id}-${style}.png`), null, pad, DEVICE_PX[idiom]);
        if (d) res[idiom][id][style] = { mismatch: d.mismatch, strict: d.strict, drift: d.drift };
      }
    }
  }
  return { res, errors };
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
let code = 0;
try {
  let webDir = args.web;
  if (!webDir) {
    webDir = join(tmp, 'web');
    console.log('capturing all fixtures (WebKit, production bundle)...');
    capture(webDir, ['--keep-bundle']);
  }
  const { res, errors } = score(webDir);
  const count = Object.values(res).reduce((n, d) => n + Object.keys(d).length, 0);
  if (errors.length) { console.error(`capture errors (${errors.length}):\n  ${errors.join('\n  ')}`); code = 2; }
  console.log(`scored ${Object.entries(res).map(([d, v]) => `${d} ${Object.keys(v).length}`).join(', ')} fixtures`);

  if (args.update) {
    if (code) throw new Error('refusing to write a baseline from a run with capture errors');
    const base = { fixtures: {} };
    for (const [d, v] of Object.entries(res)) for (const [id, st] of Object.entries(v)) base.fixtures[`${d}/${id}`] = Object.fromEntries(Object.entries(st).map(([s, x]) => [s, x.mismatch]));
    const lines = Object.entries(base.fixtures).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
    writeFileSync(baselinePath, `{\n "threshold": ${threshold},\n "fixtures": {\n${lines.join(',\n')}\n }\n}\n`);
    console.log(`baseline written: ${Object.keys(base.fixtures).length} fixture entries -> ${baselinePath}`);
  } else {
    const base = JSON.parse(readFileSync(baselinePath, 'utf8')).fixtures;
    const rows = []; const missing = []; const fresh = [];
    for (const [d, v] of Object.entries(res)) for (const [id, st] of Object.entries(v)) for (const [s, x] of Object.entries(st)) {
      const b = base[`${d}/${id}`]?.[s];
      if (b === undefined) { fresh.push(`${d}/${id}/${s}`); continue; }
      rows.push({ d, id, s, base: b, now: x.mismatch, strict: x.strict, drift: x.drift, delta: +(x.mismatch - b).toFixed(3) });
    }
    for (const k of Object.keys(base)) { const [d, id] = k.split('/'); if (!res[d]?.[id] && !errors.some((e) => e.startsWith(k))) missing.push(k); }
    const flagged = rows.filter((r) => r.delta > threshold);
    // Re-measure each flagged fixture alone (fresh page, same bundle) up to 3 times; the median decides.
    for (const r of flagged) {
      const vals = []; const sx = [];
      for (let i = 0; i < 3; i++) {
        const dir = join(tmp, `re-${r.d}-${r.id}-${i}`);
        try {
          capture(dir, ['--idiom', r.d, '--only', r.id, ...(bundle ? ['--bundle', bundle] : [])]);
          const re = score(dir, new Set([r.id])).res[r.d]?.[r.id]?.[r.s];
          if (re) { vals.push(re.mismatch); sx.push(re); }
        } catch (e) { console.error(`re-measure ${r.d}/${r.id}: ${e.message}`); }
      }
      r.remeasured = vals;
      if (vals.length) { r.now = median(vals); r.delta = +(r.now - r.base).toFixed(3); const m = sx.find((x) => x.mismatch === r.now) ?? sx[0]; r.strict = m.strict; r.drift = m.drift; }
    }
    const fmt = (r) => `${`${r.d}/${r.id}/${r.s}`.padEnd(54)} base ${r.base.toFixed(2).padStart(6)}  now ${r.now.toFixed(2).padStart(6)}  d ${(r.delta >= 0 ? '+' : '') + r.delta.toFixed(2)}  strict ${r.strict.toFixed(2)}  drift ${r.drift.toFixed(2)}${r.remeasured ? `  (re-measured ${r.remeasured.join('/')})` : ''}`;
    if (args.all) for (const r of rows) console.log(fmt(r));
    const confirmed = rows.filter((r) => r.delta > threshold);
    const improved = rows.filter((r) => r.delta < -threshold);
    if (improved.length) console.log(`improved > ${threshold}: ${improved.length}${args.all ? '' : ' (run with --all to list; --update to pin)'}`);
    if (flagged.length) console.log(`flagged ${flagged.length}, confirmed after re-measure ${confirmed.length}`);
    for (const r of confirmed) console.error('REGRESSION ' + fmt(r));
    if (fresh.length) console.log(`not in baseline (${fresh.length}): ${fresh.slice(0, 6).join(', ')}${fresh.length > 6 ? ', ...' : ''}  (--update to add)`);
    if (missing.length) console.log(`in baseline but not scored (${missing.length}): ${missing.slice(0, 6).join(', ')}`);
    const stats = rows.map((r) => r.now);
    console.log(`${count} fixtures, ${rows.length} measurements vs baseline: worst rise ${Math.max(0, ...rows.map((r) => r.delta)).toFixed(3)}, mean mismatch ${(stats.reduce((a, b) => a + b, 0) / (stats.length || 1)).toFixed(3)}%`);
    if (confirmed.length) code = Math.max(code, 1);
    if (!confirmed.length && !code) console.log('regress: PASS');
  }
} catch (e) { console.error(e.message); code = 2; } finally {
  rmSync(tmp, { recursive: true, force: true });
  if (bundle) rmSync(bundle, { recursive: true, force: true });
}
process.exit(code);
