/**
 * Diffs uikit-lit against UIKit, fixture by fixture:
 *  - anchors: every UILabel (matched to the web text run with the same text) and every
 *    symbol UIImageView (matched by symbol name) → Δx, Δy, Δw, Δh, font size/weight, color
 *  - root size
 *  - pixels: pixelmatch over the overlapping area of the two snapshots (same scale)
 * Writes <report>/summary.json and a browsable <report>/index.html.
 *
 *   tsx harness/compare.ts --uikit probe-out --web probe-out/web --report probe-out/report
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const args = Object.fromEntries(process.argv.slice(2).reduce<[string, string][]>((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]);
  return acc;
}, []));
const uikitDir = args.uikit ?? 'probe-out';
const webDir = args.web ?? join(uikitDir, 'web');
const reportDir = args.report ?? join(uikitDir, 'report');

type Rect = [number, number, number, number];
interface UINode { class: string; frame: Rect; label?: { text: string; textAlignment?: number; font: { pointSize: number; weight: number; lineHeight: number }; textColor?: { hex: string } };
  image?: { description: string; size: [number, number] }; subviews?: UINode[]; hidden?: boolean; alpha?: number }
interface WebText { text: string; rect: Rect; fontSize: number; fontWeight: number; color: string; letterSpacing: string }
interface WebImage { name: string | null; rect: Rect }

const uikitWeightToCSS = (w: number) => {
  const table: [number, number][] = [[-0.8, 100], [-0.6, 200], [-0.4, 300], [0, 400], [0.23, 500], [0.3, 600], [0.4, 700], [0.56, 800], [0.62, 900]];
  return table.reduce((a, b) => (Math.abs(b[0] - w) < Math.abs(a[0] - w) ? b : a))[1];
};
const symbolName = (desc: string) => /symbol\((?:system|private): ([^)]+)\)/.exec(desc)?.[1] ?? null;
const cssToHex = (c: string) => {
  const m = /rgba?\(([^)]+)\)/.exec(c);
  if (!m) return c;
  const [r, g, b, a = '1'] = m[1].split(/[,\s/]+/).filter(Boolean);
  const h = (n: number) => Math.round(n).toString(16).padStart(2, '0').toUpperCase();
  return `#${h(+r)}${h(+g)}${h(+b)}${h(+a * 255)}`;
};

function collect(n: UINode, labels: UINode[], images: UINode[], hiddenAncestor = false) {
  const hidden = hiddenAncestor || n.hidden === true || n.alpha === 0;
  // UIKit parks offscreen/unlaid-out labels at ±FLT_MAX — not real geometry.
  const sane = n.frame.every((v) => Math.abs(v) < 1e6);
  if (!hidden && sane && n.label && n.label.text) labels.push(n);
  if (!hidden && n.image && symbolName(n.image.description)) images.push(n);
  n.subviews?.forEach((s) => collect(s, labels, images, hidden));
}

function padPNG(img: PNG, [l, t, r, b]: number[]): PNG {
  if (!l && !t && !r && !b) return img;
  const o = new PNG({ width: img.width + l + r, height: img.height + t + b });
  for (let y = 0; y < img.height; y++) img.data.copy(o.data, ((y + t) * o.width + l) * 4, y * img.width * 4, (y + 1) * img.width * 4);
  return o;
}

/** Composite over an opaque colour: where a full-screen UIKit snapshot is transparent, the window has no
 *  background and the device shows its (black) screen — pixelmatch would otherwise blend it with white. */
function flatten(img: PNG, rgb: [number, number, number]): PNG {
  for (let i = 0; i < img.data.length; i += 4) {
    const a = img.data[i + 3] / 255;
    if (a === 1) continue;
    for (let c = 0; c < 3; c++) img.data[i + c] = Math.round(img.data[i + c] * a + rgb[c] * (1 - a));
    img.data[i + 3] = 255;
  }
  return img;
}

/** Screen size in pixels (probe devices: iPad Pro 13" M4 @2x, iPhone 16 Pro @3x). */
const DEVICE_PX = { pad: [2064, 2752], phone: [1206, 2622] } as const satisfies Record<string, [number, number]>;

function pixelDiff(a: string, b: string, out: string, padB: number[] = [0, 0, 0, 0], screen?: [number, number]): { mismatch: number; sizeA: [number, number]; sizeB: [number, number] } | null {
  if (!existsSync(a) || !existsSync(b)) return null;
  let A = PNG.sync.read(readFileSync(a));
  if (screen && A.width === screen[0] && A.height === screen[1]) A = flatten(A, [0, 0, 0]);
  const B = padPNG(PNG.sync.read(readFileSync(b)), padB);
  const w = Math.min(A.width, B.width), h = Math.min(A.height, B.height);
  const crop = (img: PNG) => {
    const o = new PNG({ width: w, height: h });
    for (let y = 0; y < h; y++) img.data.copy(o.data, y * w * 4, y * img.width * 4, y * img.width * 4 + w * 4);
    return o;
  };
  const ca = crop(A), cb = crop(B);
  const diff = new PNG({ width: w, height: h });
  const n = pixelmatch(ca.data, cb.data, diff.data, w, h, { threshold: 0.12, includeAA: false });
  writeFileSync(out, PNG.sync.write(diff));
  return { mismatch: Math.round((n / (w * h)) * 10000) / 100, sizeA: [A.width, A.height], sizeB: [B.width, B.height] };
}

