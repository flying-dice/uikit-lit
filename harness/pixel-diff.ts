/** The pixel comparison shared by harness/compare.ts and harness/regress.mjs: one definition of "mismatch". */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

export function padPNG(img: PNG, [l, t, r, b]: number[]): PNG {
  if (!l && !t && !r && !b) return img;
  const o = new PNG({ width: img.width + l + r, height: img.height + t + b });
  for (let y = 0; y < img.height; y++) img.data.copy(o.data, ((y + t) * o.width + l) * 4, y * img.width * 4, (y + 1) * img.width * 4);
  return o;
}

/** Composite over an opaque colour: where a full-screen UIKit snapshot is transparent, the window has no
 *  background and the device shows its (black) screen — pixelmatch would otherwise blend it with white. */
export function flatten(img: PNG, rgb: [number, number, number]): PNG {
  for (let i = 0; i < img.data.length; i += 4) {
    const a = img.data[i + 3] / 255;
    if (a === 1) continue;
    for (let c = 0; c < 3; c++) img.data[i + c] = Math.round(img.data[i + c] * a + rgb[c] * (1 - a));
    img.data[i + 3] = 255;
  }
  return img;
}

/** Screen size in pixels (probe devices: iPad Pro 13" M4 @2x, iPhone 16 Pro @3x). */
export const DEVICE_PX = { pad: [2064, 2752], phone: [1206, 2622] } as const satisfies Record<string, [number, number]>;

export function pixelDiff(a: string, b: string, out: string | null, padB: number[] = [0, 0, 0, 0], screen?: [number, number]): { mismatch: number; strict: number; drift: number; sizeA: [number, number]; sizeB: [number, number] } | null {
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
  if (out) writeFileSync(out, PNG.sync.write(diff));
  // Two stricter numbers pixelmatch's tolerance can hide (as score.mjs): strict = any channel off by more than 24 levels,
  // drift = any channel off by more than 8 (a smooth brightness or tint shift shows here).
  let strict = 0, drift = 0;
  for (let i = 0; i < ca.data.length; i += 4) {
    const dd = Math.max(Math.abs(ca.data[i] - cb.data[i]), Math.abs(ca.data[i + 1] - cb.data[i + 1]), Math.abs(ca.data[i + 2] - cb.data[i + 2]), Math.abs(ca.data[i + 3] - cb.data[i + 3]));
    if (dd > 24) strict++;
    if (dd > 8) drift++;
  }
  const pct = (k: number) => Math.round((k / (w * h)) * 10000) / 100;
  return { mismatch: pct(n), strict: pct(strict), drift: pct(drift), sizeA: [A.width, A.height], sizeB: [B.width, B.height] };
}

