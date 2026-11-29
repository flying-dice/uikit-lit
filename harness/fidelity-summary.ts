/**
 * probe results → gallery/fidelity.json
 *
 *   tsx harness/fidelity-summary.ts <probe-results dir> [out=gallery/fidelity.json]
 *
 * Each fixture is measured in two engines on the same macOS runner (both resolve system-ui to SF Pro):
 *   WebKit   — report/summary.json
 *   Chrome   — report-chromium/summary.json
 * WebKit renders backdrop-filter, headless included, but Playwright's WebKit page.screenshot() leaves
 * backdrop-filter elements out entirely: it paints in software rather than capturing the compositor
 * (web/backdrop-lab.json: seesBackdrop vs screenshotSeesBackdrop). Composited screencast frames do include
 * them, but only as 1× JPEG. So a fixture whose UIKit view tree contains a _UIVisualEffectBackdropView is
 * scored in Chrome; every other fixture is scored in WebKit.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const [dir, out = 'gallery/fidelity.json'] = process.argv.slice(2);
const read = (p: string) => (existsSync(join(dir, p)) ? JSON.parse(readFileSync(join(dir, p), 'utf8')) : null);
const webkit = read('report/summary.json') ?? {};
const chromium = read('report-chromium/summary.json') ?? {};
const lab = read('web/backdrop-lab.json');
const sha = existsSync(join(dir, 'SOURCE_SHA')) ? readFileSync(join(dir, 'SOURCE_SHA'), 'utf8').trim() : null;

type Node = { class?: string; subviews?: Node[] };
const hasBackdrop = (n: Node | undefined): boolean => !!n && (n.class === '_UIVisualEffectBackdropView' || (n.subviews ?? []).some(hasBackdrop));
const px = (r: any): [number | null, number | null] => [r?.pixels?.light?.mismatch ?? null, r?.pixels?.dark?.mismatch ?? null];

const result: Record<string, unknown> = {
  source: read('pad/dump.json')?.environment?.systemVersion ?? '18',
  sha,
  // Only a composited (screencast) lab can tell whether the engine renders backdrops; older labs were screenshots.
  webkitRendersBackdrop: lab?.capture === 'screencast' ? Object.values<any>(lab.result).some((v) => v.seesBackdrop) : null,
  webkitScreenshotCapturesBackdrop: lab ? Object.values<any>(lab.result).some((v) => v.screenshotSeesBackdrop ?? v.seesBackdrop) : null,
};
for (const idiom of ['pad', 'phone'] as const) {
  const dump = read(`${idiom}/dump.json`);
  const rows: Record<string, unknown> = {};
  for (const [id, r] of Object.entries<any>(webkit[idiom] ?? {})) {
    if (r.error) continue;
    const material = hasBackdrop(dump?.fixtures?.[id]?.tree);
    const c = chromium[idiom]?.[id];
    const engine = material && c && !c.error ? 'chromium' : 'webkit';
    const [light, dark] = px(engine === 'chromium' ? c : r);
    rows[id] = { engine, material, light, dark, webkit: px(r), chromium: c && !c.error ? px(c) : null, maxDelta: r.maxDelta ?? null };
  }
  result[idiom] = rows;
}
writeFileSync(out, JSON.stringify(result, null, 1));
console.log(`wrote ${out}`);
