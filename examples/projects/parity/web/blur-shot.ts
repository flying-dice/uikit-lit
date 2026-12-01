/**
 * Blur-faithful window screenshots for the WebKit parity capture (BLUR=1 in capture-wk.ts).
 *
 * Playwright WebKit's `page.screenshot()` paints in software and leaves `backdrop-filter` layers out: the content behind a
 * menu, popover or context backdrop shows through its tint sharp. The composited `page.screencast` frame does include the
 * blur, but only at one pixel per CSS pixel and as JPEG, so it cannot be scored against a 3x UIKit screenshot.
 *
 * So the backdrop blur is applied to the full-resolution software screenshots instead. Per overlay host (ui-menu,
 * ui-context-menu, ui-popover, ui-alert-controller), in paint order:
 *   Cur   the page with every host hidden (the backdrop the first host sees),
 *   Sb/Sw the host alone, on a black and on a white page: Sb = a*Fg (premultiplied foreground, shadows included) and
 *         Sw - Sb = (1-a)*255, so the backdrop's remaining weight is T = (Sw - Sb)/255 per channel,
 *   Cur'  = Sb + T * (Cur, with each of the host's backdrop-filter layers applied inside its rounded clip).
 * The filter chain (blur, saturate, brightness, contrast) is read from the computed style of the layer, so what the kit
 * declares is what is drawn. Backdrop layers outside those hosts (navigation and tab bar materials) stay unblurred.
 */
import { writeFileSync } from 'node:fs';
import type { Page } from 'playwright-core';
import { PNG } from 'pngjs';

export const HOSTS = 'ui-menu,ui-context-menu,ui-popover,ui-alert-controller,ui-visual-effect-view';

interface Clip { rect: number[]; radii: number[]; d?: string; evenodd?: boolean }
interface Layer { host: number; rect: number[]; radii: number[]; filter: string; clips: Clip[] }
interface Info { hosts: number; layers: Layer[] }

