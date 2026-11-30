/**
 * Compares the web parity capture with the UIKit reference set, state by state and variant by variant:
 * size check, pixel mismatch (pixelmatch, antialiasing ignored), a diff image, and a layout mismatch.
 *
 * Pixel mismatch counts every differing pixel, so sub-point text offsets and font rasterisation alone cost 4–7%.
 * Layout mismatch keeps only those differing pixels for which the other image has no matching colour (pixelmatch's
 * YIQ distance, same threshold) within 2 device pixels, in either direction: rasterisation and small offsets drop
 * out, while missing, extra or moved content stays. It's a subset of the pixel mismatch. States are ranked by it.
 *
 * Anchors: where both sides exported element frames (`<id>.json`: the UIKit capture's XCUIElements, the web capture's
 * accessibility tree), text and controls are matched by type and label and compared in points: dx, dy, dw, dh, the
 * max |Δ| per shot for text and for controls, and the unmatched elements on either side. plan.md §4's bar is ≤ 1 pt;
 * states rank by their max anchor delta. Variants are light and dark, at iOS's default settings (the kit has no Dynamic
 * Type, Bold Text or Increase Contrast).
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
  variants: Record<string, { appearance: 'light' | 'dark' }>;
  states: { id: string; section: string; description: string; devices: string[] }[];
};
const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) args.set(process.argv[i].slice(2), process.argv[i + 1] ?? '');
const only = (key: string) => (args.get(key) ? new Set(args.get(key)!.split(',')) : null);
const devicesWanted = only('device'), variantsWanted = only('variant'), statesWanted = only('state');

interface Row { device: string; variant: string; id: string; section: string; status: 'ok' | 'missing-web' | 'missing-uikit' | 'size'; mismatch: number | null; layout: number | null; keyboard: boolean; size: [number, number] | null; webSize: [number, number] | null; anchors: AnchorResult | null }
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

// MARK: - Anchors (text and control frames, plan.md §4's 1 pt bar)

type Frame = [number, number, number, number];
interface FrameEl { type: string; label: string; identifier: string; value: string | null; frame: Frame; lines?: number; align?: string; covered?: boolean }
interface Anchor {
  /** text and control anchors gate (≤ 1 pt); container frames (cells, bars) are reported but don't. */
  kind: 'text' | 'control' | 'container'; type: string; label: string; uikit: Frame; web: Frame;
  dx: number; dy: number; dw: number | null; dh: number;
  /** Why a width isn't compared: wrapped text, a centred label, or a UILabel stretched wider than its text. */
  note?: 'wrapped' | 'centred' | 'stretched';
}
interface AnchorResult {
  anchors: Anchor[];
  unmatchedUIKit: { type: string; label: string; frame: Frame }[];
  unmatchedWeb: { type: string; label: string; frame: Frame }[];
  maxText: number; maxControl: number; maxContainer: number; max: number; over1: number;
}
const containerTypes = new Set(['cell', 'navigationBar', 'tabBar']);

/** The element types both sides export; others in the XCUIElement dump (image, other, window…) aren't compared. */
const anchorTypes = new Set(['staticText', 'button', 'link', 'textField', 'secureTextField', 'searchField', 'textView', 'switch', 'cell', 'navigationBar', 'tabBar', 'segmentedControl']);
const typeKey = (t: string) => (t === 'searchField' || t === 'secureTextField' ? 'textField' : t);

/** An element export (`{ elements: [...] }` or a bare array; frames as [x, y, w, h] or { x, y, width, height }). */
function loadElements(path: string): FrameEl[] | null {
  if (!existsSync(path)) return null;
  const raw = JSON.parse(readFileSync(path, 'utf8')) as unknown;
  const list = (Array.isArray(raw) ? raw : (raw as { elements?: unknown[] }).elements ?? []) as Record<string, unknown>[];
  return list.map((e) => {
    const f = e.frame as Frame | { x: number; y: number; width: number; height: number };
    const frame: Frame = Array.isArray(f) ? f : [f.x, f.y, f.width, f.height];
    // A navigation bar's title is its identifier in XCUITest (its label is empty).
    const type = String(e.type ?? e.elementType ?? '');
    const label = String(e.label ?? '') || (type === 'navigationBar' ? String(e.identifier ?? '') : '');
    return { type, label, identifier: String(e.identifier ?? ''), value: (e.value ?? null) as string | null,
      frame, lines: e.lines as number | undefined, align: e.align as string | undefined, covered: e.covered as boolean | undefined };
  }).filter((e) => anchorTypes.has(e.type) && e.frame.every((v) => Number.isFinite(v) && Math.abs(v) < 1e5) && e.frame[2] > 0 && e.frame[3] > 0);
}

