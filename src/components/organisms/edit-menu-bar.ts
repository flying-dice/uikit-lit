/**
 * The horizontal edit menu UIKit shows above a selection after a touch long-press (UIEditMenuInteraction on iPhone):
 * a rounded bar of the menu's actions ("Cut | Copy | Paste"), with a chevron to page when they do not fit. The pointer
 * path keeps the vertical menu (presentMenu). It registers itself with edit-menu-interaction.ts on import.
 *
 * Geometry and colours are measured from UIKit (probe fixtures edit-menu-bar and edit-menu-bar-paged, iOS 18.2): a 40 pt bar,
 * 16 pt item padding, a 7.7 pt arrow whose tip sits 6.7 pt from the source point, 2 px (0.667 pt on a 3x phone) dividers, a 33.3 pt chevron item.
 */
import { setEditMenuBarPresenter } from '../../foundation/edit-menu-interaction.js';
import { closestComposed } from '../../foundation/view.js';
import type { UIMenu, UIMenuAction } from '../../foundation/menu.js';

const BAR_HEIGHT = 40, ARROW = 7.7, MARGIN = 8, TIP_GAP = 6.37, PAD = 16, CHEVRON = 33.3, DIV = 43 / 64; /* 2 device pixels on a 3x phone, on WebKit's 1/64 pt layout grid (2/3 would floor to 1.97 px) */

/** The actions the bar shows: the menu's leaf actions, inline groups flattened, submenus as their own entry. */
export function editMenuBarActions(menu: UIMenu): UIMenuAction[] {
  const out: UIMenuAction[] = [];
  for (const c of menu.children) {
    if (c.kind === 'action') { if (!c.isHidden) out.push(c); } else if (c.kind === 'menu') out.push(...editMenuBarActions(c));
  }
  return out;
}

/** Splits the actions into pages that fit `available` pt (each item `itemWidths[i]`, a 36 pt chevron when paging). */
export function editMenuBarPages(itemWidths: number[], available: number, chevron = CHEVRON): number[][] {
  const total = itemWidths.reduce((a, b) => a + b, 0);
  if (total <= available) return [itemWidths.map((_, i) => i)];
  const pages: number[][] = []; let page: number[] = []; let used = 0;
  itemWidths.forEach((w, i) => {
    if (page.length && used + w > available - chevron) { pages.push(page); page = []; used = 0; }
    page.push(i); used += w;
  });
  if (page.length) pages.push(page);
  return pages;
}

