/**
 * Web capture of the parity screenshot set (plan.md §4): every state in `../uikit/manifest.json`, on every device and
 * variant the UIKit set has, driven through the simulator by the same launch route and gestures, and written to
 * `examples/projects/parity/web/<device>/<variant>/<id>.png` at the UIKit shots' pixel size (the full screen: status
 * bar and home indicator included, no device corners or sensor housing, as `simctl io screenshot` takes it).
 *
 *   npm run --prefix examples/simulator dev -- --port 5320 &   (or any running simulator)
 *   npx tsx examples/projects/parity/web/capture.ts [--url http://localhost:5320] [--device iphone|ipad]
 *       [--variant light-default,dark-ax5] [--state backlog,board] [--workers 4]
 *
 * Every state runs at Sunday 29 November 2026, 09:41 in Europe/London with the en-GB locale, as the UIKit set does:
 * Playwright pins the clock (`clock.setFixedTime`), the zone (`timezoneId`) and the locale, and the app also gets
 * `?clock=` / `?timeZone=` (App/AppClock.ts), the twins of `-clock` / `-timeZone`.
 *
 * The PNGs stay local (git-ignored). `capture-log.json` next to them lists states that couldn't be reached.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright-core';

const here = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(join(here, '../uikit/manifest.json'), 'utf8')) as Manifest;

interface Locator { type?: string; label: string; match?: 'exact' | 'prefix' | 'contains'; bar?: boolean; index?: number }
interface Action { kind: string; element?: Locator; target?: Locator; duration?: number; direction?: string; text?: string; seconds?: number; offset?: [number, number] }
interface StateOverride { route?: string; actions?: Action[]; description?: string }
interface State { id: string; section: string; description: string; devices: DeviceID[]; route: string; actions?: Action[]; contrast?: boolean; sidebar?: boolean; iphone?: StateOverride; ipad?: StateOverride }
type DeviceID = 'iphone' | 'ipad';
interface Variant { appearance: 'light' | 'dark'; contentSize: string; increaseContrast: boolean }
interface Manifest { devices: Record<DeviceID, { simulator: string; points: [number, number]; scale: number }>; variants: Record<string, Variant>; states: State[] }

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) args.set(process.argv[i].slice(2), process.argv[i + 1] ?? '');
const baseURL = args.get('url') ?? 'http://localhost:5320';
const only = (key: string) => (args.get(key) ? new Set(args.get(key)!.split(',')) : null);
const devicesWanted = only('device'), variantsWanted = only('variant'), statesWanted = only('state');
const workers = Number(args.get('workers') ?? 4);
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const CLOCK = '2026-11-29T09:41:00Z';
const TIME_ZONE = 'Europe/London';
const LOCALE = 'en-GB';
/** The manifest's content sizes, as UIContentSizeCategory values. */
const contentSizes: Record<string, string> = {
  large: 'large',
  'accessibility-extra-extra-extra-large': 'accessibilityExtraExtraExtraLarge',
};

interface Job { device: DeviceID; variant: string; state: State }
const jobs: Job[] = [];
for (const device of ['iphone', 'ipad'] as DeviceID[]) {
  if (devicesWanted && !devicesWanted.has(device)) continue;
  for (const [variant, v] of Object.entries(manifest.variants)) {
    if (variantsWanted && !variantsWanted.has(variant)) continue;
    for (const state of manifest.states) {
      if (!state.devices.includes(device)) continue;
      if (v.increaseContrast && !state.contrast) continue;
      if (statesWanted && !statesWanted.has(state.id)) continue;
      jobs.push({ device, variant, state });
    }
  }
}

const failures: { device: DeviceID; variant: string; id: string; reason: string }[] = [];

