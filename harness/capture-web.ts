/**
 * Renders every fixture with uikit-lit and records, per idiom and appearance:
 *   <out>/<idiom>/snapshots/<id>-<style>.png   (same clip + scale as the UIKit probe)
 *   <out>/<idiom>/geometry.json               (text runs, symbols and root box, in the same
 *                                              coordinate space as the probe's view dump)
 *
 *   tsx harness/capture-web.ts --out harness/out/web [--browser webkit|chromium] [--only id1,id2]
 *
 * On macOS CI this runs in WebKit, where system-ui resolves to SF Pro — the only setup
 * in which text metrics can be compared with UIKit.
 */
import { createServer } from 'vite';
import { PNG } from 'pngjs';
import jpeg from 'jpeg-js';
import { chromium, webkit, type Browser } from 'playwright-core';
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { blurShot } from '../examples/projects/parity/web/blur-shot.ts';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).reduce<[string, string][]>((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : 'true']);
  return acc;
}, []));
const out = args.out ?? join(root, 'harness/out/web');
const only = args.only ? new Set(args.only.split(',')) : null;
const fixtures = JSON.parse(readFileSync(join(root, 'harness/fixtures.json'), 'utf8')).fixtures as Array<{ id: string; idioms?: string[] }>;

const DEVICES = {
  pad: { width: 1032, height: 1376, scale: 2 },
  phone: { width: 402, height: 874, scale: 3 },
} as const;

async function launch(): Promise<Browser> {
  const want = args.browser ?? (process.platform === 'darwin' ? 'webkit' : 'chromium');
  if (want === 'webkit') return webkit.launch();
  const exe = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync);
  return chromium.launch(exe ? { executablePath: exe, args: ['--no-sandbox'] } : {});
}