mkdirSync(join(reportDir, 'img'), { recursive: true });
const summary: Record<string, unknown> = {};
const rows: string[] = [];

for (const idiom of ['pad', 'phone']) {
  const dumpPath = join(uikitDir, idiom, 'dump.json');
  const geoPath = join(webDir, idiom, 'geometry.json');
  if (!existsSync(dumpPath) || !existsSync(geoPath)) { console.warn(`skip ${idiom}: missing ${existsSync(dumpPath) ? geoPath : dumpPath}`); continue; }
  const dump = JSON.parse(readFileSync(dumpPath, 'utf8'));
  const geo = JSON.parse(readFileSync(geoPath, 'utf8'));
  const result: Record<string, unknown> = {};
  for (const [id, fx] of Object.entries<any>(dump.fixtures ?? {})) {
    const web = geo[id];
    if (!fx.tree || !web || web.error) { result[id] = { error: fx.error ?? web?.error ?? 'missing' }; continue; }
    const labels: UINode[] = []; const images: UINode[] = [];
    collect(fx.tree, labels, images);
    const used = new Set<number>();
    const dist = (a: Rect, b: Rect) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const anchors = labels.map((l) => {
      // Nearest unused web text run with the same text (case-insensitive: UIKit bakes text transforms into the string).
      const want = l.label!.text.trim().toLowerCase();
      let idx = -1; let best = Infinity;
      (web.texts as WebText[]).forEach((t, i) => { if (!used.has(i) && t.text.toLowerCase() === want) { const d = dist(t.rect, l.frame); if (d < best) { best = d; idx = i; } } });
      if (idx < 0) return { kind: 'label', text: l.label!.text, missing: true, uikit: l.frame };
      used.add(idx);
      const t = web.texts[idx] as WebText;
      // Centre-aligned labels are wider than their text in UIKit; compare their centres instead.
      const centred = l.label!.textAlignment === 1 && l.frame[2] - t.rect[2] > 2;
      // A wrapped label's UIKit frame is its layout width (it fills its column), not its longest line's: heights and
      // positions still compare, widths can't. Line breaks show up in the height.
      const wrapped = l.frame[3] > l.label!.font.lineHeight * 1.5 && l.frame[2] > t.rect[2];
      return {
        kind: 'label', text: l.label!.text, uikit: l.frame, web: t.rect, ...(wrapped ? { wrapped: true } : {}),
        dx: centred ? +((t.rect[0] + t.rect[2] / 2) - (l.frame[0] + l.frame[2] / 2)).toFixed(2) : +(t.rect[0] - l.frame[0]).toFixed(2), dy: +(t.rect[1] - l.frame[1]).toFixed(2), dw: centred || wrapped ? 0 : +(t.rect[2] - l.frame[2]).toFixed(2), dh: +(t.rect[3] - l.frame[3]).toFixed(2),
        fontSize: [l.label!.font.pointSize, t.fontSize], fontWeight: [uikitWeightToCSS(l.label!.font.weight), t.fontWeight],
        color: [l.label!.textColor?.hex ?? null, cssToHex(t.color)],
      };
    });
    const usedImg = new Set<number>();
    const symbolAnchors = images.map((im) => {
      const name = symbolName(im.image!.description);
      let idx = -1; let bestD = Infinity;
      (web.images as WebImage[]).forEach((w, i) => { if (!usedImg.has(i) && w.name === name) { const d = dist(w.rect, im.frame); if (d < bestD) { bestD = d; idx = i; } } });
      if (idx < 0) return { kind: 'symbol', name, missing: true, uikit: im.frame };
      usedImg.add(idx);
      const w = web.images[idx] as WebImage;
      return { kind: 'symbol', name, uikit: im.frame, web: w.rect, dx: +(w.rect[0] - im.frame[0]).toFixed(2), dy: +(w.rect[1] - im.frame[1]).toFixed(2), dw: +(w.rect[2] - im.frame[2]).toFixed(2), dh: +(w.rect[3] - im.frame[3]).toFixed(2) };
    });
    const pix: Record<string, unknown> = {};
    for (const style of ['light', 'dark']) {
      const a = join(uikitDir, idiom, 'snapshots', `${id}-${style}.png`);
      const b = join(webDir, idiom, 'snapshots', `${id}-${style}.png`);
      const base = `${idiom}-${id}-${style}`;
      const scale = idiom === 'pad' ? 2 : 3;
      const pad = ((web.clipPad ?? [0, 0, 0, 0]) as number[]).map((v) => Math.round(v * scale));
      const scr = DEVICE_PX[idiom as 'pad' | 'phone'];
      const d = pixelDiff(a, b, join(reportDir, 'img', `${base}-diff.png`), pad, scr);
      if (existsSync(a)) copyFileSync(a, join(reportDir, 'img', `${base}-uikit.png`));
      if (existsSync(b)) copyFileSync(b, join(reportDir, 'img', `${base}-web.png`));
      pix[style] = d;
    }
    const all = [...anchors, ...symbolAnchors].filter((a: any) => !a.missing) as any[];
    const maxDelta = all.reduce((m, a) => Math.max(m, Math.abs(a.dx), Math.abs(a.dy), Math.abs(a.dw), Math.abs(a.dh)), 0);
    const rootSize = { uikit: [fx.tree.frame[2], fx.tree.frame[3]], web: [web.root[2], web.root[3]] };
    result[id] = { rootSize, maxDelta: +maxDelta.toFixed(2), missing: [...anchors, ...symbolAnchors].filter((a: any) => a.missing).length, anchors, symbols: symbolAnchors, pixels: pix };
    const lightPix = (pix.light as any)?.mismatch;
    rows.push(`<tr><td>${idiom}</td><td><a href="#${idiom}-${id}">${id}</a></td><td>${rootSize.uikit.join('×')}</td><td>${rootSize.web.map((n: number) => n.toFixed(1)).join('×')}</td>
      <td class="${maxDelta > 1 ? 'bad' : 'ok'}">${maxDelta.toFixed(2)}</td><td>${(result[id] as any).missing}</td><td class="${lightPix > 5 ? 'bad' : 'ok'}">${lightPix ?? '–'}%</td></tr>`);
  }
  summary[idiom] = result;
}