/** Runs in the page: find the element a locator names, the way XCUITest matches accessibility labels. */
function locate(locator: Locator): { x: number; y: number; w: number; h: number } | null {
  const walk = (node: Document | ShadowRoot, fn: (el: Element) => void) => {
    for (const el of node.querySelectorAll('*')) { fn(el); if (el.shadowRoot) walk(el.shadowRoot, fn); }
  };
  const want = locator.label;
  const matches = (text: string | null | undefined) => {
    if (typeof text !== 'string') return false;
    const t = text.trim();
    return locator.match === 'prefix' ? t.startsWith(want) : locator.match === 'contains' ? t.includes(want) : t === want;
  };
  const ownText = (el: Element) => [...el.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent ?? '').join('').trim();
  const label = (el: Element) => (el as HTMLElement & { accessibilityLabel?: string | null }).accessibilityLabel ?? el.getAttribute('aria-label');
  const visible = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (el as HTMLElement).checkVisibility?.() !== false; };
  // The element on top at a point, through shadow roots (a sheet or menu covers what's under it).
  const topAt = (x: number, y: number) => {
    let e: Element | null = document.elementFromPoint(x, y);
    while (e?.shadowRoot) { const inner = e.shadowRoot.elementFromPoint(x, y); if (!inner || inner === e) break; e = inner; }
    return e;
  };
  const covers = (el: Element, e: Element | null) => { for (let n: Node | null = e; n; n = n.parentNode ?? (n as ShadowRoot).host ?? null) if (n === el) return true; return false; };
  const hits: Element[] = [];
  walk(document, (el) => {
    if (!visible(el)) return;
    const tag = el.localName;
    switch (locator.type ?? 'any') {
      case 'button':
        if (locator.bar) { if (tag === 'ui-bar-button-item' && (matches(label(el)) || matches((el as HTMLElement & { title: string }).title) || matches(el.shadowRoot?.textContent))) hits.push(el); return; }
        if (tag === 'ui-bar-button-item' && (matches(label(el)) || matches((el as HTMLElement & { title: string }).title) || matches(el.shadowRoot?.textContent))) hits.push(el);
        else if ((tag === 'button' || el.getAttribute('role') === 'menuitem' || el.getAttribute('role') === 'button') && (matches(label(el)) || matches(el.textContent))) hits.push(el);
        else if (ownText(el) && matches(ownText(el)) && el.closest?.('ui-menu, ui-alert-controller, ui-context-menu') === null && (el.getRootNode() as ShadowRoot).host?.localName?.match(/ui-menu|ui-alert|ui-context-menu|ui-button/)) hits.push(el);
        return;
      case 'cell': {
        const isCell = tag === 'ui-collection-view-list-cell' || tag.endsWith('-cell');
        if (isCell && (matches(label(el)) || matches((el as HTMLElement & { contentConfiguration?: { text?: string } }).contentConfiguration?.text))) hits.push(el);
        return;
      }
      case 'staticText': if (matches(ownText(el))) hits.push(el); return;
      case 'link': if (tag === 'a' && matches(el.textContent)) hits.push(el); return;
      case 'textField': if (tag === 'input' && (matches(el.getAttribute('placeholder')) || matches(el.getAttribute('aria-label')))) hits.push(el); return;
      case 'datePicker':
        if (tag === 'ui-collection-view-list-cell' && matches((el as HTMLElement & { contentConfiguration?: { text?: string } }).contentConfiguration?.text)) {
          let picker: Element | null = null;
          walk(el.shadowRoot ?? (el as unknown as ShadowRoot), (d) => { if (!picker && d.localName === 'ui-date-picker') picker = d; });
          el.querySelectorAll('ui-date-picker').forEach((d) => { picker ??= d; });
          if (picker) hits.push(picker);
        }
        return;
      default: if (matches(label(el)) || matches(ownText(el))) hits.push(el);
    }
  });
  const onTop = hits.filter((el) => { const r = el.getBoundingClientRect(); return covers(el, topAt(r.x + r.width / 2, r.y + r.height / 2)); });
  const pool = onTop.length ? onTop : hits;
  const el = pool[locator.index ?? 0] ?? null;
  if (!el) return null;
  // Below the fold, or under a bar: scroll it into the middle and look again (the UIKit capture scrolls too).
  if (!onTop.includes(el)) { el.scrollIntoView({ block: 'center' }); return null; }
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
}

async function find(page: Page, locator: Locator | undefined) {
  if (!locator) throw new Error('action without an element');
  for (let attempt = 0; attempt < 10; attempt++) {
    const box = await page.evaluate(locate, locator);
    if (box) return box;
    await page.waitForTimeout(300);
  }
  throw new Error(`no element ${locator.type ?? 'any'} "${locator.label}"`);
}

