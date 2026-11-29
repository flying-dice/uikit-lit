/**
 * Compares the web parity capture with the UIKit reference set, state by state and variant by variant:
 * size check, pixel mismatch (pixelmatch, antialiasing ignored) and a diff image.
 *
 *   npx tsx examples/projects/parity/web/compare.ts [--device iphone] [--variant light-default] [--state backlog]
 *
 * Writes (local, git-ignored) `examples/projects/parity/web/report/index.html`: UIKit | web | diff for every shot,
 * worst first. Writes (committed) `examples/projects/parity/report.json`: the numbers only.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const here = dirname(fileURLToPath(import.meta.url));
const parity = join(here, '..');
const manifest = JSON.parse(readFileSync(join(parity, 'uikit/manifest.json'), 'utf8')) as {
  variants: Record<string, { increaseContrast: boolean }>;
  states: { id: string; section: string; description: string; devices: string[]; contrast?: boolean }[];
};
const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) args.set(process.argv[i].slice(2), process.argv[i + 1] ?? '');
const only = (key: string) => (args.get(key) ? new Set(args.get(key)!.split(',')) : null);
const devicesWanted = only('device'), variantsWanted = only('variant'), statesWanted = only('state');

interface Row { device: string; variant: string; id: string; section: string; status: 'ok' | 'missing-web' | 'missing-uikit' | 'size'; mismatch: number | null; size: [number, number] | null; webSize: [number, number] | null }
const rows: Row[] = [];
const reportDir = join(here, 'report');

/** Every second pixel: diff images at half size keep the report small. */
function half(png: PNG): PNG {
  const out = new PNG({ width: Math.floor(png.width / 2), height: Math.floor(png.height / 2) });
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    const s = ((y * 2) * png.width + x * 2) * 4, d = (y * out.width + x) * 4;
    png.data.copy(out.data, d, s, s + 4);
  }
  return out;
}

for (const device of ['iphone', 'ipad']) {
  if (devicesWanted && !devicesWanted.has(device)) continue;
  for (const [variant, v] of Object.entries(manifest.variants)) {
    if (variantsWanted && !variantsWanted.has(variant)) continue;
    for (const state of manifest.states) {
      if (!state.devices.includes(device) || (v.increaseContrast && !state.contrast)) continue;
      if (statesWanted && !statesWanted.has(state.id)) continue;
      const ref = join(parity, 'uikit', device, variant, `${state.id}.png`);
      const web = join(here, device, variant, `${state.id}.png`);
      const row: Row = { device, variant, id: state.id, section: state.section, status: 'ok', mismatch: null, size: null, webSize: null };
      rows.push(row);
      if (!existsSync(ref)) { row.status = 'missing-uikit'; continue; }
      if (!existsSync(web)) { row.status = 'missing-web'; continue; }
      const a = PNG.sync.read(readFileSync(ref)), b = PNG.sync.read(readFileSync(web));
      row.size = [a.width, a.height];
      row.webSize = [b.width, b.height];
      if (a.width !== b.width || a.height !== b.height) { row.status = 'size'; continue; }
      const diff = new PNG({ width: a.width, height: a.height });
      const count = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1, includeAA: false, alpha: 0.25 });
      row.mismatch = Math.round((count / (a.width * a.height)) * 10000) / 100;
      const out = join(reportDir, 'diff', device, variant, `${state.id}.png`);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, PNG.sync.write(half(diff)));
    }
  }
}

// report.json (committed): numbers only.
const compared = rows.filter((r) => r.mismatch !== null);
const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 100) / 100 : null);
const byState = new Map<string, number[]>();
for (const r of compared) byState.set(r.id, [...(byState.get(r.id) ?? []), r.mismatch!]);
const states = [...byState].map(([id, xs]) => ({ id, meanMismatch: mean(xs), worst: Math.max(...xs) })).sort((x, y) => y.meanMismatch! - x.meanMismatch!);
const summary: Record<string, Record<string, unknown>> = {};
for (const r of rows) {
  const s = (summary[r.device] ??= {}) as Record<string, { compared: number; meanMismatch: number | null; missing: string[]; sizeMismatch: string[] }>;
  const v = (s[r.variant] ??= { compared: 0, meanMismatch: null, missing: [], sizeMismatch: [] });
  if (r.status === 'missing-web' || r.status === 'missing-uikit') v.missing.push(`${r.id} (${r.status})`);
  if (r.status === 'size') v.sizeMismatch.push(r.id);
  if (r.mismatch !== null) v.compared++;
}
for (const [device, vs] of Object.entries(summary)) for (const [variant, v] of Object.entries(vs)) {
  (v as { meanMismatch: number | null }).meanMismatch = mean(compared.filter((r) => r.device === device && r.variant === variant).map((r) => r.mismatch!));
}
const report = {
  generated: new Date().toISOString(),
  method: 'pixelmatch, threshold 0.1, antialiasing ignored; mismatch = differing pixels / all pixels, in %',
  overall: { shots: rows.length, compared: compared.length, meanMismatch: mean(compared.map((r) => r.mismatch!)) },
  summary,
  states,
  shots: Object.fromEntries(rows.map((r) => [`${r.device}/${r.variant}/${r.id}`, r.status === 'ok' ? r.mismatch : r.status])),
};
writeFileSync(join(parity, 'report.json'), JSON.stringify(report, null, 2) + '\n');

// index.html (local): UIKit | web | diff, worst first.
mkdirSync(reportDir, { recursive: true });
const rel = (p: string) => relative(reportDir, p).split('\\').join('/');
const sorted = [...rows].sort((x, y) => (y.mismatch ?? 101) - (x.mismatch ?? 101));
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const html = `<!doctype html><meta charset="utf-8"><title>Parity report</title>
<style>body{font:13px -apple-system,system-ui,sans-serif;margin:16px;background:#f2f2f7}h1{font-size:20px}
.row{background:#fff;border-radius:10px;padding:10px;margin:0 0 14px}.row h2{font-size:14px;margin:0 0 6px}
.imgs{display:flex;gap:8px}.imgs figure{margin:0}.imgs img{height:420px;border:1px solid #ddd}figcaption{color:#666}
.bad{color:#c00}</style>
<h1>Parity: UIKit vs web — ${compared.length} of ${rows.length} shots compared, mean mismatch ${report.overall.meanMismatch}%</h1>
${sorted.map((r) => `<div class="row"><h2>${esc(r.id)} · ${r.device} · ${r.variant} · §${esc(r.section)} — <span class="${(r.mismatch ?? 100) > 10 ? 'bad' : ''}">${r.mismatch !== null ? `${r.mismatch}%` : r.status}</span></h2>
<div class="imgs"><figure><img loading="lazy" src="${rel(join(parity, 'uikit', r.device, r.variant, `${r.id}.png`))}"><figcaption>UIKit</figcaption></figure>
<figure><img loading="lazy" src="${rel(join(here, r.device, r.variant, `${r.id}.png`))}"><figcaption>web</figcaption></figure>
${r.mismatch !== null ? `<figure><img loading="lazy" src="diff/${r.device}/${r.variant}/${r.id}.png"><figcaption>diff</figcaption></figure>` : ''}</div></div>`).join('\n')}`;
writeFileSync(join(reportDir, 'index.html'), html);
console.log(`compared ${compared.length}/${rows.length}; mean mismatch ${report.overall.meanMismatch}%`);
console.log('worst states:', states.slice(0, 15).map((s) => `${s.id} ${s.meanMismatch}%`).join(', '));