const normLabel = (s: string) => s.replace(/^\s*[•◦▪]\s*|^\s*-\s+/, '').toLowerCase().replace(/[\s\u00a0\u2028]+/g, ' ').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').trim();
const centre = (f: Frame) => [f[0] + f[2] / 2, f[1] + f[3] / 2];
const distance = (a: Frame, b: Frame) => { const [ax, ay] = centre(a), [bx, by] = centre(b); return Math.hypot(ax - bx, ay - by); };
const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Matches UIKit elements to web elements: same type and label (case- and whitespace-insensitive), the nearest when
 * there are several (within 50 pt when a label repeats, so a day number doesn't pair with a distant badge); then cells
 * and buttons by label prefix; then bars by type; then unlabelled elements of the same type and a similar size within
 * 40 pt. Web elements under a presentation (covered) never match: XCUITest doesn't list what a menu or sheet covers.
 * Text compares as the harness does: no width for wrapped text or a centred label (centres compare instead), nor for a
 * UILabel stretched wider than its text.
 */
function matchAnchors(uikit: FrameEl[], web: FrameEl[]): AnchorResult {
  const used = new Set<number>();
  const anchors: Anchor[] = [];
  const unmatchedUIKit: AnchorResult['unmatchedUIKit'] = [];
  const pick = (u: FrameEl, accept: (w: FrameEl) => boolean, maxDistance = Infinity, as = typeKey(u.type)) => {
    let best = -1, bestD = Infinity;
    web.forEach((w, i) => {
      if (used.has(i) || w.covered || typeKey(w.type) !== as || !accept(w)) return;
      const d = distance(u.frame, w.frame);
      if (d <= maxDistance && d < bestD) { best = i; bestD = d; }
    });
    return best;
  };
  const count = (xs: FrameEl[], u: FrameEl, want: string) => xs.filter((x) => typeKey(x.type) === typeKey(u.type) && normLabel(x.label) === want).length;
  const similarSize = (a: Frame, b: Frame) => Math.abs(a[2] - b[2]) <= Math.max(8, 0.25 * a[2]) && Math.abs(a[3] - b[3]) <= Math.max(8, 0.25 * a[3]);
  for (const u of uikit) {
    const want = normLabel(u.label);
    const repeated = !!want && (count(uikit, u, want) > 1 || count(web.filter((w) => !w.covered), u, want) > 1);
    let i = want ? pick(u, (w) => normLabel(w.label) === want, repeated ? 50 : Infinity) : -1;
    if (i < 0 && want && (u.type === 'cell' || u.type === 'button')) {
      i = pick(u, (w) => { const l = normLabel(w.label); return !!l && (want.startsWith(l) || l.startsWith(want)); }, 50);
    }
    if (i < 0 && (u.type === 'navigationBar' || u.type === 'tabBar' || u.type === 'segmentedControl')) i = pick(u, () => true, 60);
    // A non-editable UITextView lists each paragraph as a labelled textView; the web exports those as static texts.
    if (i < 0 && want && u.type === 'textView') i = pick(u, (w) => normLabel(w.label) === want, 50, 'staticText');
    if (i < 0 && !want) i = pick(u, (w) => similarSize(u.frame, w.frame), 40);
    if (i < 0) {
      // Unlabelled containers (a menu row's cell, a text view's frame) aren't anchors on their own.
      if (!want && (u.type === 'cell' || u.type === 'textView' || u.type === 'navigationBar')) continue;
      unmatchedUIKit.push({ type: u.type, label: u.label, frame: u.frame });
      continue;
    }
    used.add(i);
    const w = web[i];
    const text = u.type === 'staticText' || w.type === 'staticText';
    let note: Anchor['note'];
    let dx = w.frame[0] - u.frame[0], dw: number | null = w.frame[2] - u.frame[2];
    if (text) {
      const lineH = w.frame[3] / Math.max(1, w.lines ?? 1);
      if ((w.lines ?? 1) > 1 || u.frame[3] > lineH * 1.6) { note = 'wrapped'; dw = null; }
      if (w.align === 'center') { note = 'centred'; dx = centre(w.frame)[0] - centre(u.frame)[0]; dw = null; }
      else if (!note && u.frame[2] - w.frame[2] > 8) { note = 'stretched'; dw = null; }
    }
    anchors.push({ kind: text ? 'text' : containerTypes.has(u.type) ? 'container' : 'control', type: u.type, label: u.label, uikit: u.frame, web: w.frame,
      dx: r2(dx), dy: r2(w.frame[1] - u.frame[1]), dw: dw === null ? null : r2(dw), dh: r2(w.frame[3] - u.frame[3]), ...(note ? { note } : {}) });
  }
  const unmatchedWeb = web.filter((w, i) => !used.has(i) && !w.covered).map((w) => ({ type: w.type, label: w.label, frame: w.frame }));
  const worst = (a: Anchor) => Math.max(Math.abs(a.dx), Math.abs(a.dy), Math.abs(a.dw ?? 0), Math.abs(a.dh));
  const maxOf = (kind: Anchor['kind']) => r2(anchors.filter((a) => a.kind === kind).reduce((m, a) => Math.max(m, worst(a)), 0));
  const maxText = maxOf('text'), maxControl = maxOf('control'), maxContainer = maxOf('container');
  return { anchors, unmatchedUIKit, unmatchedWeb, maxText, maxControl, maxContainer, max: Math.max(maxText, maxControl),
    over1: anchors.filter((a) => a.kind !== 'container' && worst(a) > 1).length };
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
      if (!state.devices.includes(device)) continue;
      if (statesWanted && !statesWanted.has(state.id)) continue;
      const ref = join(parity, 'uikit', device, variant, `${state.id}.png`);
      const web = join(here, device, variant, `${state.id}.png`);
      const row: Row = { device, variant, id: state.id, section: state.section, status: 'ok', mismatch: null, layout: null, keyboard: false, size: null, webSize: null, anchors: null };
      rows.push(row);
      const uikitElements = loadElements(ref.replace(/\.png$/, '.json')), webElements = loadElements(web.replace(/\.png$/, '.json'));
      if (uikitElements && webElements) row.anchors = matchAnchors(uikitElements, webElements);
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
// Anchors: per state, the worst shot's max |Δ| (and at default sizes); states rank by it.
const anchorStates = [...byState].map(([id, rs]) => {
  const withAnchors = rs.filter((r) => r.anchors);
  if (!withAnchors.length) return null;
  const maxOf = (xs: Row[], k: 'max' | 'maxText' | 'maxControl') => xs.length ? Math.max(...xs.map((r) => r.anchors![k])) : null;
  return { id, keyboardLimited: rs.some((r) => r.keyboard), shots: withAnchors.length, maxAnchor: maxOf(withAnchors, 'max'), maxText: maxOf(withAnchors, 'maxText'),
    maxControl: maxOf(withAnchors, 'maxControl'),
    over1: withAnchors.reduce((n, r) => n + r.anchors!.over1, 0),
    unmatchedUIKit: withAnchors.reduce((n, r) => n + r.anchors!.unmatchedUIKit.length, 0), unmatchedWeb: withAnchors.reduce((n, r) => n + r.anchors!.unmatchedWeb.length, 0) };
}).filter((s): s is NonNullable<typeof s> => s !== null).sort((x, y) => Number(x.keyboardLimited) - Number(y.keyboardLimited) || y.maxAnchor! - x.maxAnchor!);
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
  const rs = compared.filter((r) => r.device === device && r.variant === variant && (rankedIds.has(r.id) || !variant.endsWith('-default')));
  (v as { meanMismatch: number | null }).meanMismatch = mean(rs.map((r) => r.mismatch!));
  (v as { meanLayoutMismatch: number | null }).meanLayoutMismatch = mean(rs.map((r) => r.layout!));
}
const report = {
  generated: new Date().toISOString(),
  method: {
    mismatch: 'pixelmatch, threshold 0.1, antialiasing ignored: differing pixels / all pixels, in %',
    layoutMismatch: 'differing pixels with no matching colour (pixelmatch YIQ distance, threshold 0.1) within 2 device pixels in the other image, either way / all pixels, in %',
    anchors: 'XCUIElement frames vs the web accessibility tree, matched by type and label (nearest of duplicates); max |dx|, |dy|, |dw|, |dh| in points, widths skipped for wrapped, centred or stretched text; bar ≤ 1 pt; ranks the states',
  },
  overall: (() => {
    const rs = compared.filter((r) => rankedIds.has(r.id));
    return { shots: rows.length, compared: compared.length, ranked: rs.length, keyboardLimitedStates: states.length - ranked.length,
      meanLayoutMismatch: mean(rs.map((r) => r.layout!)), meanMismatch: mean(rs.map((r) => r.mismatch!)) };
  })(),
  summary,
  anchors: {
    shotsWithFrames: rows.filter((r) => r.anchors).length,
    within1pt: anchorStates.filter((s) => !s.keyboardLimited && (s.maxAnchor ?? 0) <= 1).length,
    states: anchorStates,
  },
  states,
  shots: Object.fromEntries(rows.map((r) => [`${r.device}/${r.variant}/${r.id}`, r.status === 'ok' ? { layout: r.layout, mismatch: r.mismatch, ...(r.keyboard ? { keyboard: true } : {}),
    ...(r.anchors ? { anchors: { max: r.anchors.max, text: r.anchors.maxText, control: r.anchors.maxControl, container: r.anchors.maxContainer, matched: r.anchors.anchors.length, over1: r.anchors.over1,
      unmatchedUIKit: r.anchors.unmatchedUIKit.length, unmatchedWeb: r.anchors.unmatchedWeb.length } } : {}) } : r.status])),
};
writeFileSync(join(parity, 'report.json'), JSON.stringify(report, null, 2) + '\n');

// index.html (local): UIKit | web | diff, worst first.
mkdirSync(reportDir, { recursive: true });
const rel = (p: string) => relative(reportDir, p).split('\\').join('/');
const sorted = [...rows].sort((x, y) => Number(x.keyboard) - Number(y.keyboard) || (y.anchors?.max ?? -1) - (x.anchors?.max ?? -1) || (y.layout ?? 101) - (x.layout ?? 101));
const fmt = (f: Frame) => f.map((n) => n.toFixed(1)).join(', ');
const anchorTable = (a: AnchorResult) => {
  const worst = (x: Anchor) => Math.max(Math.abs(x.dx), Math.abs(x.dy), Math.abs(x.dw ?? 0), Math.abs(x.dh));
  const rowsHtml = [...a.anchors].sort((x, y) => worst(y) - worst(x)).map((x) => `<tr class="${worst(x) > 1 ? 'off' : ''}"><td>${x.type}</td><td>${esc(x.label.slice(0, 60))}</td>
    <td>${fmt(x.uikit)}</td><td>${fmt(x.web)}</td><td>${x.dx}</td><td>${x.dy}</td><td>${x.dw ?? '–'}</td><td>${x.dh}</td><td>${x.note ?? ''}</td></tr>`).join('');
  const un = (side: string, xs: { type: string; label: string; frame: Frame }[]) => xs.length
    ? `<p class="un">Unmatched ${side} (${xs.length}): ${xs.map((x) => `${x.type} “${esc(x.label.slice(0, 40))}” [${fmt(x.frame)}]`).join(' · ')}</p>` : '';
  return `<details><summary>anchors: max ${a.max} pt (text ${a.maxText}, controls ${a.maxControl}; containers ${a.maxContainer}, not gated); ${a.over1} over 1 pt; ${a.anchors.length} matched; unmatched UIKit ${a.unmatchedUIKit.length}, web ${a.unmatchedWeb.length}</summary>
    <table class="anchors"><tr><th>type</th><th>label</th><th>UIKit frame</th><th>web frame</th><th>Δx</th><th>Δy</th><th>Δw</th><th>Δh</th><th></th></tr>${rowsHtml}</table>
    ${un('UIKit', a.unmatchedUIKit)}${un('web', a.unmatchedWeb)}</details>`;
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const html = `<!doctype html><meta charset="utf-8"><title>Parity report</title>
<style>body{font:13px -apple-system,system-ui,sans-serif;margin:16px;background:#f2f2f7}h1{font-size:20px}
.row{background:#fff;border-radius:10px;padding:10px;margin:0 0 14px}.row h2{font-size:14px;margin:0 0 6px}
.imgs{display:flex;gap:8px}.imgs figure{margin:0}.imgs img{height:420px;border:1px solid #ddd}figcaption{color:#666}
.bad{color:#c00}table.anchors{border-collapse:collapse;margin:6px 0;font-size:12px}table.anchors td,table.anchors th{border:1px solid #ddd;padding:2px 5px;text-align:left}
tr.off{background:#fee}.un{color:#a40;font-size:12px}</style>
<h1>Parity: UIKit vs web — ${compared.length} of ${rows.length} shots compared; ranked (not keyboard-limited): mean layout mismatch ${report.overall.meanLayoutMismatch}% (pixel mismatch ${report.overall.meanMismatch}%)</h1>
${sorted.map((r) => `<div class="row"><h2>${esc(r.id)} · ${r.device} · ${r.variant} · §${esc(r.section)} — <span class="${(r.layout ?? 100) > 3 && !r.keyboard ? 'bad' : ''}">${r.mismatch !== null ? `layout ${r.layout}% · pixels ${r.mismatch}%${r.keyboard ? ' · keyboard-limited' : ''}` : r.status}</span></h2>
<div class="imgs"><figure><img loading="lazy" src="${rel(join(parity, 'uikit', r.device, r.variant, `${r.id}.png`))}"><figcaption>UIKit</figcaption></figure>
<figure><img loading="lazy" src="${rel(join(here, r.device, r.variant, `${r.id}.png`))}"><figcaption>web</figcaption></figure>
${r.mismatch !== null ? `<figure><img loading="lazy" src="diff/${r.device}/${r.variant}/${r.id}.png"><figcaption>diff</figcaption></figure>` : ''}</div>
${r.anchors ? anchorTable(r.anchors) : ''}</div>`).join('\n')}`;
writeFileSync(join(reportDir, 'index.html'), html);
// anchors.json (local): every shot's matched anchors and unmatched elements, for analysis.
writeFileSync(join(reportDir, 'anchors.json'), JSON.stringify(Object.fromEntries(rows.filter((r) => r.anchors).map((r) => [`${r.device}/${r.variant}/${r.id}`, r.anchors])), null, 1));
console.log(`compared ${compared.length}/${rows.length}; mean layout mismatch ${report.overall.meanLayoutMismatch}%, pixel mismatch ${report.overall.meanMismatch}%`);
console.log('worst states (layout):', ranked.slice(0, 20).map((s) => `${s.id} ${s.meanLayoutMismatch}%`).join(', '));
console.log('keyboard-limited:', states.filter((s) => s.keyboardLimited).map((s) => s.id).join(', '));
if (anchorStates.length) {
  console.log(`anchors: ${report.anchors.shotsWithFrames} shots with frames; ${report.anchors.within1pt} ranked states within 1 pt`);
  console.log('worst states (max anchor Δ, pt):', anchorStates.filter((s) => !s.keyboardLimited).slice(0, 20).map((s) => `${s.id} ${s.maxAnchor}`).join(', '));
}