function present(menu: UIMenu, anchor: HTMLElement): HTMLElement | undefined {
  const actions = editMenuBarActions(menu);
  if (!actions.length) return undefined;
  const host = (closestComposed(anchor, 'ui-window') as HTMLElement | null) ?? document.body;
  const hostRect = host.getBoundingClientRect();
  const a = anchor.getBoundingClientRect();
  const dark = (closestComposed(anchor, 'ui-window') as (HTMLElement & { traitCollection?: { isDark: boolean } }) | null)?.traitCollection?.isDark ?? matchMedia('(prefers-color-scheme: dark)').matches;
  // EST: a chrome-like tint over a blur (kept as separate layers' worth of CSS so a capture without backdrop-filter still shows the tint).
  const tint = dark ? 'rgba(34,34,34,0.9)' : 'rgba(245,245,245,0.9)', blur = 'blur(20px) saturate(1.8)';
  const divider = dark ? 'rgba(255,255,255,.15)' : 'rgba(0,0,0,.13)';
  const bar = document.createElement('div');
  bar.setAttribute('role', 'menu');
  Object.assign(bar.style, {
    position: 'absolute', zIndex: '1200', height: `${BAR_HEIGHT}px`, display: 'flex', alignItems: 'center', borderRadius: '11px',
    boxShadow: '0 2.5px 24px rgba(0,0,0,.25)', font: '400 15px/20px -apple-system, system-ui, sans-serif', color: `var(--ui-color-label, ${dark ? '#fff' : '#000'})`,
    background: tint, backdropFilter: blur, webkitBackdropFilter: blur, opacity: '0', transition: 'opacity .15s ease',
    left: '0', top: '0', userSelect: 'none',
  });
  host.append(bar);
  let pageIndex = 0, pages: number[][] = [];
  const widths: number[] = [];
  const build = () => {
    bar.replaceChildren(arrow);
    const labels: HTMLElement[] = [];
    pages[pageIndex].forEach((i, k) => {
      const act = actions[i];
      const b = document.createElement('button');
      const label = document.createElement('span');
      label.textContent = act.title;
      label.style.cssText = 'position:relative;left:-0.33px;top:-0.33px;display:inline-block';
      b.append(label);
      labels.push(label);
      b.disabled = act.isDisabled;
      Object.assign(b.style, { all: 'unset', padding: `0 ${PAD}px`, height: `${BAR_HEIGHT}px`, display: 'flex', alignItems: 'center', cursor: 'default', whiteSpace: 'nowrap',
        color: act.isDestructive ? 'var(--ui-color-system-red, #ff3b30)' : act.isDisabled ? 'var(--ui-color-tertiary-label, #999)' : 'inherit',
        borderLeft: k ? `${DIV}px solid ${divider}` : 'none', font: 'inherit' });
      b.addEventListener('click', () => { dismiss(); act.handler?.(act); });
      bar.append(b);
    });
    // UIKit's label frames are whole device pixels (a third of a point on a 3x phone), a hair under the font's advance (probe: Cut 24, Copy 35.33, Paste 37.67, Select All 63.67 pt against 24.25, 35.67, 38.03, 64.06).
    const k = hostRect.width / (host.offsetWidth || hostRect.width) || 1;
    const px = (closestComposed(anchor, 'ui-window') as (HTMLElement & { traitCollection?: { displayScale?: number } }) | null)?.traitCollection?.displayScale || 2;
    for (const l of labels) { l.style.width = ''; const w = l.getBoundingClientRect().width / k; if (w) l.style.width = `${Math.floor(w * px - 0.3) / px}px`; }
    if (pages.length > 1) {
      const c = document.createElement('button');
      c.innerHTML = `<svg width="7" height="10.6" viewBox="0 0 7 10.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"style="position:relative;top:0.03px;${pageIndex < pages.length - 1 ? 'left:0.88px' : 'left:-0.88px;transform:scaleX(-1)'}"><path d="M1.2 1.2 5.4 5.3 1.2 9.4"/></svg>`;
      Object.assign(c.style, { all: 'unset', width: `${CHEVRON - DIV}px`, height: `${BAR_HEIGHT}px`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'default', borderLeft: `${DIV}px solid ${divider}` });
      c.addEventListener('click', () => { pageIndex = (pageIndex + 1) % pages.length; build(); place(); });
      bar.append(c);
    }
  };
  const arrow = document.createElement('div');
  const place = () => {
    const w = bar.offsetWidth;
    const above = a.top - hostRect.top - TIP_GAP - ARROW - BAR_HEIGHT;
    const flip = above < MARGIN;
    const top = flip ? Math.min(hostRect.height - BAR_HEIGHT - MARGIN, a.bottom - hostRect.top + TIP_GAP + ARROW) : above;
    // UIKit places the bar on whole device pixels.
    const dpr = (closestComposed(anchor, 'ui-window') as (HTMLElement & { traitCollection?: { displayScale?: number } }) | null)?.traitCollection?.displayScale || 2;
    const left = Math.round(Math.min(Math.max(MARGIN, a.left - hostRect.left + a.width / 2 - w / 2), hostRect.width - w - MARGIN) * dpr) / dpr;
    bar.style.left = `${left}px`; bar.style.top = `${top}px`;
    const ax = Math.min(Math.max(16, a.left - hostRect.left + a.width / 2 - left), w - 16);
    // The arrow: an 18 pt wide base flaring into 45 degree sides and a rounded tip (probe), on the side facing the source.
    arrow.innerHTML = `<svg width="18" height="${ARROW}" viewBox="0 0 18 7.7" style="display:block;${flip ? 'transform:scaleY(-1)' : ''}"><path d="M0 0H18C16.3 0 15.6 .8 14.8 1.9L10.2 6.5Q9 7.7 7.8 6.5L3.2 1.9C2.4 .8 1.7 0 0 0Z" fill="${tint}"/></svg>`;
    Object.assign(arrow.style, { position: 'absolute', left: `${ax - 9}px`, top: flip ? `${-ARROW + 0.5}px` : `${BAR_HEIGHT - 0.5}px`, pointerEvents: 'none' });
  };
  // Measure each item once to page them against the window's width.
  pages = [actions.map((_, i) => i)]; build();
  [...bar.children].filter((c) => c !== arrow).forEach((c, i) => { widths[i] = (c as HTMLElement).offsetWidth; });
  pages = editMenuBarPages(widths, hostRect.width - 2 * MARGIN);
  build(); place();
  requestAnimationFrame(() => { bar.style.opacity = '1'; });
  const onDown = (e: Event) => { if (!bar.contains(e.target as Node)) dismiss(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') dismiss(); };
  setTimeout(() => { addEventListener('pointerdown', onDown, true); addEventListener('keydown', onKey, true); });
  function dismiss() {
    removeEventListener('pointerdown', onDown, true); removeEventListener('keydown', onKey, true);
    bar.remove();
    bar.dispatchEvent(new CustomEvent('didDismiss'));
  }
  (bar as HTMLElement & { dismiss?: () => void }).dismiss = dismiss;
  return bar;
}

setEditMenuBarPresenter(present);
