/**
 * Compares the web parity capture with the UIKit reference set, state by state and variant by variant:
 * size check, pixel mismatch (pixelmatch, antialiasing ignored), a diff image, and a layout mismatch.
 *
 * Pixel mismatch counts every differing pixel, so sub-point text offsets and font rasterisation alone cost 4–7%.
 * Layout mismatch keeps only those differing pixels for which the other image has no matching colour (pixelmatch's
 * YIQ distance, same threshold) within 2 device pixels, in either direction: rasterisation and small offsets drop
 * out, while missing, extra or moved content stays. It's a subset of the pixel mismatch. States are ranked by it.
 *
 * Keyboard-limited: the web simulator has no software keyboard, so a UIKit shot with the keyboard up can't match
 * (DOGFOODING open gap). Such shots are detected from the keyboard's background and key colours, flagged, and their
 * states left out of the ranking; they're still compared.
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

interface Row { device: string; variant: string; id: string; section: string; status: 'ok' | 'missing-web' | 'missing-uikit' | 'size'; mismatch: number | null; layout: number | null; keyboard: boolean; size: [number, number] | null; webSize: [number, number] | null }
const rows: Row[] = [];
const reportDir = join(here, 'report');

/** Differing pixels (red in pixelmatch's `diff`) of `a` with no matching colour in `b` within `radius` pixels, or vice versa: a share in %. */
function layoutMismatch(a: PNG, b: PNG, diff: PNG, radius = 2, threshold = 0.1): number {
  const D = diff.data;
  const { width: w, height: h } = a;
  const A = a.data, B = b.data;
  // pixelmatch's perceptual colour distance (YIQ), against its maximum at this threshold.
  const maxDelta = 35215 * threshold * threshold;
  const near = (x: Buffer, i: number, y: Buffer, j: number) => {
    const dr = x[i] - y[j], dg = x[i + 1] - y[j + 1], db = x[i + 2] - y[j + 2];
    const dY = dr * 0.29889531 + dg * 0.58662247 + db * 0.11448223;
    const dI = dr * 0.59597799 - dg * 0.2741761 - db * 0.32180189;
    const dQ = dr * 0.21147017 - dg * 0.52261711 + db * 0.31114694;
    return 0.5053 * dY * dY + 0.299 * dI * dI + 0.1957 * dQ * dQ <= maxDelta;
  };
  const unmatched = (src: Buffer, dst: Buffer, px: number, py: number) => {
    const i = (py * w + px) * 4;
    for (let dy = -radius; dy <= radius; dy++) {
      const y = py + dy;
      if (y < 0 || y >= h) continue;
      for (let dx = -radius; dx <= radius; dx++) {
        const x = px + dx;
        if (x < 0 || x >= w) continue;
        if (near(src, i, dst, (y * w + x) * 4)) return false;
      }
    }
    return true;
  };
  let count = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (!(D[i] === 255 && D[i + 1] === 0 && D[i + 2] === 0)) continue;
    if (unmatched(A, B, x, y) || unmatched(B, A, x, y)) count++;
  }
  return Math.round((count / (w * h)) * 10000) / 100;
}

/**
 * Whether a UIKit shot shows the software keyboard: the keyboard's background just left of its first key row and the
 * first key itself, in light (209, 212, 217 / white) or dark (43 / 107). iPhone 16 Pro and iPad Pro 13-inch, portrait.
 */
function hasKeyboard(png: PNG, device: string): boolean {
  const [bgX, keyX, y] = device === 'ipad' ? [4, 300, 2232] : [4, 60, 1836];
  if (y >= png.height) return false;
  const at = (x: number) => { const o = (y * png.width + x) * 4; return [png.data[o], png.data[o + 1], png.data[o + 2]]; };
  const near = (c: number[], t: number[], d: number) => c.every((v, i) => Math.abs(v - t[i]) <= d);
  const bg = at(bgX), key = at(keyX);
  return (near(bg, [209, 212, 217], 8) && near(key, [255, 255, 255], 6)) || (near(bg, [43, 43, 43], 8) && near(key, [107, 107, 107], 8));
}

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
      const row: Row = { device, variant, id: state.id, section: state.section, status: 'ok', mismatch: null, layout: null, keyboard: false, size: null, webSize: null };
      rows.push(row);
      if (!existsSync(ref)) { row.status = 'missing-uikit'; continue; }
      if (!existsSync(web)) { row.status = 'missing-web'; continue; }
      const a = PNG.sync.read(readFileSync(ref)), b = PNG.sync.read(readFileSync(web));
      row.size = [a.width, a.height];
      row.keyboard = hasKeyboard(a, device);
      row.webSize = [b.width, b.height];
      if (a.width !== b.width || a.height !== b.height) { row.status = 'size'; continue; }
      const diff = new PNG({ width: a.width, height: a.height });
      const count = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1, includeAA: false, alpha: 0.25 });
      row.mismatch = Math.round((count / (a.width * a.height)) * 10000) / 100;
      row.layout = layoutMismatch(a, b, diff);
      const out = join(reportDir, 'diff', device, variant, `${state.id}.png`);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, PNG.sync.write(half(diff)));
    }
  }
}