/** A touch gesture from the centre of `box` by (dx, dy) in CSS pixels. */
async function touchDrag(page: Page, box: { x: number; y: number; w: number; h: number }, dx: number, dy: number) {
  await page.evaluate(async ([b, dx, dy]) => {
    const x0 = b.x + b.w / 2 + (dx < 0 ? b.w * 0.3 : dx > 0 ? -b.w * 0.3 : 0), y0 = b.y + b.h / 2;
    let target: Element | null = document.elementFromPoint(x0, y0);
    while (target?.shadowRoot) { const inner = target.shadowRoot.elementFromPoint(x0, y0); if (!inner || inner === target) break; target = inner; }
    const ev = (type: string, x: number, y: number, on: EventTarget) => on.dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true, pointerType: 'touch', pointerId: 7, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, isPrimary: true }));
    if (!target) return;
    ev('pointerdown', x0, y0, target);
    for (let i = 1; i <= 14; i++) { ev('pointermove', x0 + (dx * i) / 14, y0 + (dy * i) / 14, window); await new Promise((r) => requestAnimationFrame(r)); }
    ev('pointerup', x0 + dx, y0 + dy, window);
  }, [box, dx, dy] as const);
}

/** Returns true when the action took the shot itself (dragHold captures mid-drag). */
async function perform(page: Page, action: Action, shoot: () => Promise<void>): Promise<boolean> {
  switch (action.kind) {
    case 'tap': {
      const b = await find(page, action.element);
      await page.mouse.click(b.x + b.w / 2, b.y + b.h / 2);
      await page.waitForTimeout(700);
      return false;
    }
    case 'press': {
      const b = await find(page, action.element);
      const type = action.element?.type;
      const x = b.x + b.w / 2, y = b.y + b.h / 2;
      if (type === 'button') {
        // A long press on a bar button item with a menu (touch, as on iPhone).
        await page.evaluate(async ([x, y, ms]) => {
          let t: Element | null = document.elementFromPoint(x, y);
          while (t?.shadowRoot) { const inner = t.shadowRoot.elementFromPoint(x, y); if (!inner || inner === t) break; t = inner; }
          if (!t) return;
          const ev = (type: string) => t!.dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true, pointerType: 'touch', pointerId: 9, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, isPrimary: true }));
          ev('pointerdown');
          await new Promise((r) => setTimeout(r, ms));
          ev('pointerup');
        }, [x, y, (action.duration ?? 1.0) * 1000] as const);
      } else {
        // Cells, rows and links: the context-menu interaction (long press on touch, secondary click with a pointer).
        await page.evaluate(([x, y]) => {
          let t: Element | null = document.elementFromPoint(x, y);
          while (t?.shadowRoot) { const inner = t.shadowRoot.elementFromPoint(x, y); if (!inner || inner === t) break; t = inner; }
          t?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, composed: true, cancelable: true, clientX: x, clientY: y }));
        }, [x, y] as const);
      }
      await page.waitForTimeout(1200);
      return false;
    }
    case 'swipe': {
      const b = await find(page, action.element);
      const d = action.direction === 'left' ? [-180, 0] : action.direction === 'right' ? [180, 0] : action.direction === 'up' ? [0, -300] : [0, 300];
      await touchDrag(page, b, d[0], d[1]);
      await page.waitForTimeout(800);
      return false;
    }
    case 'type':
      await page.keyboard.type(action.text ?? '', { delay: 30 });
      await page.waitForTimeout(400);
      return false;
    case 'wait':
      await page.waitForTimeout((action.seconds ?? 1) * 1000);
      return false;
    case 'dragHold': {
      const s = await find(page, action.element);
      const t = await find(page, action.target);
      const [ox, oy] = action.offset ?? [0.5, 0.5];
      await page.mouse.move(s.x + s.w / 2, s.y + s.h / 2);
      await page.mouse.down();
      await page.waitForTimeout(300);
      await page.mouse.move(s.x + s.w / 2 + 6, s.y + s.h / 2 + 6, { steps: 3 });
      await page.mouse.move(t.x + t.w * ox, t.y + t.h * oy, { steps: 30 });
      await page.waitForTimeout(((action.seconds ?? 2.5) * 0.5) * 1000);
      await shoot();
      await page.mouse.up();
      return true;
    }
    default:
      throw new Error(`unknown action ${action.kind}`);
  }
}

