/**
 * Checks the kit's bundled iOS fonts against UIKit: renders the probe's reference string in every design, weight,
 * size and style with the kit's UIFont CSS and compares its width with the probe's (NSString.size(withAttributes:),
 * which includes CoreText's 'trak' tracking).
 *
 *   tsx harness/font-widths.ts --uikit <probe out dir>/phone/dump.json [--browser webkit|chromium] [--json out.json]
 *
 * A width matches when it is within half a device pixel at 3x; the summary lists the worst rows.
 */
import { createServer } from 'vite';
import { chromium, webkit, type Browser } from 'playwright-core';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).reduce<[string, string][]>((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : 'true']);
  return acc;
}, []));
if (!args.uikit) throw new Error('usage: font-widths.ts --uikit <dump.json> [--browser webkit|chromium] [--json out.json]');
const dump = JSON.parse(readFileSync(args.uikit, 'utf8'));
const fonts = dump.fonts as { sample: string; sampleWidths: Record<string, Record<string, Record<string, number>>> };
if (!fonts?.sampleWidths) throw new Error(`${args.uikit} has no fonts.sampleWidths (probe older than the font dump)`);

type Row = [design: string, weight: string, size: number, italic: boolean];
const rows: Row[] = [];
const expected: number[] = [];
for (const [key, byWeight] of Object.entries(fonts.sampleWidths)) {
  const [design, italic] = [key.replace('-italic', ''), key.endsWith('-italic')];
  for (const [weight, bySize] of Object.entries(byWeight)) {
    for (const [size, width] of Object.entries(bySize)) { rows.push([design, weight, Number(size), italic]); expected.push(width); }
  }
}

async function launch(): Promise<Browser> {
  const want = args.browser ?? 'webkit';
  if (want === 'webkit') return webkit.launch();
  const exe = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
  return chromium.launch(exe ? { executablePath: exe } : {});
}

const server = await createServer({ root, server: { port: 5298, strictPort: false }, logLevel: 'error' });
await server.listen();
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 400 }, deviceScaleFactor: 3 });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.goto(`http://localhost:${server.config.server.port}/harness/web/fonts.html`);
await page.waitForFunction(() => (window as any).fontsPageReady === true);
const result = await page.evaluate(([r, t]) => (window as any).measure(r, t), [rows, fonts.sample] as const) as { widths: number[]; families: string[]; loaded: string[] };
await browser.close();
await server.close();

const report = rows.map((r, i) => ({ design: r[0] + (r[3] ? '-italic' : ''), weight: r[1], size: r[2], uikit: expected[i], web: Math.round(result.widths[i] * 1000) / 1000, delta: Math.round((result.widths[i] - expected[i]) * 1000) / 1000 }));
const tolerance = 1 / 6;
const byDesign = new Map<string, typeof report>();
for (const r of report) byDesign.set(r.design, [...(byDesign.get(r.design) ?? []), r]);
console.log(`${browser.browserType().name()}: loaded ${result.loaded.join(', ') || 'none'}`);
for (const [design, rs] of byDesign) {
  const ok = rs.filter((r) => Math.abs(r.delta) <= tolerance).length;
  const worst = [...rs].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 3).map((r) => `${r.weight} ${r.size}pt ${r.delta > 0 ? '+' : ''}${r.delta}`);
  const mean = rs.reduce((s, r) => s + r.delta, 0) / rs.length;
  console.log(`  ${design.padEnd(18)} ${ok}/${rs.length} within ${tolerance.toFixed(3)}pt, mean ${mean >= 0 ? '+' : ''}${mean.toFixed(3)}pt; worst ${worst.join(', ')}`);
}
if (args.json) writeFileSync(args.json, JSON.stringify({ browser: browser.browserType().name(), sample: fonts.sample, rows: report }, null, 2));