writeFileSync(join(reportDir, 'summary.json'), JSON.stringify(summary, null, 2));
const detail = Object.entries(summary).flatMap(([idiom, res]) => Object.entries(res as Record<string, any>).map(([id, r]) => `
  <section id="${idiom}-${id}"><h2>${idiom} · ${id}</h2>
  ${['light', 'dark'].map((s) => `<div class="imgs"><figure><img src="img/${idiom}-${id}-${s}-uikit.png"><figcaption>UIKit ${s}</figcaption></figure>
    <figure><img src="img/${idiom}-${id}-${s}-web.png"><figcaption>uikit-lit ${s}</figcaption></figure>
    <figure><img src="img/${idiom}-${id}-${s}-diff.png"><figcaption>diff ${r.pixels?.[s]?.mismatch ?? '–'}%</figcaption></figure></div>`).join('')}
  <table><tr><th>anchor</th><th>UIKit frame</th><th>web frame</th><th>Δx</th><th>Δy</th><th>Δw</th><th>Δh</th><th>font (uikit/web)</th><th>color (uikit/web)</th></tr>
  ${[...(r.anchors ?? []), ...(r.symbols ?? [])].map((a: any) => `<tr class="${a.missing ? 'bad' : ''}"><td>${a.kind}: ${a.text ?? a.name}</td><td>${a.uikit?.join(', ')}</td><td>${a.web?.join(', ') ?? 'MISSING'}</td>
    <td>${a.dx ?? ''}</td><td>${a.dy ?? ''}</td><td>${a.dw ?? ''}</td><td>${a.dh ?? ''}</td><td>${a.fontSize ? `${a.fontSize.join('/')} · ${a.fontWeight.join('/')}` : ''}</td><td>${a.color?.join(' / ') ?? ''}</td></tr>`).join('')}
  </table></section>`)).join('');
writeFileSync(join(reportDir, 'index.html'), `<!doctype html><meta charset="utf-8"><title>uikit-lit fidelity report</title>
<style>body{font:13px -apple-system,system-ui;margin:24px;color:#111}table{border-collapse:collapse;margin:8px 0}td,th{border:1px solid #ddd;padding:3px 6px;text-align:left}
.bad{background:#fee}.ok{background:#efe}.imgs{display:flex;gap:12px;flex-wrap:wrap}figure{margin:0}img{max-width:420px;border:1px solid #ccc;background:repeating-conic-gradient(#eee 0 25%,#fff 0 50%) 0 0/16px 16px}</style>
<h1>uikit-lit vs UIKit</h1><table><tr><th>idiom</th><th>fixture</th><th>UIKit size</th><th>web size</th><th>max anchor Δ (pt)</th><th>missing</th><th>pixel mismatch (light)</th></tr>${rows.join('')}</table>${detail}`);
console.log(`report written to ${reportDir}`);
