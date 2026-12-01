/**
 * Web capture of the parity screenshot set (plan.md §4), with each shot's element frames (`<id>.json`, the XCUIElement
 * export's counterpart, from the kit's accessibility tree and DOM rects): every state in `../uikit/manifest.json`, on every device and
 * variant the UIKit set has, driven through the simulator by the same launch route and gestures, and written to
 * `examples/projects/parity/web/<device>/<variant>/<id>.png` at the UIKit shots' pixel size (the full screen: status
 * bar and home indicator included, no device corners or sensor housing, as `simctl io screenshot` takes it).
 *
 *   npm run --prefix examples/simulator dev -- --port 5320 &   (or any running simulator)
 *   npx tsx examples/projects/parity/web/capture.ts [--url http://localhost:5320] [--device iphone|ipad]
 *       [--variant light-default,dark-default] [--state backlog,board] [--workers 4]
 *
 * Every state runs at Sunday 29 November 2026, 09:41 in Europe/London with the en-GB locale, as the UIKit set does:
 * Playwright pins the clock (`clock.setFixedTime`), the zone (`timezoneId`) and the locale, and the app also gets
 * `?clock=` / `?timeZone=` (App/AppClock.ts), the twins of `-clock` / `-timeZone`.
 *
 * The PNGs stay local (git-ignored). `capture-log.json` next to them lists states that couldn't be reached.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { webkit as chromium, type Browser, type Page } from 'playwright-core';
import { blurShot } from './blur-shot.ts';

const here = dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(readFileSync(join(here, '../uikit/manifest.json'), 'utf8')) as Manifest;

interface Locator { type?: string; label: string; match?: 'exact' | 'prefix' | 'contains'; bar?: boolean; index?: number }
interface Action { kind: string; element?: Locator; target?: Locator; duration?: number; direction?: string; text?: string; seconds?: number; offset?: [number, number] }
interface StateOverride { route?: string; actions?: Action[]; description?: string }
interface State { id: string; section: string; description: string; devices: DeviceID[]; route: string; actions?: Action[]; sidebar?: boolean; iphone?: StateOverride; ipad?: StateOverride }
type DeviceID = 'iphone' | 'ipad';
interface Variant { appearance: 'light' | 'dark' }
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

interface Job { device: DeviceID; variant: string; state: State }
const jobs: Job[] = [];
for (const device of ['iphone', 'ipad'] as DeviceID[]) {
  if (devicesWanted && !devicesWanted.has(device)) continue;
  for (const [variant, v] of Object.entries(manifest.variants)) {
    if (variantsWanted && !variantsWanted.has(variant)) continue;
    for (const state of manifest.states) {
      if (!state.devices.includes(device)) continue;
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
async function perform(page: Page, action: Action, shoot: (frames?: FrameElement[]) => Promise<void>, frames: () => Promise<FrameElement[]>): Promise<boolean> {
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
      // XCUITest can't snapshot a held gesture: the UIKit frames are from just before the lift, so export these then.
      const beforeLift = await frames();
      await page.mouse.down();
      await page.waitForTimeout(300);
      await page.mouse.move(s.x + s.w / 2 + 6, s.y + s.h / 2 + 6, { steps: 3 });
      await page.mouse.move(t.x + t.w * ox, t.y + t.h * oy, { steps: 30 });
      await page.waitForTimeout(((action.seconds ?? 2.5) * 0.5) * 1000);
      await shoot(beforeLift);
      await page.mouse.up();
      return true;
    }
    default:
      throw new Error(`unknown action ${action.kind}`);
  }
}

/** An element as XCUITest would list it, in screen points. */
interface FrameElement {
  type: 'staticText' | 'button' | 'link' | 'textField' | 'secureTextField' | 'searchField' | 'textView' | 'switch' | 'cell' | 'navigationBar' | 'tabBar' | 'segmentedControl';
  label: string;
  identifier: string;
  value: string | null;
  frame: [number, number, number, number];
  /** staticText: the number of text lines, and the text's alignment (centred labels compare centres, not widths). */
  lines?: number;
  align?: 'natural' | 'center' | 'right';
  /** Under a presentation or out of sight (another element is on top at its centre). */
  covered?: boolean;
}

