/**
 * <ui-menu> — presents a UIMenu (UIMenu.h) the way UIContextMenuInteraction does for
 * pull-down buttons / bar button items: anchored to the source, 250 pt wide, material
 * background, continuous corners, 44 pt rows (body text, trailing 18 pt icons),
 * hairline separators within groups, 8 pt gaps between inline groups, leading checkmarks
 * for `.on` state, destructive items in systemRed, submenus expanding in place.
 *
 * Usually created for you by `presentMenu(menu, sourceElement)` (UIButton/UIBarButtonItem
 * with `menu` + showsMenuAsPrimaryAction). Events: menuActionTriggered { identifier, title }.
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { define, closestComposed } from '../../foundation/view.js';
import { transitionCSS } from '../../foundation/timing.js';
import { setMenuPresenter, resolveDeferredElements, type UIMenu, type UIMenuAction, type UIMenuElement } from '../../foundation/menu.js';
import { styleFont, sysFont } from '../shared.js';
import { UIPresentedView } from './presentation.js';
import type { UITraitCollection } from '../../foundation/trait-collection.js';
import '../atoms/image-view.js';

/** The separator between menu groups (one shared template, so neighbouring groups can see one is already there). */
const groupGap = html`<div class="gap"></div>`;

export class UIMenuView extends UIPresentedView {
  protected override get dismissesOnEscape() { return true; }
  static override properties = {
    ...UIPresentedView.properties,
    menu: { attribute: false },
    source: { attribute: false },
    preferredEdge: { attribute: 'preferred-edge' },
    dismissesOnOutsideTap: { attribute: false },
    expanded: { state: true },
  };
  menu: UIMenu | null = null;
  source: HTMLElement | null = null;
  preferredEdge: 'top' | 'bottom' | 'auto' = 'auto';
  /** Space between the source and the menu (MenuPresentationOptions.spacing). */
  spacing = 0.5;
  /** MenuPresentationOptions.alignment: null for a pull-down menu's placement. */
  alignment: 'leading' | 'center' | 'trailing' | null = null;
  /** An exact panel frame (window coordinates) from MenuPresentationOptions.frame. */
  panelFrame: { left: number; top: number; width: number } | null = null;
  dismissesOnOutsideTap = true;
  /** Draw the source control at 50% while the menu shows (not for a context menu's preview). */
  dimsSource = true;
  expanded = new Set<string>();

  constructor() { super(); this.dimsBackground = false; }

  static override styles = [UIPresentedView.baseStyles, UIPresentedView.presentationStyles, css`
    .catcher { position: absolute; inset: 0; }
    /* Without a catcher (context menus) only the panel takes pointer events; the backdrop below handles the rest. */
    :host([passthrough]) { pointer-events: none; }
    :host([passthrough]) .panel { pointer-events: auto; }
    /* Fleet menu: a flat island (hairline ring, soft shadow), compact rows with the icon leading, an inset hover pill and a hairline between groups. */
    .panel { position: absolute; width: var(--ui-m-menu-width); transform: scale(0.96); }
    :host([phase=shown]) .panel { transform: scale(1); }
    .material, .clip { opacity: 0; transition: opacity 0.15s ease; }
    :host([phase=shown]) .material, :host([phase=shown]) .clip { opacity: 1; }
    .material { position: absolute; inset: 0; border-radius: var(--ui-m-menu-corner-radius); background: var(--ui-color-secondary-system-grouped-background);
      box-shadow: 0 0 0 1px var(--ui-color-separator), 0 8px 28px rgba(0,0,0,0.28); }
    .clip { position: relative; max-height: calc(100vh - 80px); overflow-y: auto; padding: 4px; border-radius: var(--ui-m-menu-corner-radius); }
    .title { padding: 8px 12px 4px; ${sysFont(13, 'medium')}; line-height: 18px; color: var(--ui-color-secondary-label); text-align: start; }
    .row { all: unset; box-sizing: border-box; width: 100%; display: flex; align-items: center; gap: 8px; min-height: 44px;
      padding: 0 12px; border-radius: 8px; ${sysFont(17)}; color: var(--ui-color-label); position: relative; cursor: default; }
    .row:has(.subtitle) { padding-block: 6px; }
    /* Hover only where a pointer hovers: on touch, :hover sticks to the last row tapped. */
    @media (hover: hover) { .row:hover { background: var(--ui-color-quaternary-system-fill); } }
    .row:active { background: var(--ui-color-quaternary-system-fill); }
    .row.destructive { color: var(--ui-color-system-red); }
    .row[disabled] { color: var(--ui-color-tertiary-label); }
    .row .text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    /* the icon leads the title; a checkmark column leads the icon */
    .row > ui-image-view { flex: none; order: -1; width: 22px; }
    .row .check { order: -2; width: 18px; flex: none; }
    .row .check.lead { width: 18px; }
    .row .subtitle { ${sysFont(15)}; color: var(--ui-color-secondary-label); }
    .gap { height: 1px; margin: 6px -4px; background: var(--ui-color-separator); }
    .sub { padding-inline-start: 12px; }
  `];