const collect = (hostSelector: string): Info => {
  const hostList: Element[] = [];
  const layers: Layer[] = [];
  const parentOf = (n: Element): Element | null => n.parentElement ?? ((n.getRootNode() as ShadowRoot).host ?? null);
  const radiiOf = (e: Element, r: DOMRect) => {
    const cs = getComputedStyle(e);
    return [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => {
      const m = /^([\d.]+)(px|%)?/.exec(v);
      if (!m) return 0;
      return m[2] === '%' ? (parseFloat(m[1]) / 100) * Math.min(r.width, r.height) : parseFloat(m[1]);
    });
  };
  const walk = (root: ParentNode) => root.querySelectorAll('*').forEach((e) => {
    const cs = getComputedStyle(e);
    const bf = cs.backdropFilter || (cs as unknown as { webkitBackdropFilter: string }).webkitBackdropFilter;
    if (bf && bf !== 'none') {
      let host: Element | null = null;
      const clips: Clip[] = [];
      for (let n: Element | null = e; n; n = parentOf(n)) {
        const own = getComputedStyle(n).clipPath;
        const pm = /^path\((["'])(.*)\1(?:\s*,.*)?\)$/s.exec(own.replace(/^path\(\s*(?:nonzero|evenodd)\s*,\s*/, 'path('));
        if (pm) { const b = n.getBoundingClientRect(); clips.push({ rect: [b.x, b.y, b.width, b.height], radii: [0, 0, 0, 0], d: pm[2], evenodd: /^path\(\s*evenodd/.test(own) }); }
        else if (n !== e) {
          const c = getComputedStyle(n);
          if (c.overflowX !== 'visible' || c.overflowY !== 'visible' || c.clipPath !== 'none') {
            const b = n.getBoundingClientRect();
            clips.push({ rect: [b.x, b.y, b.width, b.height], radii: radiiOf(n, b) });
          }
        }
        if (n.matches(hostSelector)) { host = n; break; }
      }
      if (host) {
        if (!hostList.includes(host)) hostList.push(host);
        const b = e.getBoundingClientRect();
        layers.push({ host: hostList.indexOf(host), rect: [b.x, b.y, b.width, b.height], radii: radiiOf(e, b), filter: bf, clips });
      }
    }
    if ((e as Element & { shadowRoot: ShadowRoot | null }).shadowRoot) walk((e as Element & { shadowRoot: ShadowRoot }).shadowRoot);
  });
  walk(document);
  hostList.forEach((h, i) => h.setAttribute('data-blur-host', String(i)));
  return { hosts: hostList.length, layers };
};

// mode: which hosts are drawn, and on what page. `only` = a host drawn alone on `bg`; `without` = the page minus all hosts.
type Mode = { only: number; bg: 'black' | 'white' } | { only: null };
const apply = (mode: Mode) => {
  const hosts: Element[] = [];
  const walk = (root: ParentNode) => root.querySelectorAll('*').forEach((e) => {
    if (e.hasAttribute('data-blur-host')) hosts[Number(e.getAttribute('data-blur-host'))] = e;
    if ((e as Element & { shadowRoot: ShadowRoot | null }).shadowRoot) walk((e as Element & { shadowRoot: ShadowRoot }).shadowRoot);
  });
  walk(document);
  const root = document.documentElement;
  const prev = { v: root.style.visibility, bg: root.style.background, bbg: document.body.style.background };
  (window as unknown as { __bsPrev: unknown }).__bsPrev = prev;
  if (mode.only === null) hosts.forEach((h) => ((h as HTMLElement).style.visibility = 'hidden'));
  else {
    root.style.visibility = 'hidden';
    root.style.background = mode.bg;
    document.body.style.background = 'transparent';
    (hosts[mode.only] as HTMLElement).style.visibility = 'visible';
  }
};
const restore = () => {
  const hosts: Element[] = [];
  const walk = (root: ParentNode) => root.querySelectorAll('*').forEach((e) => {
    if (e.hasAttribute('data-blur-host')) hosts[Number(e.getAttribute('data-blur-host'))] = e;
    if ((e as Element & { shadowRoot: ShadowRoot | null }).shadowRoot) walk((e as Element & { shadowRoot: ShadowRoot }).shadowRoot);
  });
  walk(document);
  const prev = (window as unknown as { __bsPrev: { v: string; bg: string; bbg: string } }).__bsPrev;
  const root = document.documentElement;
  root.style.visibility = prev.v; root.style.background = prev.bg; document.body.style.background = prev.bbg;
  hosts.forEach((h) => ((h as HTMLElement).style.visibility = ''));
};

/** Rasterise `path()` clips (the kit's continuous corners) in the page: alpha of the device-px region, base64. */
const rasterise = ([specs, sc, ox, oy, x0, y0, w, h]: [Clip[], number, number, number, number, number, number, number]): string[] =>
  specs.map((c) => {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d')!;
    g.setTransform(sc, 0, 0, sc, (c.rect[0] - ox) * sc - x0, (c.rect[1] - oy) * sc - y0);
    g.fill(new Path2D(c.d!), c.evenodd ? 'evenodd' : 'nonzero');
    const px = g.getImageData(0, 0, w, h).data;
    let bin = '';
    for (let i = 3; i < px.length; i += 4) bin += String.fromCharCode(px[i]);
    return btoa(bin);
  });

type Img = { w: number; h: number; d: Float32Array }; // RGB 0..255 (3 channels)
const toImg = (png: PNG): Img => {
  const d = new Float32Array(png.width * png.height * 3);
  for (let i = 0, j = 0; i < png.data.length; i += 4, j += 3) { d[j] = png.data[i]; d[j + 1] = png.data[i + 1]; d[j + 2] = png.data[i + 2]; }
  return { w: png.width, h: png.height, d };
};

/** Coverage (0..1) of a rounded rect (device px) at pixel centres. */
const roundedCoverage = (x: number, y: number, w: number, h: number, r: number[], px: number, py: number): number => {
  const cx = x + w / 2, cy = y + h / 2;
  const left = px < cx, top = py < cy;
  const rad = Math.min(top ? (left ? r[0] : r[1]) : left ? r[3] : r[2], w / 2, h / 2);
  const qx = Math.abs(px - cx) - (w / 2 - rad), qy = Math.abs(py - cy) - (h / 2 - rad);
  const sdf = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rad;
  return Math.max(0, Math.min(1, 0.5 - sdf));
};

const gaussian = (sigma: number): Float32Array => {
  const n = Math.max(1, Math.ceil(sigma * 3));
  const k = new Float32Array(2 * n + 1);
  let sum = 0;
  for (let i = -n; i <= n; i++) { k[i + n] = Math.exp(-(i * i) / (2 * sigma * sigma)); sum += k[i + n]; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  return k;
};

/** Separable gaussian on an RGB float buffer, sampling only inside it (edge mode: `edge`). */
const gaussianBlur = (src: Float32Array, w: number, h: number, sigma: number, edge: string): Float32Array => {
  const k = gaussian(sigma), n = (k.length - 1) / 2;
  const at = (i: number, len: number) => (edge === 'mirror' ? (i < 0 ? -i - 1 : i >= len ? 2 * len - i - 1 : i) : i < 0 ? 0 : i >= len ? len - 1 : i);
  const tmp = new Float32Array(w * h * 3), out = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
    let a = 0;
    for (let i = -n; i <= n; i++) a += k[i + n] * src[(y * w + at(x + i, w)) * 3 + c];
    tmp[(y * w + x) * 3 + c] = a;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
    let a = 0;
    for (let i = -n; i <= n; i++) a += k[i + n] * tmp[(at(y + i, h) * w + x) * 3 + c];
    out[(y * w + x) * 3 + c] = a;
  }
  return out;
};

/**
 * Gaussian blur of a sub-rectangle. A large sigma is blurred at a reduced size (box-averaged down by f, blurred at
 * sigma/f, bilinearly back up): the result is smooth, so it costs nothing visible and runs in a fraction of the time.
 */
const blurRegion = (img: Img, x0: number, y0: number, w: number, h: number, sigma: number, edge: string): Float32Array => {
  const src = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) src[(y * w + x) * 3 + c] = img.d[((y0 + y) * img.w + x0 + x) * 3 + c];
  const f = Math.max(1, Math.floor(sigma / 4));
  if (f === 1) return gaussianBlur(src, w, h, sigma, edge);
  const sw = Math.ceil(w / f), sh = Math.ceil(h / f);
  const small = new Float32Array(sw * sh * 3);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) for (let c = 0; c < 3; c++) {
    let a = 0, cnt = 0;
    for (let yy = y * f; yy < Math.min(h, y * f + f); yy++) for (let xx = x * f; xx < Math.min(w, x * f + f); xx++) { a += src[(yy * w + xx) * 3 + c]; cnt++; }
    small[(y * sw + x) * 3 + c] = a / cnt;
  }
  const blurred = gaussianBlur(small, sw, sh, sigma / f, edge);
  const out = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    const fy = Math.max(0, Math.min(sh - 1, (y + 0.5) / f - 0.5)), y0i = Math.floor(fy), y1i = Math.min(sh - 1, y0i + 1), ty = fy - y0i;
    for (let x = 0; x < w; x++) {
      const fx = Math.max(0, Math.min(sw - 1, (x + 0.5) / f - 0.5)), x0i = Math.floor(fx), x1i = Math.min(sw - 1, x0i + 1), tx = fx - x0i;
      for (let c = 0; c < 3; c++) {
        const v00 = blurred[(y0i * sw + x0i) * 3 + c], v10 = blurred[(y0i * sw + x1i) * 3 + c], v01 = blurred[(y1i * sw + x0i) * 3 + c], v11 = blurred[(y1i * sw + x1i) * 3 + c];
        out[(y * w + x) * 3 + c] = (v00 * (1 - tx) + v10 * tx) * (1 - ty) + (v01 * (1 - tx) + v11 * tx) * ty;
      }
    }
  }
  return out;
};

const colourFilters = (buf: Float32Array, filter: string) => {
  for (const m of filter.matchAll(/([a-z-]+)\(([^)]*)\)/g)) {
    const name = m[1], v = parseFloat(m[2]);
    if (name === 'blur') continue;
    for (let i = 0; i < buf.length; i += 3) {
      let r = buf[i] / 255, g = buf[i + 1] / 255, b = buf[i + 2] / 255;
      if (name === 'saturate') {
        const nr = (0.213 + 0.787 * v) * r + (0.715 - 0.715 * v) * g + (0.072 - 0.072 * v) * b;
        const ng = (0.213 - 0.213 * v) * r + (0.715 + 0.285 * v) * g + (0.072 - 0.072 * v) * b;
        const nb = (0.213 - 0.213 * v) * r + (0.715 - 0.715 * v) * g + (0.072 + 0.928 * v) * b;
        r = nr; g = ng; b = nb;
      } else if (name === 'brightness') { r *= v; g *= v; b *= v; }
      else if (name === 'contrast') { r = (r - 0.5) * v + 0.5; g = (g - 0.5) * v + 0.5; b = (b - 0.5) * v + 0.5; }
      buf[i] = Math.max(0, Math.min(1, r)) * 255; buf[i + 1] = Math.max(0, Math.min(1, g)) * 255; buf[i + 2] = Math.max(0, Math.min(1, b)) * 255;
    }
  }
};