const server = await createServer({ root, server: { port: 5299, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = `http://localhost:${server.config.server.port}/harness/web/index.html`;
const browser = await launch();
console.log(`capturing with ${browser.browserType().name()} from ${url}`);

for (const idiom of ['pad', 'phone'] as const) {
  const d = DEVICES[idiom];
  const page = await browser.newPage({ viewport: { width: d.width, height: d.height }, deviceScaleFactor: d.scale });
  page.on('pageerror', (e) => console.error(`[${idiom}] pageerror`, e.message));
  await page.goto(url);
  await page.waitForFunction(() => (window as any).fixturesReady === true);
  const dir = join(out, idiom);
  mkdirSync(join(dir, 'snapshots'), { recursive: true });
  const geometry: Record<string, unknown> = {};
  for (const f of fixtures) {
    if (f.idioms && !f.idioms.includes(idiom)) continue;
    if (only && !only.has(f.id)) continue;
    for (const style of ['light', 'dark'] as const) {
      try {
        const { fullScreen } = await page.evaluate(([fx, i, s]) => (window as any).renderFixture(fx, i, s), [f, idiom, style] as const);
        const info = await page.evaluate((full) => (window as any).collectGeometry(full), fullScreen) as {
          clip: { x: number; y: number; width: number; height: number }; viewport: { width: number; height: number }; clipPad?: number[];
        };
        // The probe renders a 16 pt margin even where it falls outside the screen; Playwright can't, so record
        // how much of the requested clip was cut off (left, top, right, bottom) and let compare.ts pad it back.
        const c = info.clip; const vp = info.viewport;
        const pad = [Math.max(0, -c.x), Math.max(0, -c.y), Math.max(0, c.x + c.width - vp.width), Math.max(0, c.y + c.height - vp.height)];
        info.clipPad = pad;
        info.clip = { x: c.x + pad[0], y: c.y + pad[1], width: c.width - pad[0] - pad[2], height: c.height - pad[1] - pad[3] };
        if (style === 'light') geometry[f.id] = info;
        // Playwright rounds a clip to whole CSS points; the probe's renderer is ceil(points x scale) pixels. Shoot the
        // enclosing whole-point rect and cut it to the exact device-pixel rect.
        const k = info.clip, sc = d.scale;
        const x0 = Math.floor(k.x + 1e-6), y0 = Math.floor(k.y + 1e-6), x1 = Math.ceil(k.x + k.width - 1e-6), y1 = Math.ceil(k.y + k.height - 1e-6);
        const rect = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
        let buf: Buffer;
        if (process.env.BLUR) {
          // BLUR=1: a blur-faithful shot (page.screenshot() drops backdrop-filter layers in WebKit); see parity/web/blur-shot.ts.
          const tmp = join(dir, 'snapshots', `.blur-${f.id}.png`);
          await blurShot(page, sc, rect, tmp);
          buf = readFileSync(tmp); rmSync(tmp);
        } else buf = await page.screenshot({ clip: rect, omitBackground: false });
        const shot = PNG.sync.read(buf);
        const cl = Math.round((k.x - x0) * sc), ct = Math.round((k.y - y0) * sc);
        const cw = Math.min(Math.round(k.width * sc), shot.width - cl), ch = Math.min(Math.round(k.height * sc), shot.height - ct);
        const out = new PNG({ width: cw, height: ch });
        PNG.bitblt(shot, out, cl, ct, cw, ch, 0, 0);
        writeFileSync(join(dir, 'snapshots', `${f.id}-${style}.png`), PNG.sync.write(out));
      } catch (e) {
        console.error(`[${idiom}] ${f.id} ${style}:`, (e as Error).message);
        geometry[f.id] = { error: (e as Error).message };
      }
    }
  }
  writeFileSync(join(dir, 'geometry.json'), JSON.stringify(geometry, null, 2));
  console.log(`[${idiom}] ${Object.keys(geometry).length} fixtures`);
  await page.close();
}

// backdrop-filter lab: which ancestor configurations cut a backdrop off in this engine.
// WebKit renders backdrop-filter (headless too), but Playwright's WebKit page.screenshot() paints the page in
// software, and that path leaves backdrop-filter elements out entirely. So in WebKit the lab is read from a
// composited page.screencast frame instead. Those frames are JPEG and only come at 1× CSS pixels, which is fine
// for the lab's flat colours but not for scoring fixtures. `screenshotSeesBackdrop` records what the
// screenshot path shows, which is what compare.ts actually scores.
{
  const viewport = { width: 460, height: 360 };
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const composited = browser.browserType().name() === 'webkit';
  let frame: Buffer | null = null;
  if (composited) await page.screencast.start({ size: viewport, quality: 100, onFrame: (f) => { frame = f.data; } });
  await page.goto(url.replace('index.html', 'backdrop-lab.html'));
  await page.waitForFunction(() => (window as any).labReady === true);
  await page.waitForTimeout(300);
  const boxes = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.case')].map((el) => {
    const r = el.getBoundingClientRect(); return { id: el.dataset.id!, component: el.dataset.kind === 'component', x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }));
  const buf = await page.screenshot();
  writeFileSync(join(out, 'backdrop-lab.png'), buf);
  const shot = PNG.sync.read(buf);
  let img: { width: number; height: number; data: Uint8Array } = shot;
  let capture = 'screenshot';
  if (composited) {
    // Screencast frames only arrive on a repaint: flip a 1 px corner pixel outside the grid, then take the next frame.
    frame = null;
    await page.evaluate(() => {
      const t = document.createElement('div');
      t.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;background:rgb(0,0,1)';
      document.body.append(t);
    });
    for (let i = 0; i < 100 && !frame; i++) await page.waitForTimeout(50);
    await page.screencast.stop();
    const jpg = frame ? jpeg.decode(frame, { useTArray: true, formatAsRGBA: true }) : null;
    if (jpg && jpg.width === shot.width && jpg.height === shot.height) {
      writeFileSync(join(out, 'backdrop-lab-composited.jpg'), frame!);
      img = jpg; capture = 'screencast';
    } else {
      console.error(`backdrop lab: no usable screencast frame (${jpg ? `${jpg.width}×${jpg.height}` : 'none'}), falling back to the screenshot`);
    }
  }
  const sees = (png: { width: number; data: Uint8Array }, b: (typeof boxes)[number]) => {
    const i = (Math.round(b.y) * png.width + Math.round(b.x)) * 4;
    const rgb = [png.data[i], png.data[i + 1], png.data[i + 2]];
    return { rgb, seesBackdrop: b.component ? rgb[1] > 40 || rgb[0] < 200 : rgb[0] < 128 && rgb[1] > 128 };
  };
  const result: Record<string, { rgb: number[]; seesBackdrop: boolean; screenshotSeesBackdrop: boolean }> = {};
  for (const b of boxes) result[b.id] = { ...sees(img, b), screenshotSeesBackdrop: sees(shot, b).seesBackdrop };
  writeFileSync(join(out, 'backdrop-lab.json'), JSON.stringify({ engine: browser.browserType().name(), version: browser.version(), capture, result }, null, 1));
  console.log(`backdrop lab (${capture}):`, Object.entries(result).map(([k, v]) => `${k}=${v.seesBackdrop ? 'ok' : 'CUT'}`).join(' '));
  const lost = Object.values(result).filter((v) => v.seesBackdrop && !v.screenshotSeesBackdrop).length;
  if (lost) console.log(`backdrop lab: page.screenshot() drops the backdrop in ${lost} case(s) the engine renders`);
  await page.close();
}

await browser.close();
await server.close();