  protected override traitCollectionDidChange(_p: UITraitCollection) { this.requestUpdate(); }

  private choose(a: UIMenuAction, parent: UIMenu) {
    if (a.isDisabled) return;
    if (parent.isSingleSelection) parent.children.forEach((c) => { if (c.kind === 'action') c.state = c === a ? 'on' : 'off'; });
    a.handler?.(a);
    this.dispatchEvent(new CustomEvent('menuActionTriggered', { bubbles: true, composed: true, detail: { identifier: a.identifier, title: a.title } }));
    (this.source as (HTMLElement & { requestUpdate?: () => void }) | null)?.requestUpdate?.();
    if (!a.attributes.includes('keepsMenuPresented')) this.dismiss();
  }

  private renderElements(elements: UIMenuElement[], parent: UIMenu, depth = 0): unknown[] {
    const out: unknown[] = [];
    const gap = groupGap;
    const anyChecked = elements.some((e) => e.kind === 'action' && e.state !== 'off');
    elements.forEach((e, i) => {
      if (e.kind === 'menu' && e.displaysInline) {
        // One 8 pt gap between neighbouring groups, even when both are inline groups.
        if (i > 0 && out[out.length - 1] !== gap) out.push(gap);
        out.push(...this.renderElements(e.children, e, depth));
        if (i < elements.length - 1) out.push(gap);
        return;
      }
      if (e.kind === 'menu') {
        const open = this.expanded.has(e.identifier);
        // iOS 18: a submenu row leads with its chevron (turning down when open) and ends with the submenu's image.
        out.push(html`<button class="row" @click=${() => { const s = new Set(this.expanded); open ? s.delete(e.identifier) : s.add(e.identifier); this.expanded = s; }}>
          <span class="check lead"><ui-image-view image="chevron.forward" point-size="14" symbol-weight="semibold" tint-color="label"
            style="transition:transform .2s;transform:rotate(${open ? 90 : 0}deg)"></ui-image-view></span>
          <span class="text">${e.title}</span>
          ${e.image ? html`<ui-image-view .image=${e.image} point-size="17" tint-color="label"></ui-image-view>` : nothing}</button>`);
        if (open) out.push(html`<div class="sub">${this.renderElements(e.children, e, depth + 1)}</div>`);
        return;
      }
      // Deferred elements are resolved before presentation (resolveDeferredElements).
      if (e.kind === 'deferred' || e.isHidden) return;
      out.push(html`<button class="row ${e.isDestructive ? 'destructive' : ''}" ?disabled=${e.isDisabled} @click=${() => this.choose(e, parent)}>
        ${anyChecked ? html`<span class="check">${e.state === 'on' ? html`<ui-image-view image="checkmark" point-size="15" symbol-weight="semibold" tint-color=${e.isDestructive ? 'systemRed' : 'label'}></ui-image-view>` : nothing}</span>` : nothing}
        ${!anyChecked && depth === 0 && this.hasTopSubmenu ? html`<span class="check lead"></span>` : nothing}
        <span class="text"><span>${e.title}</span>${e.subtitle ? html`<span class="subtitle">${e.subtitle}</span>` : nothing}</span>
        ${e.image ? html`<ui-image-view .image=${e.image} data-symbol=${typeof e.image === 'string' ? e.image : nothing} point-size="17" tint-color=${e.isDestructive ? 'systemRed' : e.isDisabled ? 'secondaryLabel' : 'label'}></ui-image-view>` : nothing}
      </button>`);
    });
    return out;
  }

  /** XCUITest (iPad Pro 13", regular width): a pull-down menu with submenu rows (chevron + trailing image) is 262 pt wide, otherwise 250. */
  /** A non-inline submenu among the menu's rows (inline groups count): every action row then leaves room for the chevron. */
  private get hasTopSubmenu() {
    const any = (els: UIMenuElement[]): boolean => els.some((c) => c.kind === 'menu' && (c.displaysInline ? any(c.children) : true));
    return any(this.menu?.children ?? []);
  }
  private get pullDownWidth() {
    const hasSubmenu = (this.menu?.children ?? []).some((c) => c.kind === 'menu' && !c.displaysInline);
    return !this.alignment && hasSubmenu && this.traitCollection.horizontalSizeClass === 'regular' ? 262 : 250;
  }