/** Apply one layer's backdrop filter to `cur` inside its (clipped, rounded) box. `ox`/`oy`: the window's device-px origin in page css px. */
const regionOf = (layer: Layer, sc: number, ox: number, oy: number, W: number, H: number) => {
  const [lx, ly, lw, lh] = [(layer.rect[0] - ox) * sc, (layer.rect[1] - oy) * sc, layer.rect[2] * sc, layer.rect[3] * sc];
  const x0 = Math.max(0, Math.floor(lx)), y0 = Math.max(0, Math.floor(ly));
  const x1 = Math.min(W, Math.ceil(lx + lw)), y1 = Math.min(H, Math.ceil(ly + lh));
  return { lx, ly, lw, lh, x0, y0, w: x1 - x0, h: y1 - y0 };
};
const applyLayer = (cur: Img, layer: Layer, sc: number, ox: number, oy: number, edge: string, pathMasks: Map<Clip, Uint8Array>) => {
  const { lx, ly, lw, lh, x0, y0, w, h } = regionOf(layer, sc, ox, oy, cur.w, cur.h);
  if (w <= 0 || h <= 0) return;
  const blurPx = /blur\(([\d.]+)px\)/.exec(layer.filter);
  const sigma = blurPx ? parseFloat(blurPx[1]) * sc : 0;
  // BLUREDGE=outside: the blur reads the backdrop beyond the layer's box (up to 3 sigma, inside the image) as a browser's backdrop-filter does.
  const out = sigma > 0 && edge === 'outside' ? (() => {
    const pad = Math.ceil(sigma * 3), ex0 = Math.max(0, x0 - pad), ey0 = Math.max(0, y0 - pad), ex1 = Math.min(cur.w, x0 + w + pad), ey1 = Math.min(cur.h, y0 + h + pad);
    const big = blurRegion(cur, ex0, ey0, ex1 - ex0, ey1 - ey0, sigma, 'clamp'), a = new Float32Array(w * h * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) a[(y * w + x) * 3 + c] = big[((y0 - ey0 + y) * (ex1 - ex0) + (x0 - ex0 + x)) * 3 + c];
    return a;
  })() : sigma > 0 ? blurRegion(cur, x0, y0, w, h, sigma, edge) : (() => { const a = new Float32Array(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) a[(y * w + x) * 3 + c] = cur.d[((y0 + y) * cur.w + x0 + x) * 3 + c]; return a; })();
  colourFilters(out, layer.filter);
  const radii = layer.radii.map((r) => r * sc);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x0 + x + 0.5, py = y0 + y + 0.5;
    let m = roundedCoverage(lx, ly, lw, lh, radii, px, py);
    for (const c of layer.clips) { if (m === 0) break; const pm = pathMasks.get(c); if (pm) { m *= pm[y * w + x] / 255; continue; } m *= roundedCoverage((c.rect[0] - ox) * sc, (c.rect[1] - oy) * sc, c.rect[2] * sc, c.rect[3] * sc, c.radii.map((r) => r * sc), px, py); }
    if (m === 0) continue;
    for (let c = 0; c < 3; c++) { const i = ((y0 + y) * cur.w + x0 + x) * 3 + c; cur.d[i] = cur.d[i] * (1 - m) + out[(y * w + x) * 3 + c] * m; }
  }
};

