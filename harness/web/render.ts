/**
 * Builds each fixture from harness/fixtures.json with uikit-lit, placed exactly where the
 * Swift probe places the UIKit original (leaf views at (40, 140) in the root view, lists at
 * (0, 120), navigation controllers at (0, 0), full-screen fixtures fill the window).
 */
/// <reference types="vite/client" />
import '../../src/index.js';
import { loadSystemFonts } from '../../src/foundation/system-fonts.js';

// Apple's SF Symbols and SF fonts, when extracted on this machine (apple-assets/, git-ignored; README → Apple assets).
// Matches nothing in a checkout without them, which runs on the open alternatives.
import.meta.glob('../../apple-assets/*.register.ts', { eager: true });
import { menu as makeMenu, action, presentMenu } from '../../src/foundation/menu.js';
import { UIFont } from '../../src/foundation/font.js';
import { UIListContentConfiguration } from '../../src/components/molecules/list-content-configuration.js';
import type { UIWindow } from '../../src/components/templates/window.js';

type Props = Record<string, any>;
interface Fixture { id: string; kind: string; width?: number | 'screen'; height?: number | 'screen'; props: Props; idioms?: string[] }

const DEVICES = { pad: 'iPad Pro 13-inch (M4)', phone: 'iPhone 16 Pro' } as const;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, unknown> = {}, children: (Node | string)[] = []): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null) continue;
    if (k.startsWith('.')) { (e as any)[k.slice(1)] = v; continue; }
    if (v === false) continue;
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) e.append(c);
  return e;
}

const barItem = (d: Props, slot?: string) => el('ui-bar-button-item', {
  slot, 'system-item': d.systemItem, image: d.image, title: d.title, 'item-style': d.style,
});

function leaf(node: HTMLElement, width: number | undefined, screenW: number, atBottom = false) {
  node.style.position = 'absolute';
  node.style.left = width && width >= screenW ? '0px' : '40px';
  if (atBottom) node.style.bottom = '0px'; else node.style.top = '140px';
  if (width) node.style.width = `${width}px`;
  return node;
}

async function settle(ms = 600) {
  await new Promise((r) => setTimeout(r, ms));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  // Any face the fixture's text started loading (layout has run by now) must arrive before the capture.
  await document.fonts.ready;
}

/**
 * Renders a fixture into a fresh window. `host` defaults to the page body (the harness clears it first); Storybook
 * passes its story element, and `chrome` keeps the status bar and home indicator there.
 */