  private position(): { left: number; top: number; origin: string } {
    const host = this.getBoundingClientRect();
    const src = this.source?.getBoundingClientRect();
    const w = this.panelFrame?.width ?? this.pullDownWidth;
    if (this.panelFrame) return { left: this.panelFrame.left - host.left, top: this.panelFrame.top - host.top, origin: 'center 0' };
    if (!src) return { left: (host.width - w) / 2, top: host.height / 3, origin: 'center' };
    let left: number;
    if (this.alignment) {
      // A context menu lines up with its preview: flush with its leading or trailing edge, or centred under it.
      const rtl = getComputedStyle(this).direction === 'rtl';
      const edge = this.alignment === 'center' ? 'center' : (this.alignment === 'leading') !== rtl ? 'left' : 'right';
      left = edge === 'left' ? src.left - host.left : edge === 'right' ? src.right - host.left - w : src.left - host.left + (src.width - w) / 2;
      // XCUITest (iPad Pro 13", a sidebar row's menu): regular width keeps a context menu 20 pt from the window's edge, not 8.
      const inset = this.traitCollection.horizontalSizeClass === 'regular' ? 20 : 8;
      left = Math.min(Math.max(inset, left), host.width - inset - w);
    } else {
      // a pull-down menu opens flush under its button, leading edges aligned
      left = src.left - host.left;
      // XCUITest frames (Projects parity): a right-aligned menu ends 5 pt past its button (16 pt past an image item's
      // glyph), never closer than 8 pt to the screen's edge: 99…349 under "More" at 296…344, 144…394 at the bar's edge.
      if (left + w > host.width - 8) left = Math.min(src.right - host.left + 5, host.width - 8) - w;
      left = Math.max(8, left);
    }
    const below = this.preferredEdge === 'bottom' || (this.preferredEdge === 'auto' && src.top - host.top < host.height * 0.6);
    let top = below ? src.bottom - host.top + this.spacing : src.top - host.top - this.spacing;
    // probe: UIKit lays a pull-down menu's platter on the device-pixel grid (rounding down), so the separators land on
    // whole pixels instead of being antialiased across three.
    const scale = this.traitCollection.displayScale || 1;
    const snap = (v: number) => Math.ceil((Math.floor(v * scale + 0.02) / scale) * 64) / 64;
    if (!this.alignment) { left = snap(left); if (below) top = snap(top); }
    return { left, top, origin: `${src.left - host.left - left + src.width / 2}px ${below ? '0' : '100%'}` };
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    if (changed.has('isPresented') && this.source && this.dimsSource) {
      // Fleet: no colour remap; the trigger just dims a little while its menu is open.
      this.source.style.opacity = this.isPresented ? '0.7' : '';
    }
    if (changed.has('isPresented') && !this.isPresented) setTimeout(() => { if (!this.isPresented && this.dataset.transient) this.remove(); }, 350);
  }

  protected override render() {
    if (!this.menu || (!this.isPresented && this.phase === 'hidden')) return nothing;
    const { left, top, origin } = this.position();
    const t = transitionCSS('menu', 'opacity, transform');
    const below = this.preferredEdge !== 'top' && !origin.endsWith('100%');
    return html`${this.dismissesOnOutsideTap ? html`<div class="catcher" @pointerdown=${() => this.dismiss()}></div>` : nothing}
      <div class="panel ${this.alignment ? 'context ' : ''}${this.traitCollection.horizontalSizeClass === 'regular' ? 'regular' : ''}" part="menu" role="menu" style="left:${left}px;${this.panelFrame ? `width:${this.panelFrame.width}px;` : `width:${this.pullDownWidth}px;`}${below ? `top:${top}px` : `bottom:calc(100% - ${top}px)`};transform-origin:${origin};transition:${t}">
        <div class="material"></div>
        <div class="clip">
          ${this.menu.title ? html`<div class="title ${this.traitCollection.horizontalSizeClass === 'regular' ? 'regular' : ''}">${this.menu.title}</div>` : nothing}
          ${this.renderElements(this.menu.children, this.menu)}
        </div></div>`;
  }
}
define('ui-menu', UIMenuView);

setMenuPresenter((menu, source, options) => {
  const win = closestComposed(source, 'ui-window') ?? document.body;
  const el = document.createElement('ui-menu') as UIMenuView;
  el.dataset.transient = 'true';
  const resolve = () => { el.menu = resolveDeferredElements(menu, resolve); };
  resolve();
  el.source = source;
  if (options?.preferredEdge) el.preferredEdge = options.preferredEdge;
  if (options?.dismissesOnOutsideTap === false) { el.dismissesOnOutsideTap = false; el.toggleAttribute('passthrough', true); }
  if (options?.dimsSource === false) el.dimsSource = false;
  if (options?.spacing !== undefined) el.spacing = options.spacing;
  if (options?.alignment) el.alignment = options.alignment;
  if (options?.frame) el.panelFrame = options.frame;
  win.appendChild(el);
  requestAnimationFrame(() => el.present());
  return el;
});

declare global { interface HTMLElementTagNameMap { 'ui-menu': UIMenuView } }