/** A screenshot of `clip` (css px) at the device scale, with the backdrop filters of the overlay hosts applied. */
export async function blurShot(page: Page, sc: number, clip: { x: number; y: number; width: number; height: number }, path: string): Promise<void> {
  // tsx wraps named functions in a __name helper that functions sent to the page carry along.
  await page.evaluate(() => { const g = globalThis as { __name?: unknown }; g.__name ??= (f: unknown) => f; });
  const info = await page.evaluate(collect, HOSTS);
  const shoot = async (mode: Mode) => {
    await page.evaluate(apply, mode);
    const png = PNG.sync.read(await page.screenshot({ clip }));
    await page.evaluate(restore);
    return png;
  };
  if (process.env.BLURDEBUG) console.log(JSON.stringify(info));
  if (info.hosts === 0) { writeFileSync(path, await page.screenshot({ clip })); return; }
  const edge = process.env.BLUREDGE ?? 'clamp';
  const first = await shoot({ only: null });
  const cur = toImg(first);
  const ox = clip.x, oy = clip.y;
  for (let i = 0; i < info.hosts; i++) {
    const pb = await shoot({ only: i, bg: 'black' }), pw = await shoot({ only: i, bg: 'white' });
    if (process.env.BLURDEBUG) { writeFileSync(path.replace('.png', `-h${i}b.png`), PNG.sync.write(pb)); writeFileSync(path.replace('.png', `-h${i}w.png`), PNG.sync.write(pw)); writeFileSync(path.replace('.png', '-base.png'), PNG.sync.write(first)); }
    const sb = toImg(pb), sw = toImg(pw);
    for (const layer of info.layers.filter((l) => l.host === i)) {
      const r = regionOf(layer, sc, ox, oy, cur.w, cur.h);
      const withPath = layer.clips.filter((c) => c.d);
      const pathMasks = new Map<Clip, Uint8Array>();
      if (withPath.length && r.w > 0 && r.h > 0) {
        const raster = await page.evaluate(rasterise, [withPath, sc, ox, oy, r.x0, r.y0, r.w, r.h] as [Clip[], number, number, number, number, number, number, number]);
        withPath.forEach((c, k) => pathMasks.set(c, new Uint8Array(Buffer.from(raster[k], 'base64'))));
      }
      applyLayer(cur, layer, sc, ox, oy, edge, pathMasks);
    }
    for (let j = 0; j < cur.d.length; j++) {
      const t = Math.max(0, Math.min(1, (sw.d[j] - sb.d[j]) / 255));
      cur.d[j] = Math.max(0, Math.min(255, sb.d[j] + t * cur.d[j]));
    }
  }
  await page.evaluate(() => document.querySelectorAll('[data-blur-host]').forEach((e) => e.removeAttribute('data-blur-host')));
  const out = new PNG({ width: cur.w, height: cur.h });
  for (let p = 0, j = 0; p < out.data.length; p += 4, j += 3) { out.data[p] = Math.round(cur.d[j]); out.data[p + 1] = Math.round(cur.d[j + 1]); out.data[p + 2] = Math.round(cur.d[j + 2]); out.data[p + 3] = 255; }
  writeFileSync(path, PNG.sync.write(out));
}