export async function renderFixture(f: Fixture, idiom: 'pad' | 'phone', style: 'light' | 'dark',
  options: { host?: HTMLElement; chrome?: boolean } = {}): Promise<{ selector: string; fullScreen: boolean }> {
  const host = options.host ?? document.body;
  host.innerHTML = '';
  // UIKit snapshots (drawHierarchy on the app window) never contain the status bar or home indicator.
  const win = el('ui-window', { device: DEVICES[idiom], 'user-interface-style': style, id: 'win', 'draws-system-chrome': options.chrome ? 'true' : 'false' }) as UIWindow;
  host.append(win);
  await win.updateComplete;
  const screenW = win.screenSize.width;
  const screenH = win.screenSize.height;
  const W = f.width === 'screen' ? screenW : f.width;
  const H = f.height === 'screen' ? screenH : f.height;
  const p = f.props;
  let node: HTMLElement;
  let fullScreen = false;
  switch (f.kind) {
    case 'button':
      node = leaf(el('ui-button', {
        configuration: p.style, title: p.title, subtitle: p.subtitle, image: p.image, 'button-size': p.buttonSize,
        'corner-style': p.cornerStyle, disabled: p.enabled === false,
      }), W, screenW); break;
    case 'legacyButton':
      node = leaf(el('ui-button', { 'button-type': p.type, title: p.title }), W, screenW); break;
    case 'switch': node = leaf(el('ui-switch', { on: p.on }), undefined, screenW); break;
    case 'slider': node = leaf(el('ui-slider', { value: p.value }), W ?? 300, screenW); break;
    case 'stepper': node = leaf(el('ui-stepper', { value: p.value }), undefined, screenW); break;
    case 'segmented': node = leaf(el('ui-segmented-control', { items: (p.items as string[]).join(','), 'selected-segment-index': p.selected }), W, screenW); break;
    case 'progress': node = leaf(el('ui-progress-view', { progress: p.progress, 'progress-view-style': p.style }), W ?? 300, screenW); break;
    case 'activity': node = leaf(el('ui-activity-indicator-view', { 'indicator-style': p.style, animating: 'false', '.isAnimating': false, 'hides-when-stopped': 'false' }), undefined, screenW); break;
    case 'pageControl': node = leaf(el('ui-page-control', { 'number-of-pages': p.pages, 'current-page': p.current, 'background-style': p.backgroundStyle }), undefined, screenW); break;
    case 'textField': node = leaf(el('ui-text-field', { 'border-style': p.borderStyle, placeholder: p.placeholder, '.text': p.text ?? '' }), W ?? 260, screenW); break;
    case 'searchTextField': node = leaf(el('ui-search-text-field', { placeholder: p.placeholder }), W ?? 300, screenW); break;
    case 'searchBar': node = leaf(el('ui-search-bar', { placeholder: p.placeholder, 'shows-cancel-button': p.showsCancelButton }), W ?? 390, screenW); break;
    case 'labels': {
      const box = el('div', { style: 'display:flex;flex-direction:column;align-items:flex-start' });
      for (const s of p.styles as string[]) box.append(el('ui-label', { font: s, text: s }));
      node = leaf(box, W ?? 400, screenW); break;
    }
    case 'labelLines': {
      const box = el('div', { style: 'display:flex;flex-direction:column;align-items:stretch' });
      for (const l of p.labels as Props[]) {
        box.append(el('ui-label', { font: l.style ?? `system:${l.size ?? 17}`, text: l.text, 'number-of-lines': l.lines ?? 0, style: 'display:block' }));
      }
      node = leaf(box, W ?? 300, screenW); break;
    }
    case 'list': {
      const cv = el('ui-collection-view', { 'list-appearance': p.appearance, scrolls: 'false' });
      for (const s of p.sections as Props[]) {
        const sec = el('ui-list-section', { header: s.header, footer: s.footer, 'header-style': p.headerStyle === 'prominent' ? 'prominent' : undefined });
        for (const c of s.cells as Props[]) {
          const cell = el('ui-collection-view-list-cell', {
            configuration: c.config, text: c.text, 'secondary-text': c.secondaryText, image: c.image,
            accessories: (c.accessories ?? []).join(' '), selected: c.selected,
          });
          if (c.textStyle || c.secondaryTextStyle) {
            // Fonts as apps set them: textProperties.font / secondaryTextProperties.font = UIFont.preferredFont(style).
            const content = (UIListContentConfiguration as unknown as Record<string, () => UIListContentConfiguration>)[c.config ?? 'cell']();
            content.text = c.text; content.secondaryText = c.secondaryText ?? null;
            if (c.textStyle) content.textProperties.font = UIFont.preferredFont(c.textStyle);
            if (c.secondaryTextStyle) content.secondaryTextProperties.font = UIFont.preferredFont(c.secondaryTextStyle);
            cell.contentConfiguration = content;
          }
          sec.append(cell);
        }
        cv.append(sec);
      }
      Object.assign(cv.style, { position: 'absolute', left: '0px', top: '120px', width: `${W ?? 390}px`, height: `${H ?? 400}px`, overflow: 'hidden' });
      node = cv; break;
    }
    case 'contentUnavailable':
      node = leaf(el('ui-content-unavailable-view', { image: p.image, text: p.text, 'secondary-text': p.secondaryText, 'button-title': p.buttonTitle }), W ?? 390, screenW);
      node.style.height = `${H ?? 400}px`; break;
    case 'navigationBar': {
      const nav = el('ui-navigation-controller', { 'prefers-large-titles': p.largeTitle });
      if (p.backTitle) nav.append(el('ui-view-controller', { title: p.backTitle }));
      const vc = el('ui-view-controller', { title: p.title, 'large-title-display-mode': p.largeTitle ? 'always' : undefined });
      for (const d of p.rightItems ?? []) vc.append(barItem(d, 'trailing-items'));
      for (const d of p.leftItems ?? []) vc.append(barItem(d, 'leading-items'));
      nav.append(vc);
      Object.assign(nav.style, { position: 'absolute', left: '0px', top: '0px', width: `${W}px`, height: `${H ?? 160}px` });
      node = nav; break;
    }
    case 'toolbar': {
      const tb = el('ui-toolbar', { 'bar-position': 'any' });
      for (const d of p.items ?? []) tb.append(barItem(d));
      node = leaf(tb, W, screenW); break;
    }
    case 'tabBar': {
      const tb = el('ui-tab-bar', { 'selected-index': p.selected ?? 0 });
      for (const d of p.items ?? []) tb.append(el('ui-tab-bar-item', { title: d.title, image: d.image, 'badge-value': d.badge }));
      tb.style.setProperty('--ui-safe-area-bottom', '0px');
      node = leaf(tb, W, screenW); break;
    }
    case 'tabBarController': {
      const tbc = el('ui-tab-bar-controller', { mode: p.mode, '.sidebarHidden': !p.sidebarVisible });
      (p.tabs as Props[]).forEach((t, i) => {
        const nav = el('ui-navigation-controller');
        nav.append(el('ui-view-controller', { title: t.title }));
        tbc.append(el('ui-tab', { identifier: `tab${i}`, title: t.title, image: t.image }, [nav]));
      });
      node = tbc; fullScreen = true; break;
    }
    case 'splitView': {
      const svc = el('ui-split-view-controller', { 'split-style': p.style, 'preferred-split-behavior': 'tile',
        'preferred-display-mode': p.style === 'tripleColumn' ? 'twoBesideSecondary' : 'oneBesideSecondary' });
      const col = (slot: string, title: string) => { const n = el('ui-navigation-controller', { slot }); n.append(el('ui-view-controller', { title })); return n; };
      svc.append(col('primary', 'Primary'));
      if (p.style === 'tripleColumn') svc.append(col('supplementary', 'Supplementary'));
      svc.append(col('secondary', 'Secondary'));
      node = svc; fullScreen = true; break;
    }
    case 'alert': case 'actionSheet': {
      const a = el('ui-alert-controller', { title: p.title, message: p.message, 'preferred-style': f.kind === 'alert' ? 'alert' : 'actionSheet' });
      for (const d of p.actions ?? []) a.append(el('ui-alert-action', { title: d.title, 'action-style': d.style }));
      if (f.kind === 'actionSheet') {
        // The probe anchors iPad action sheets to a 1 × 1 sourceRect at (midX, 200) of the root view.
        const anchor = el('div', {});
        anchor.style.cssText = `position:absolute;left:${screenW / 2}px;top:200px;width:1px;height:1px`;
        win.append(anchor);
        (a as any).source = anchor;
      }
      win.append(a);
      await settle(50);
      (a as any).present();
      node = a; fullScreen = true; break;
    }
    case 'sheet': {
      const s = el('ui-sheet', { detents: p.detent === 'large' || p.detent === 'none' ? 'large' : 'medium,large', 'prefers-grabber-visible': p.grabber,
        'modal-presentation-style': p.detent === 'none' ? 'formSheet' : undefined });
      // The probe presents over a root view controller whose view is a plain systemBackground UIView.
      const root = el('ui-view', { 'background-color': 'systemBackground' });
      Object.assign(root.style, { position: 'absolute', inset: '0' });
      win.append(root, s);
      await settle(50);
      (s as any).present();
      node = s; fullScreen = true; break;
    }
    case 'menu': {
      const b = el('ui-button', { configuration: 'plain', title: 'Menu' });
      Object.assign(b.style, { position: 'absolute', left: '40px', top: '160px', width: '100px', height: '44px' });
      win.append(b);
      await settle(50);
      presentMenu(makeMenu({ children: (p.items as Props[]).map((d) => action({ title: d.title, image: d.image, attributes: d.destructive ? ['destructive'] : [] })) }), b);
      node = b; fullScreen = true; break;
    }
    default:
      throw new Error(`unsupported kind ${f.kind}`);
  }
  if (!node.isConnected) win.append(node);
  node.id = 'fixture';
  await settle();
  return { selector: '#fixture', fullScreen };
}

