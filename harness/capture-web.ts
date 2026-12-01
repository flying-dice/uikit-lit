/**
 * Renders every fixture with uikit-lit and records, per idiom and appearance:
 *   <out>/<idiom>/snapshots/<id>-<style>.png   (same clip + scale as the UIKit probe)
 *   <out>/<idiom>/geometry.json               (text runs, symbols and root box, in the same
 *                                              coordinate space as the probe's view dump)
 *
 *   tsx harness/capture-web.ts --out harness/out/web [--browser webkit|chromium] [--only id1,id2] [--idiom pad|phone] [--no-lab]
 *
 * On macOS CI this runs in WebKit, where system-ui resolves to SF Pro — the only setup
 * in which text metrics can be compared with UIKit.
 */
import { createServer, build } from 'vite';
import { createServer as createHttp } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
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

/**
 * The page is served from a production bundle of the source as it is when the capture starts (vite build, then a static
 * server), not from the dev server: Vite's HMR / full reload fires whenever anyone edits src/ mid-capture, which reloads
 * the page into a half-initialised module graph ("window.renderFixture is not a function"). A bundle can't change under
 * the run. `--dev` keeps the dev server; `--bundle <dir>` reuses a bundle built earlier (a previous run's `--keep-bundle` dir).
 */
const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf', '.otf': 'font/otf' };
let bundleDir = args.bundle as string | undefined;
let ownBundle = false;
let closeServer: () => Promise<void>;
let url: string;
if (args.dev) {
  const server = await createServer({ root, server: { port: 5299, strictPort: false, hmr: false }, logLevel: 'error' });
  await server.listen();
  url = `http://localhost:${server.config.server.port}/harness/web/index.html`;
  closeServer = () => server.close();
} else {
  if (!bundleDir) {
    bundleDir = mkdtempSync(join(tmpdir(), 'uikit-lit-harness-'));
    ownBundle = true;
    await build({
      root, logLevel: 'error', base: './',
      // package.json's sideEffects list leaves out apple-assets/*.register.ts (the real SF fonts and symbols, pulled in by an eager
      // import.meta.glob), so a bundle would empty them and render in the open fallback fonts: keep those modules' side effects.
      plugins: [{ name: 'keep-apple-assets', transform(code: string, id: string) { return id.includes('/apple-assets/') ? { code, map: null, moduleSideEffects: true } : null; } }],
      build: { outDir: bundleDir, emptyOutDir: true, target: 'esnext', minify: false, chunkSizeWarningLimit: 1e9,
        rollupOptions: {
          input: [join(root, 'harness/web/index.html'), join(root, 'harness/web/backdrop-lab.html')] } },
    });
  }
  const dir = bundleDir;
  const http = createHttp((req, res) => {
    const p = join(dir, decodeURIComponent((req.url ?? '/').split('?')[0]));
    if (!p.startsWith(dir) || !existsSync(p)) { res.statusCode = 404; res.end(); return; }
    res.setHeader('content-type', MIME[p.slice(p.lastIndexOf('.'))] ?? 'application/octet-stream');
    res.setHeader('cache-control', 'no-store');
    res.end(readFileSync(p));
  });
  await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
  const port = (http.address() as { port: number }).port;
  url = `http://127.0.0.1:${port}/harness/web/index.html`;
  closeServer = async () => { http.close(); if (ownBundle && !args['keep-bundle']) rmSync(dir, { recursive: true, force: true }); else if (ownBundle) console.log(`bundle kept at ${dir}`); };
}
let browser = await launch();
console.log(`capturing with ${browser.browserType().name()} from ${url}`);

const RETRIES = Number(args.retries ?? 2);

/** Waits until nothing finite is still animating, then two frames and the fonts: the capture never lands mid-transition. */
async function settleAnimations(page: import('playwright-core').Page) {
  await page.evaluate(async () => {
    for (let i = 0; i < 20; i++) {
      const running = document.getAnimations().filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime as number));
      if (!running.length) break;
      await Promise.all(running.map((a) => a.finished.catch(() => {})));
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await document.fonts.ready;
  });
}