/**
 * Runs in the page: the visible elements in the kit's accessibility tree and their DOM rects, in window points, the way
 * the UIKit capture exports XCUIElements. Static texts are each label's text runs (their tight text bounds, as the
 * harness compares text with UILabel frames); controls are their element boxes, labelled as XCUITest sees them.
 */
function collectFrames(): FrameElement[] {
  const win = document.querySelector('ui-window') as HTMLElement;
  const wr = win.getBoundingClientRect();
  const round = (n: number) => Math.round(n * 100) / 100;
  const rel = (r: DOMRect | { left: number; top: number; width: number; height: number }): [number, number, number, number] =>
    [round(r.left - wr.left), round(r.top - wr.top), round(r.width), round(r.height)];
  const onScreen = (r: DOMRect) => r.width > 0 && r.height > 0 && r.right > wr.left && r.left < wr.right && r.bottom > wr.top && r.top < wr.bottom;
  const norm = (s: string | null | undefined) => (s ?? '').replace(/[\s\u00a0\u2028]+/g, ' ').trim();
  const parentOf = (n: Node): Node | null => n.parentNode instanceof ShadowRoot ? n.parentNode.host : (n as Element).assignedSlot ?? n.parentNode;
  const ancestors = function* (n: Node) { for (let p: Node | null = n; p; p = parentOf(p)) yield p; };
  const topAt = (x: number, y: number) => {
    let e: Element | null = document.elementFromPoint(x, y);
    while (e?.shadowRoot) { const inner = e.shadowRoot.elementFromPoint(x, y); if (!inner || inner === e) break; e = inner; }
    return e;
  };
  // Covered: outside the topmost presentation (a sheet, alert, popover or menu), as XCUITest doesn't list what a
  // modal presentation covers. Bars and other overlaps don't count: UIKit lists rows under a tab bar.
  const presentations = [...win.children].filter((c) => /^ui-(sheet|alert-controller|popover|menu|context-menu)$/.test(c.localName));
  const modal = presentations.at(-1) ?? null;
  const covered = (el: Element, _r: DOMRect) => {
    if (!modal) return false;
    for (const a of ancestors(el)) if (a === modal) return false;
    return true;
  };
  const visible = (el: Element) => (el as HTMLElement).checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false;
  const label = (el: Element) => norm((el as HTMLElement & { accessibilityLabel?: string | null }).accessibilityLabel ?? el.getAttribute('aria-label'));

  // Elements that XCUITest lists as one control: their text isn't a separate static text.
  const CellClass = customElements.get('ui-collection-view-cell') as (new () => HTMLElement) | undefined;
  const controlType = (el: Element): FrameElement['type'] | null => {
    const tag = el.localName, role = el.getAttribute('role');
    if (tag === 'ui-navigation-bar') return 'navigationBar';
    if (tag === 'ui-tab-bar' || tag === 'ui-floating-tab-bar') return 'tabBar';
    if (tag === 'ui-segmented-control') return 'segmentedControl';
    if (tag === 'ui-switch' || role === 'switch') return 'switch';
    if (tag === 'ui-search-text-field') return 'searchField';
    if (tag === 'ui-text-field') return 'textField';
    if (tag === 'ui-text-view' && el.shadowRoot?.querySelector('textarea')) return 'textView';
    // Every collection-view cell, whatever its class (list rows, colour swatches, board cards), is a cell to XCUITest.
    if (tag === 'ui-collection-view-list-cell' || (tag.endsWith('-cell') && role === 'listitem') || (CellClass && el instanceof CellClass)) return 'cell';
    if (tag === 'a') return 'link';
    if (tag === 'button' || tag === 'ui-bar-button-item' || tag === 'ui-button' || role === 'button' || role === 'menuitem' || role === 'tab') return 'button';
    return null;
  };
  // Controls whose text belongs to them (leaf elements in XCUITest).
  const leafControl = (t: FrameElement['type']) => t === 'button' || t === 'switch' || t === 'textField' || t === 'searchField' || t === 'textView';
  // XCUITest lists a UIButton's title as a static text too (configuration buttons, swipe actions, the search bar's
  // Cancel); bar items, menu rows, segments and tabs are leaves.
  const titledButton = (el: Element) => el.localName === 'ui-button' || el.classList.contains('swipe-action') || el.classList.contains('cancel');

  const out: FrameElement[] = [];
  // The DOM element behind each exported element (a cell's texts are its descendants, not whatever overlaps it).
  const domOf = new Map<FrameElement, Element>();
  const texts = new Map<Element, { nodes: Text[] }>();
  const seen = new Set<Element>();
  const walk = (n: Node, insideLeaf: boolean) => {
    if (n.nodeType === Node.TEXT_NODE) {
      if (insideLeaf || !norm(n.textContent)) return;
      const parent = parentOf(n) as Element | null;
      if (!parent) return;
      // A label's runs group under the label (a <ui-label> host), else under their parent element.
      // A label's runs group under the label (a <ui-label> host), else under their nearest block-level ancestor, so the
      // runs of one attributed line ("MOB-5 · In Progress · Due Thu") stay one static text, as a UILabel is.
      let group: Element = parent;
      for (const a of ancestors(parent)) { if (a instanceof Element && a.localName === 'ui-label') { group = a; break; } }
      if (group === parent) {
        for (const a of ancestors(parent)) {
          if (!(a instanceof Element)) continue;
          group = a;
          const d = getComputedStyle(a).display;
          if (d !== 'inline' && d !== 'contents') break;
        }
      }
      const g = texts.get(group) ?? { nodes: [] };
      g.nodes.push(n as Text);
      texts.set(group, g);
      return;
    }
    if (!(n instanceof Element) || seen.has(n)) return;
    seen.add(n);
    if (n.localName === 'style' || n.localName === 'script') return;
    // XCUITest lists neither a context menu's preview content nor the iPad's floating tab bar.
    if (n.getAttribute('slot') === 'preview' && (parentOf(n) as Element | null)?.localName === 'ui-context-menu') return;
    if (n.localName === 'ui-floating-tab-bar') return;
    const cs = getComputedStyle(n);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    let leaf = insideLeaf;
    const type = insideLeaf ? null : controlType(n);
    if (type && visible(n)) {
      let r = n.getBoundingClientRect();
      // UINavigationBar starts below the status bar: from the bar row down, not the background under the status bar.
      if (type === 'navigationBar') {
        const bar = n.shadowRoot?.querySelector('[part=bar]')?.getBoundingClientRect();
        if (bar) r = new DOMRect(r.left, bar.top, r.width, r.bottom - bar.top);
      }
      // XCUITest reports a scrolled text view's frame clipped to the screen (a cell half off the top gives a text view from y 0),
      // unlike its cell, which keeps the full height.
      if (type === 'textView' && onScreen(r)) { const t = Math.max(r.top, wr.top), b = Math.min(r.bottom, wr.bottom); r = new DOMRect(r.left, t, r.width, b - t); }
      if (onScreen(r)) {
        const input = n.shadowRoot?.querySelector('input, textarea') as HTMLInputElement | HTMLTextAreaElement | null;
        let text = label(n);
        if (!text && type === 'navigationBar') text = norm((n as HTMLElement & { title?: string }).title);
        if (!text && (type === 'textField' || type === 'searchField')) text = norm(input?.getAttribute('placeholder'));
        if (!text && type !== 'navigationBar' && type !== 'tabBar' && type !== 'cell') text = norm(n.shadowRoot ? n.shadowRoot.textContent + ' ' + n.textContent : n.textContent);
        if (!text && type === 'cell') text = norm((n as HTMLElement & { contentConfiguration?: { text?: string } }).contentConfiguration?.text);
        const symbol = (n as HTMLElement & { image?: unknown }).image;
        if (!text && typeof symbol === 'string') text = symbol;
        const entry: FrameElement = { type: input && (input as HTMLInputElement).type === 'password' ? 'secureTextField' : type, label: text,
          identifier: n.id ?? '', value: input ? input.value : null, frame: rel(r), covered: covered(n, r) };
        out.push(entry);
        domOf.set(entry, n);
      }
      if (leafControl(type) && !(type === 'button' && titledButton(n))) leaf = true;
    }
    if (n.shadowRoot) n.shadowRoot.childNodes.forEach((c) => walk(c, leaf));
    if (n.localName === 'slot') (n as HTMLSlotElement).assignedNodes({ flatten: true }).forEach((c) => walk(c, leaf));
    else if (!n.shadowRoot) n.childNodes.forEach((c) => walk(c, leaf));
  };
  // The app's elements only, as XCUIApplication lists them: its layer and its presentations, not the window's own
  // chrome (status bar, home indicator) or a host's other layers (the simulator's home screen).
  const appLayer = win.querySelector(':scope > .app-layer');
  const roots = appLayer
    ? [appLayer, ...[...win.children].filter((c) => /^ui-(sheet|alert-controller|popover|menu|context-menu)$/.test(c.localName))]
    : [...win.children];
  for (const root of roots) walk(root, false);

  for (const [group, { nodes }] of texts) {
    if (!visible(group)) continue;
    const range = document.createRange();
    const rects: DOMRect[] = [];
    // A clamped or truncated label (numberOfLines: -webkit-line-clamp, nowrap with overflow: hidden) still lays out the
    // text it hides; only the runs inside the clipping boxes between the text and the label show, as a truncated
    // UILabel's one line does, cut where the box ends.
    const clips: { box: DOMRect; x: boolean; y: boolean }[] = [];
    for (const a of ancestors(nodes[0])) {
      if (!(a instanceof Element)) continue;
      const cs = getComputedStyle(a);
      const clamp = ((cs as CSSStyleDeclaration & { webkitLineClamp?: string }).webkitLineClamp ?? 'none') !== 'none';
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible' || clamp) clips.push({ box: a.getBoundingClientRect(), x: cs.overflowX !== 'visible', y: cs.overflowY !== 'visible' || clamp });
      if (a === group) break;
    }
    const clip = (r: DOMRect): DOMRect | null => {
      let left = r.left, right = r.right;
      for (const c of clips) {
        if (c.y && (r.top + r.height / 2 < c.box.top || r.top + r.height / 2 > c.box.bottom)) return null;
        if (c.x) { left = Math.max(left, c.box.left); right = Math.min(right, c.box.right); }
      }
      return right > left ? new DOMRect(left, r.top, right - left, r.height) : null;
    };
    for (const t of nodes) { range.selectNodeContents(t); rects.push(...range.getClientRects()); }
    const live = rects.filter((r) => r.width > 0 && r.height > 0).map(clip).filter((r): r is DOMRect => !!r);
    if (!live.length) continue;
    const left = Math.min(...live.map((r) => r.left)), top = Math.min(...live.map((r) => r.top));
    const right = Math.max(...live.map((r) => r.right)), bottom = Math.max(...live.map((r) => r.bottom));
    // A text view's paragraph is its line fragments (XCUITest lists those, lineHeight + leading tall), not the glyph boxes.
    const para = group instanceof Element && group.classList.contains('p') ? group.getBoundingClientRect() : null;
    const runs = para ? new DOMRect(Math.min(left, para.left + (parseFloat(getComputedStyle(group).paddingInlineStart) || 0) + (parseFloat(getComputedStyle(group).textIndent) || 0)), para.top, right - left, para.height) : new DOMRect(left, top, right - left, bottom - top);
    if (!onScreen(runs)) continue;
    const lines = new Set(live.map((r) => Math.round(r.top))).size;
    const alignEl = (nodes[0].parentNode instanceof Element ? nodes[0].parentNode : group) as Element;
    const ta = getComputedStyle(alignEl).textAlign;
    // UIKit reports a label's frame: its line boxes (UIFont.lineHeight rounded up to device pixels), not its glyphs.
    // The label element's own box is that frame, as the kit sets the line height: its content box less the negative
    // margins wrappingLineCSS uses to keep a paragraph's outer leading out of its layout. The x and width stay the
    // runs': UIKit's label width is its intrinsic text width (the comparison only uses it for unwrapped, left-aligned
    // text). A box that reaches more than half a line past the runs isn't a label's (a padded or stretched
    // container), so the runs stand.
    let box = runs;
    if (!para && (group.localName === 'ui-label' || group.part?.contains('text') || group.part?.contains('secondary-text'))) {
      const gr = group.getBoundingClientRect(), gs = getComputedStyle(group);
      const px = (v: string) => parseFloat(v) || 0;
      const y = gr.top + px(gs.paddingTop) + px(gs.borderTopWidth) - Math.min(0, px(gs.marginTop));
      const h = gr.bottom - px(gs.paddingBottom) - px(gs.borderBottomWidth) + Math.min(0, px(gs.marginBottom)) - y;
      const half = (parseFloat(getComputedStyle(alignEl).lineHeight) || 0) / 2;
      if (h > 0 && Math.abs(runs.top - y) <= half && Math.abs(y + h - runs.bottom) <= half) box = new DOMRect(runs.left, y, runs.width, h);
    }
    const entry: FrameElement = { type: 'staticText', label: norm(nodes.map((t) => t.textContent).join('')), identifier: '', value: null, frame: rel(box),
      lines, align: ta === 'center' ? 'center' : ta === 'right' || ta === 'end' ? 'right' : 'natural', covered: covered(group, box) };
    out.push(entry);
    domOf.set(entry, group);
  }
  // A cell without an accessibility label is labelled by its texts, joined with ", " (XCUITest's combined label).
  for (const cell of out) {
    if (cell.type !== 'cell' || cell.label) continue;
    const cellEl = domOf.get(cell)!;
    const inside = (t: FrameElement) => { const el = domOf.get(t); if (!el) return false; for (const a of ancestors(el)) if (a === cellEl) return true; return false; };
    cell.label = out.filter((t) => t.type === 'staticText' && inside(t))
      .sort((a, b) => a.frame[1] - b.frame[1] || a.frame[0] - b.frame[0]).map((t) => t.label).join(', ');
  }
  return out;
}