/** Text runs, symbols and boxes in the probe's coordinate space (fixture root or window). */
export function collectGeometry(full: boolean) {
  const win = document.querySelector('ui-window')!;
  const fixture = document.getElementById('fixture')!;
  const rootEl = full ? win : fixture;
  const base = rootEl.getBoundingClientRect();
  const rel = (r: DOMRect) => [r.left - base.left, r.top - base.top, r.width, r.height].map((n) => Math.round(n * 1000) / 1000);
  const texts: unknown[] = [];
  const images: unknown[] = [];
  const walk = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) {
      const t = n.textContent?.trim();
      const parent = n.parentElement ?? ((n.parentNode as ShadowRoot | null)?.host as HTMLElement | undefined);
      if (t && parent) {
        const range = document.createRange();
        range.selectNodeContents(n);
        const r = range.getBoundingClientRect();
        const cs = getComputedStyle(parent);
        if (r.width > 0 && cs.visibility !== 'hidden' && cs.display !== 'none') {
          texts.push({ text: t, rect: rel(r), fontSize: parseFloat(cs.fontSize), fontWeight: Number(cs.fontWeight), color: cs.color,
            letterSpacing: cs.letterSpacing, lineHeight: cs.lineHeight, fontFamily: cs.fontFamily });
        }
      }
      return;
    }
    if (n instanceof Element) {
      if (n.tagName === 'UI-IMAGE-VIEW') {
        const r = n.getBoundingClientRect();
        const img = (n as any).image;
        if (r.width > 0) images.push({ name: typeof img === 'string' ? img : img?.systemName ?? null, rect: rel(r) });
      }
      if (n.shadowRoot) n.shadowRoot.childNodes.forEach(walk);
      if (n.tagName === 'SLOT') (n as HTMLSlotElement).assignedNodes({ flatten: true }).forEach(walk);
      else if (!n.shadowRoot) n.childNodes.forEach(walk);
    }
  };
  walk(rootEl);
  const fr = fixture.getBoundingClientRect();
  const wr = win.getBoundingClientRect();
  return {
    root: rel(base), frame: [fr.left - wr.left, fr.top - wr.top, fr.width, fr.height], texts, images,
    clip: full ? { x: wr.left, y: wr.top, width: wr.width, height: wr.height } : { x: fr.left - 16, y: fr.top - 16, width: fr.width + 32, height: fr.height + 32 },
    viewport: { width: wr.width, height: wr.height },
  };
}

(window as any).collectGeometry = collectGeometry;
(window as any).renderFixture = renderFixture;
// The bundled iOS fonts load before the first capture, so no fixture is drawn in a fallback font.
await loadSystemFonts();
(window as any).fixturesReady = true;
