// Pixel similarity of each card's evidence pair (UIKit vs web), with pixelmatch, the same settings as
// examples/projects/parity/web/compare.ts (threshold 0.1, anti-aliasing ignored).
// Writes evidence/<card>/diff.png, the card's `similarity` field (% of pixels that match) and a Diff column;
// with swift-dark.png and web-dark.png present, also diff-dark.png, `similarity-dark` and a dark row.
// Images of different sizes are padded top-left to the larger size, so a size difference counts as mismatch.
// CLI equivalent for one pair: npx pixelmatch swift.png web.png diff.png 0.1
// Also records two stricter numbers pixelmatch's tolerance can hide (% of pixels): `strict` = any channel differs by
// more than 24 levels, `drift` = any channel differs by more than 8 levels (a smooth brightness or tint shift shows here).
// Usage: node boards/uikit-parity/score.mjs [NNN ...]   (no numbers: every card with evidence)
// A card file is rewritten only when its scores or image table change.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const dir = new URL('.', import.meta.url).pathname;
const stamp = new Date().toISOString().replace(/\.\d+Z$/, '.000Z');
const pad = (img, w, h) => {
  if (img.width === w && img.height === h) return img;
  const out = new PNG({ width: w, height: h });
  out.data.fill(0);
  PNG.bitblt(img, out, 0, 0, img.width, img.height, 0, 0);
  return out;
};

function score(ev, uikit, web, out) {
  let a = PNG.sync.read(readFileSync(`${ev}/${uikit}`));
  let b = PNG.sync.read(readFileSync(`${ev}/${web}`));
  const sized = a.width === b.width && a.height === b.height ? '' : ` size ${a.width}×${a.height} vs ${b.width}×${b.height}`;
  const w = Math.max(a.width, b.width), h = Math.max(a.height, b.height);
  a = pad(a, w, h); b = pad(b, w, h);
  const diff = new PNG({ width: w, height: h });
  const count = pixelmatch(a.data, b.data, diff.data, w, h, { threshold: 0.1, includeAA: false });
  writeFileSync(`${ev}/${out}`, PNG.sync.write(diff));
  let strict = 0, drift = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]), Math.abs(a.data[i + 3] - b.data[i + 3]));
    if (d > 24) strict++;
    if (d > 8) drift++;
  }
  const pct = (n) => Math.round((n / (w * h)) * 10000) / 100;
  return { similarity: Math.round((1 - count / (w * h)) * 10000) / 100, strict: pct(strict), drift: pct(drift), sized };
}
const setField = (s, key, value, after) =>
  new RegExp(`^${key}:`, 'm').test(s) ? s.replace(new RegExp(`^${key}:.*$`, 'm'), `${key}: ${value}`) : s.replace(new RegExp(`^(${after}:.*)$`, 'm'), `$1\n${key}: ${value}`);

const only = process.argv.slice(2);
for (const file of readdirSync(dir).filter((n) => /^\d{3}-.*\.md$/.test(n) && (only.length === 0 || only.includes(n.slice(0, 3)))).sort()) {
  const slug = file.slice(0, -3);
  const ev = `${dir}evidence/${slug}`;
  if (!existsSync(`${ev}/swift.png`) || !existsSync(`${ev}/web.png`)) continue;
  const before = readFileSync(dir + file, 'utf8');
  let s = before;
  const light = score(ev, 'swift.png', 'web.png', 'diff.png');
  s = setField(s, 'similarity', light.similarity, 'web-image');
  s = setField(s, 'strict', light.strict, 'similarity');
  s = setField(s, 'drift', light.drift, 'strict');
  if (!s.includes('![Diff]')) {
    s = s.replace('| UIKit | Web |\n|---|---|\n', '| UIKit | Web | Diff |\n|---|---|---|\n')
      .replace(/(\| !\[Web\]\([^)]*\) \|)\n/, `$1 ![Diff](evidence/${slug}/diff.png) |\n`);
  }
  let line = `${light.similarity.toFixed(2).padStart(6)}% strict ${light.strict.toFixed(2)} drift ${light.drift.toFixed(2)}  ${slug}${light.sized}`;
  if (existsSync(`${ev}/swift-dark.png`) && existsSync(`${ev}/web-dark.png`)) {
    const dark = score(ev, 'swift-dark.png', 'web-dark.png', 'diff-dark.png');
    s = setField(s, 'similarity-dark', dark.similarity, 'drift');
    s = setField(s, 'strict-dark', dark.strict, 'similarity-dark');
    s = setField(s, 'drift-dark', dark.drift, 'strict-dark');
    if (!s.includes('![UIKit dark]')) {
      s = s.replace(/(\| !\[Diff\]\([^)]*\) \|\n)/, `$1| ![UIKit dark](evidence/${slug}/swift-dark.png) | ![Web dark](evidence/${slug}/web-dark.png) | ![Diff dark](evidence/${slug}/diff-dark.png) |\n`);
    }
    line += `  dark ${dark.similarity.toFixed(2)}% strict ${dark.strict.toFixed(2)} drift ${dark.drift.toFixed(2)}${dark.sized}`;
  }
  if (s !== before) writeFileSync(dir + file, s.replace(/^updatedAt:.*$/m, `updatedAt: ${stamp}`));
  console.log(line);
}