async function capture(browser: Browser, job: Job) {
  const device = manifest.devices[job.device];
  const v = manifest.variants[job.variant];
  const override = job.state[job.device] ?? {};
  const route = override.route ?? job.state.route;
  const actions = override.actions ?? job.state.actions ?? [];
  const out = join(process.env.WKOUT ?? join(here, 'wk'), job.device, job.variant, `${job.state.id}.png`);
  mkdirSync(dirname(out), { recursive: true });
  const sc = device.scale, blur = !!process.env.BLUR;
  const context = await browser.newContext({ viewport: { width: 1280, height: Number(process.env.VH ?? 1600) }, deviceScaleFactor: device.scale, locale: LOCALE, timezoneId: TIME_ZONE });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let navigations = 0;
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) navigations++; });
  try {
    // tsx keeps function names with a __name helper, which functions passed to page.evaluate carry into the page.
    await page.addInitScript(() => { (globalThis as { __name?: unknown }).__name = (f: unknown) => f; });
    await page.clock.setFixedTime(new Date(CLOCK));
    await page.addInitScript((s) => { localStorage.setItem('uikit-lit-simulator.system', JSON.stringify(s)); }, {
      device: device.simulator, orientation: 'portrait', appearance: v.appearance,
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
    const frames = () => page.evaluate(collectFrames);
    const shoot = async (preLift?: FrameElement[]) => {
      if (process.env.ALIGN) await page.evaluate((sc) => { const w = document.querySelector('ui-window') as HTMLElement; const y = w.getBoundingClientRect().top; const f = y - Math.floor(y * sc + 1e-6) / sc; if (f > 1e-6) { w.style.position = 'relative'; w.style.top = '-' + f + 'px'; } }, device.scale);
      const box = await page.locator('ui-window').boundingBox();
      if (!box) throw new Error('no window');
      const [w, h] = device.points; if (process.env.DBGBOX) console.log("box", box.x, box.y);
      if (blur) await blurShot(page, sc, { x: box.x, y: box.y, width: w, height: h }, out);
      else await page.screenshot({ path: out, clip: { x: box.x, y: box.y, width: w, height: h } });
      // The frames the UIKit capture exports as XCUIElements, at the same moment.
      const elements = preLift ?? await frames();
      writeFileSync(out.replace(/\.png$/, '.json'), JSON.stringify({ device: job.device, variant: job.variant, id: job.state.id, elements }, null, 1));
    };
    let shot = false;
    for (const action of actions) shot = (await perform(page, action, shoot, frames)) || shot;
    if (!shot) { await page.waitForTimeout(1200); await shoot(); }
    // A dev-server reload (another session editing the kit) resets the route: the shot is of the wrong state.
    if (navigations > 1) { rmSync(out, { force: true }); throw new Error(`page reloaded during the capture (${navigations} navigations)`); }
    if (errors.length) failures.push({ device: job.device, variant: job.variant, id: job.state.id, reason: `page errors: ${errors.join(' | ').slice(0, 300)}` });
  } catch (e) {
    failures.push({ device: job.device, variant: job.variant, id: job.state.id, reason: String((e as Error).message).split('\n')[0] });
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch({ headless: true });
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