for (const idiom of (['pad', 'phone'] as const).filter((i) => !args.idiom || args.idiom === i)) {
  const d = DEVICES[idiom];
  const open = async () => {
    const page = await browser.newPage({ viewport: { width: d.width, height: d.height }, deviceScaleFactor: d.scale });
    page.on('pageerror', (e) => console.error(`[${idiom}] pageerror`, e.message));
    await page.goto(url);
    await page.waitForFunction(() => (window as any).fixturesReady === true && typeof (window as any).renderFixture === 'function');
    // Both modes (dev and bundle): nothing is drawn until the faces in use are loaded: the real SF faces when apple-assets is
    // present (and then it is an error if they are not registered, e.g. a bundle that tree-shook apple-assets/*.register.ts),
    // else the kit's open fallback. A bundle and the dev server must render pixel-identically; this makes a font race loud.
    const wantSF = existsSync(join(root, 'apple-assets/fonts.register.ts'));
    const fontState = await page.evaluate(async (sf) => {
      await document.fonts.ready;
      const used = [...document.fonts].filter((f) => (sf ? /^(SF UI|New York)/ : /^UIKit/).test(f.family.replace(/"/g, '')));
      await Promise.all(used.map((f) => f.load().catch(() => {})));
      await document.fonts.ready;
      return {
        count: used.length, bad: used.filter((f) => f.status !== 'loaded').map((f) => `${f.family}:${f.status}`),
        fallbackOff: getComputedStyle(document.documentElement).getPropertyValue('--ui-font-fallback').trim() === '0',
      };
    }, wantSF);
    if (fontState.bad.length || (wantSF && (!fontState.count || !fontState.fallbackOff))) {
      throw new Error(`fonts not ready (${args.dev ? 'dev' : 'bundle'}): registered ${fontState.count}, not loaded [${fontState.bad.join(' ')}], --ui-font-fallback off: ${fontState.fallbackOff}`);
    }
    if (process.env.FONTS_DEBUG) console.log(await page.evaluate(() => [...document.fonts].map((f) => `${f.family}:${f.status}`).join(' ')));
    return page;
  };
  let page = await open();
  const dir = join(out, idiom);
  mkdirSync(join(dir, 'snapshots'), { recursive: true });
  const geometry: Record<string, unknown> = {};

  const shoot = async (f: (typeof fixtures)[number], style: 'light' | 'dark') => {
    const { fullScreen } = await page.evaluate(([fx, i, s]) => (window as any).renderFixture(fx, i, s), [f, idiom, style] as const);
    await settleAnimations(page);
    const info = await page.evaluate((full) => (window as any).collectGeometry(full), fullScreen) as {
      clip: { x: number; y: number; width: number; height: number }; viewport: { width: number; height: number }; clipPad?: number[];
    };
    // The probe renders a 16 pt margin even where it falls outside the screen; Playwright can't, so record
    // how much of the requested clip was cut off (left, top, right, bottom) and let compare.ts pad it back.
    const c = info.clip; const vp = info.viewport;
    const pad = [Math.max(0, -c.x), Math.max(0, -c.y), Math.max(0, c.x + c.width - vp.width), Math.max(0, c.y + c.height - vp.height)];
    info.clipPad = pad;
    info.clip = { x: c.x + pad[0], y: c.y + pad[1], width: c.width - pad[0] - pad[2], height: c.height - pad[1] - pad[3] };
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
    const outPng = new PNG({ width: cw, height: ch });
    PNG.bitblt(shot, outPng, cl, ct, cw, ch, 0, 0);
    writeFileSync(join(dir, 'snapshots', `${f.id}-${style}.png`), PNG.sync.write(outPng));
    if (style === 'light') geometry[f.id] = info;
  };

  let todo: Array<[(typeof fixtures)[number], 'light' | 'dark']> = [];
  for (const f of fixtures) {
    if (f.idioms && !f.idioms.includes(idiom)) continue;
    if (only && !only.has(f.id)) continue;
    for (const style of ['light', 'dark'] as const) todo.push([f, style]);
  }
  // A fixture that throws is retried on a fresh page; only a fixture that fails every attempt is recorded as an error.
  for (let attempt = 0; todo.length; attempt++) {
    const failed: typeof todo = [];
    const errors = new Map<string, string>();
    for (const [f, style] of todo) {
      try { await shoot(f, style); } catch (e) { failed.push([f, style]); errors.set(f.id, (e as Error).message); }
    }
    if (!failed.length) break;
    if (attempt >= RETRIES) {
      for (const [f, style] of failed) { console.error(`[${idiom}] ${f.id} ${style}:`, errors.get(f.id)); geometry[f.id] = { error: errors.get(f.id) }; }
      break;
    }
    console.error(`[${idiom}] retrying ${failed.length} failed fixture(s) (attempt ${attempt + 1}/${RETRIES})`);
    await page.close().catch(() => {});
    // A WebKit crash takes the browser with it: start a new one rather than fail every remaining fixture.
    if (!browser.isConnected()) browser = await launch();
    page = await open();
    todo = failed;
  }
  writeFileSync(join(dir, 'geometry.json'), JSON.stringify(geometry, null, 2));
  console.log(`[${idiom}] ${Object.keys(geometry).length} fixtures`);
  await page.close();
}


const runLab = !only && args['no-lab'] === undefined;

// backdrop-filter lab: which ancestor configurations cut a backdrop off in this engine.
// WebKit renders backdrop-filter (headless too), but Playwright's WebKit page.screenshot() paints the page in
// software, and that path leaves backdrop-filter elements out entirely. So in WebKit the lab is read from a
// composited page.screencast frame instead. Those frames are JPEG and only come at 1× CSS pixels, which is fine
// for the lab's flat colours but not for scoring fixtures. `screenshotSeesBackdrop` records what the
// screenshot path shows, which is what compare.ts actually scores.
if (runLab) {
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
await closeServer!();