async function capture(browser: Browser, job: Job) {
  const device = manifest.devices[job.device];
  const v = manifest.variants[job.variant];
  const override = job.state[job.device] ?? {};
  const route = override.route ?? job.state.route;
  const actions = override.actions ?? job.state.actions ?? [];
  const out = join(here, job.device, job.variant, `${job.state.id}.png`);
  mkdirSync(dirname(out), { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 1600 }, deviceScaleFactor: device.scale, locale: LOCALE, timezoneId: TIME_ZONE });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    // tsx keeps function names with a __name helper, which functions passed to page.evaluate carry into the page.
    await page.addInitScript(() => { (globalThis as { __name?: unknown }).__name = (f: unknown) => f; });
    await page.clock.setFixedTime(new Date(CLOCK));
    await page.addInitScript((s) => { localStorage.setItem('uikit-lit-simulator.system', JSON.stringify(s)); }, {
      device: device.simulator, orientation: 'portrait', appearance: v.appearance,
      contentSizeCategory: contentSizes[v.contentSize] ?? 'large', increaseContrast: v.increaseContrast,
    });
    const query = new URLSearchParams({
      launch: 'com.example.projects', resetStore: 'YES', sidebarHidden: job.state.sidebar ? 'NO' : 'YES',
      clock: CLOCK, timeZone: TIME_ZONE, route,
    });
    await page.goto(`${baseURL}/?${query}`);
    await page.waitForSelector('projects-root-tab-bar-controller', { timeout: 15000 });
    // The screenshot tool sees the screen, not the device: no rounded corners, bezel or sensor housing.
    await page.addStyleTag({ content: 'ui-window { border-radius: 0 !important; box-shadow: none !important; } .app-frame { clip-path: none !important; }' });
    await page.evaluate(() => {
      const win = document.querySelector('ui-window');
      const sheet = new CSSStyleSheet();
      sheet.replaceSync('.island { display: none !important; }');
      if (win?.shadowRoot) win.shadowRoot.adoptedStyleSheets = [...win.shadowRoot.adoptedStyleSheets, sheet];
    });
    // Route steps run 0.6 s apart after launch (the UIKit capture waits 1.6 s + 0.6 s per step).
    const steps = route ? route.split(',').length : 0;
    await page.waitForTimeout(1600 + steps * 600 + 500);
    const shoot = async () => {
      const box = await page.locator('ui-window').boundingBox();
      if (!box) throw new Error('no window');
      const [w, h] = device.points;
      await page.screenshot({ path: out, clip: { x: Math.round(box.x), y: Math.round(box.y), width: w, height: h } });
    };
    let shot = false;
    for (const action of actions) shot = (await perform(page, action, shoot)) || shot;
    if (!shot) { await page.waitForTimeout(1200); await shoot(); }
    if (errors.length) failures.push({ device: job.device, variant: job.variant, id: job.state.id, reason: `page errors: ${errors.join(' | ').slice(0, 300)}` });
  } catch (e) {
    failures.push({ device: job.device, variant: job.variant, id: job.state.id, reason: String((e as Error).message).split('\n')[0] });
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch({ executablePath: chrome, headless: true });
let next = 0, done = 0;
const started = Date.now();
await Promise.all(Array.from({ length: Math.max(1, workers) }, async () => {
  while (next < jobs.length) {
    const job = jobs[next++];
    await capture(browser, job);
    done++;
    if (done % 20 === 0 || done === jobs.length) console.log(`${done}/${jobs.length} (${Math.round((Date.now() - started) / 1000)} s)`);
  }
}));
await browser.close();
writeFileSync(join(here, 'capture-log.json'), JSON.stringify({ generated: new Date().toISOString(), jobs: jobs.length, failures }, null, 2));
console.log(`captured ${jobs.length - failures.filter((f) => !f.reason.startsWith('page errors')).length}/${jobs.length}; ${failures.length} problems (capture-log.json)`);