// report.json (committed): numbers only.
const compared = rows.filter((r) => r.mismatch !== null);
const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 100) / 100 : null);
const byState = new Map<string, Row[]>();
for (const r of compared) byState.set(r.id, [...(byState.get(r.id) ?? []), r]);
const states = [...byState].map(([id, rs]) => ({
  id, keyboardLimited: rs.some((r) => r.keyboard),
  meanLayoutMismatch: mean(rs.map((r) => r.layout!)), meanMismatch: mean(rs.map((r) => r.mismatch!)), worstLayout: Math.max(...rs.map((r) => r.layout!)),
})).sort((x, y) => Number(x.keyboardLimited) - Number(y.keyboardLimited) || y.meanLayoutMismatch! - x.meanLayoutMismatch!);
const ranked = states.filter((s) => !s.keyboardLimited);
const rankedIds = new Set(ranked.map((s) => s.id));
const summary: Record<string, Record<string, unknown>> = {};
for (const r of rows) {
  const s = (summary[r.device] ??= {}) as Record<string, { compared: number; meanLayoutMismatch: number | null; meanMismatch: number | null; missing: string[]; sizeMismatch: string[] }>;
  const v = (s[r.variant] ??= { compared: 0, meanLayoutMismatch: null, meanMismatch: null, missing: [], sizeMismatch: [] });
  if (r.status === 'missing-web' || r.status === 'missing-uikit') v.missing.push(`${r.id} (${r.status})`);
  if (r.status === 'size') v.sizeMismatch.push(r.id);
  if (r.mismatch !== null) v.compared++;
}
for (const [device, vs] of Object.entries(summary)) for (const [variant, v] of Object.entries(vs)) {
  const rs = compared.filter((r) => r.device === device && r.variant === variant && rankedIds.has(r.id));
  (v as { meanMismatch: number | null }).meanMismatch = mean(rs.map((r) => r.mismatch!));
  (v as { meanLayoutMismatch: number | null }).meanLayoutMismatch = mean(rs.map((r) => r.layout!));
}
const report = {
  generated: new Date().toISOString(),
  method: {
    mismatch: 'pixelmatch, threshold 0.1, antialiasing ignored: differing pixels / all pixels, in %',
    layoutMismatch: 'differing pixels with no matching colour (pixelmatch YIQ distance, threshold 0.1) within 2 device pixels in the other image, either way / all pixels, in %; ranks the states',
  },
  overall: (() => {
    const rs = compared.filter((r) => rankedIds.has(r.id));
    return { shots: rows.length, compared: compared.length, ranked: rs.length, keyboardLimitedStates: states.length - ranked.length,
      meanLayoutMismatch: mean(rs.map((r) => r.layout!)), meanMismatch: mean(rs.map((r) => r.mismatch!)) };
  })(),
  summary,
  states,
  shots: Object.fromEntries(rows.map((r) => [`${r.device}/${r.variant}/${r.id}`, r.status === 'ok' ? { layout: r.layout, mismatch: r.mismatch, ...(r.keyboard ? { keyboard: true } : {}) } : r.status])),
};
writeFileSync(join(parity, 'report.json'), JSON.stringify(report, null, 2) + '\n');

// index.html (local): UIKit | web | diff, worst first.
mkdirSync(reportDir, { recursive: true });
const rel = (p: string) => relative(reportDir, p).split('\\').join('/');
const sorted = [...rows].sort((x, y) => Number(x.keyboard) - Number(y.keyboard) || (y.layout ?? 101) - (x.layout ?? 101));
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const html = `<!doctype html><meta charset="utf-8"><title>Parity report</title>
<style>body{font:13px -apple-system,system-ui,sans-serif;margin:16px;background:#f2f2f7}h1{font-size:20px}
.row{background:#fff;border-radius:10px;padding:10px;margin:0 0 14px}.row h2{font-size:14px;margin:0 0 6px}
.imgs{display:flex;gap:8px}.imgs figure{margin:0}.imgs img{height:420px;border:1px solid #ddd}figcaption{color:#666}
.bad{color:#c00}</style>
<h1>Parity: UIKit vs web — ${compared.length} of ${rows.length} shots compared; ranked (not keyboard-limited): mean layout mismatch ${report.overall.meanLayoutMismatch}% (pixel mismatch ${report.overall.meanMismatch}%)</h1>
${sorted.map((r) => `<div class="row"><h2>${esc(r.id)} · ${r.device} · ${r.variant} · §${esc(r.section)} — <span class="${(r.layout ?? 100) > 3 && !r.keyboard ? 'bad' : ''}">${r.mismatch !== null ? `layout ${r.layout}% · pixels ${r.mismatch}%${r.keyboard ? ' · keyboard-limited' : ''}` : r.status}</span></h2>
<div class="imgs"><figure><img loading="lazy" src="${rel(join(parity, 'uikit', r.device, r.variant, `${r.id}.png`))}"><figcaption>UIKit</figcaption></figure>
<figure><img loading="lazy" src="${rel(join(here, r.device, r.variant, `${r.id}.png`))}"><figcaption>web</figcaption></figure>
${r.mismatch !== null ? `<figure><img loading="lazy" src="diff/${r.device}/${r.variant}/${r.id}.png"><figcaption>diff</figcaption></figure>` : ''}</div></div>`).join('\n')}`;
writeFileSync(join(reportDir, 'index.html'), html);
console.log(`compared ${compared.length}/${rows.length}; mean layout mismatch ${report.overall.meanLayoutMismatch}%, pixel mismatch ${report.overall.meanMismatch}%`);
console.log('worst states (layout):', ranked.slice(0, 20).map((s) => `${s.id} ${s.meanLayoutMismatch}%`).join(', '));
console.log('keyboard-limited:', states.filter((s) => s.keyboardLimited).map((s) => s.id).join(', '));
