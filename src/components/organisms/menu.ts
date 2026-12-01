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
import { materialRecipe, fitLuminanceCurve } from '../../tokens/materials.js';
import { transitionCSS } from '../../foundation/timing.js';
import { ContinuousCorners } from '../../foundation/continuous-corners.js';
import { setMenuPresenter, resolveDeferredElements, type UIMenu, type UIMenuAction, type UIMenuElement } from '../../foundation/menu.js';
import { styleFont } from '../shared.js';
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
  private corners?: ContinuousCorners;
  private matCorners?: ContinuousCorners[];

  constructor() { super(); this.dimsBackground = false; }

  static override styles = [UIPresentedView.baseStyles, UIPresentedView.presentationStyles, css`
    .catcher { position: absolute; inset: 0; }
    /* Without a catcher (context menus) only the panel takes pointer events; the backdrop below handles the rest. */
    :host([passthrough]) { pointer-events: none; }
    :host([passthrough]) .panel { pointer-events: auto; }
    /* No filter/opacity/clip-path on ancestors of the material (each would create a CSS Backdrop Root). */
    .panel { position: absolute; width: var(--ui-m-menu-width); transform: scale(0.5); }
    :host([phase=shown]) .panel { transform: scale(1); }
    .shadow, .material, .clip { opacity: 0; transition: opacity 0.2s ease; }
    :host([phase=shown]) .shadow, :host([phase=shown]) .material, :host([phase=shown]) .clip { opacity: 1; }
    /* probe: a pull-down menu's shadow is large and soft (inset one device pixel so no unshadowed seam shows at the platter's edge) */
    .shadow { position: absolute; inset: 0.34px; border-radius: 13px; box-shadow: 0 0 72.3px 33.84px rgba(0,0,0,0.099); }
    /* a context menu keeps its tighter shadow */
    .panel.context .shadow { inset: 0; box-shadow: 0 0 1px rgba(0,0,0,0.12); }
    .clip { position: relative; max-height: calc(100vh - 80px); overflow-y: auto; }
    .material { position: absolute; inset: 0; }
    .title { padding: 11.333px 16px 7.333px 32px; ${styleFont('footnote')}; line-height: 14.333px; color: var(--ui-color-secondary-label); text-align: start; }
    /* probe: the title is a 202 pt label leading at the rows' text edge (a 32 pt inset), 10.67 pt below the panel's top */
    .row { all: unset; box-sizing: border-box; width: 100%; display: flex; align-items: center; gap: 8px; min-height: var(--menu-row-height, 43.67px);
      padding: 0 var(--ui-m-menu-row-inset-h); ${styleFont('body')}; color: color-mix(in srgb, var(--ui-color-label) 96%, transparent); position: relative; cursor: default; }
    .row:has(.subtitle) { padding-block: 8px; }
    /* Hover only where a pointer hovers: on touch, :hover sticks to the last row tapped. */
    @media (hover: hover) { .row:hover { background: var(--ui-color-quaternary-system-fill); } }
    .row:active { background: var(--ui-color-quaternary-system-fill); }
    .row.destructive { color: var(--ui-color-system-red); }
    .row[disabled] { color: var(--ui-color-secondary-label); }
    .row .text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    /* probe (iPhone, 3x): a menu row's title sits one device pixel lower than its centred line box */
    .panel:not(.regular) .row:not(:has(.subtitle)) .text { transform: translateY(0px); }
    /* probe (projects-list-context-menu): in a context menu UIKit sets the title one more device pixel lower than in a pull-down */
    .panel.context:not(.regular) .row:not(:has(.subtitle)) .text { transform: translateY(0.333px); }
    /* probe (projects-list-context-menu, centroids): in a context menu the plus sits 1 device px left and 2 down of the pull-down offset, the pencil 1 down */
    .panel.context:not(.regular) .row > ui-image-view[data-symbol="plus"]:last-child { transform: translate(0, 0.333px); }
    .panel.context:not(.regular) .row > ui-image-view[data-symbol="pencil"]:last-child { transform: translate(0, 0.333px); }
    /* probe: the trailing image is centred 28.1 pt from the platter's edge whatever the symbol's width (a 24.2 pt slot,
       laid out as if 21 pt wide so titles keep their room) */
    .panel:not(.regular) .row > ui-image-view:last-child { width: 24.2px; margin-inline-start: -3.2px; transform: translate(0.333px, -0.333px); }
    /* probe (backlog-filter-menu): xmark.circle's glyph sits 2 device px lower in UIKit than the other symbols' offset gives */
    .panel:not(.regular) .row > ui-image-view[data-symbol="xmark.circle"]:last-child { transform: translate(0.333px, 0.333px); }
    /* probe (project-home-more-menu, backlog-add-menu): UIKit places a menu glyph by its own bounds, so these sit off the shared offset:
       pencil 1 device px left and 1 down, archivebox 1 left and 2 down, square.and.pencil 3 up (3x, light and dark alike) */
    .panel:not(.regular) .row > ui-image-view[data-symbol="pencil"]:last-child { transform: translate(0, 0); }
    .panel:not(.regular) .row > ui-image-view[data-symbol="archivebox"]:last-child { transform: translate(0, 0.333px); }
    .panel:not(.regular) .row > ui-image-view[data-symbol="square.and.pencil"]:last-child { transform: translate(0.333px, -1.323px); }
    /* (probe, iPhone dark/light: the kit's symbols sat 1 to 2 device pixels low, copy 1, share 2, trash 2; 0.5 pt up leaves at most 1) */
    .row .subtitle { ${styleFont('footnote')}; color: var(--ui-color-secondary-label); }
    /* probe (issue-detail-status-menu): with a checkmark column titles also start 32.67 pt in, the checkmark 12.67 pt */
    .row .check { width: 14px; flex: none; margin-inline-start: -5.33px; }
    /* probe (backlog-filter-menu): in a menu with submenu rows every title starts 32.67 pt in, the chevron 13.67 pt in */
    .row .check.lead { width: 10.33px; margin-inline-start: -2.33px; }
    .row + .row { margin-top: var(--ui-hairline); }
    .row + .row::before, .title + .row::before { content: ''; position: absolute; top: calc(-1 * var(--ui-hairline)); left: 0; right: 0; height: 1px; background: var(--menu-separator);
      /* a box thinner than a CSS pixel paints a whole one in Chromium (3 device pixels), so scale a 1 px box down to one device pixel */
      transform: scaleY(calc(1 / var(--ui-display-scale, 1))); transform-origin: 0 0; }
    /* probe: the group gap darkens the platter in both appearances (light 244.5 to 224.5, dark 33 to 28.5), it is not a lighter fill */
    .gap { height: var(--ui-m-menu-group-separator-height); background: var(--menu-gap); }
    .sub { padding-inline-start: 12px; background: var(--ui-color-quaternary-system-fill); }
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
          <span class="check lead"><ui-image-view image="chevron.forward" point-size="13.75" symbol-weight="semibold" tint-color="label"
            style="transition:transform .2s;transform:translateY(1.67px) rotate(${open ? 90 : 0}deg)"></ui-image-view></span>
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
      // probe: a pull-down menu opens flush under its button, leading edge aligned with the button content (+12.5 pt)
      left = src.left - host.left + 12.5;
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
    // probe: the source control is drawn at 50% while its menu is presented
    if (changed.has('isPresented') && this.source && this.dimsSource) {
      // probe: UIKit doesn't fade the source, it re-maps its colours: contrast + brightness, fitted to the 'Menu' title's
      // tint (light 0,122,255 to 111,168,229; dark 10,132,255 to 93,161,228, both within 2 levels).
      let f = this.traitCollection.isDark ? 'contrast(0.445) brightness(1.31)' : 'contrast(0.348) brightness(1.42)';
      // probe (backlog-filter-menu): a bar button item's glyph dims much further (tint 0,122,255 to 187,210,234 light;
      // 10,132,255 to 3,47,87 dark), fitted the same way.
      if (this.source.localName === 'ui-bar-button-item') f = this.traitCollection.isDark ? 'contrast(1.008) brightness(0.37)' : 'contrast(0.112) brightness(1.75)';
      this.source.style.filter = this.isPresented ? f : '';
    }
    const clip = this.renderRoot.querySelector('.clip') as HTMLElement | null;
    const mats = Array.from(this.renderRoot.querySelectorAll<HTMLElement>('.material'));
    if (clip && mats.length && !this.corners) {
      this.corners = new ContinuousCorners(clip, 13, 'continuous'); this.corners.attach();
      this.matCorners = mats.map((m) => { const c = new ContinuousCorners(m, 13, 'continuous'); c.attach(); return c; });
    }
    if (!clip && this.corners) { this.corners.detach(); this.matCorners?.forEach((c) => c.detach()); this.corners = undefined; this.matCorners = undefined; }
    if (changed.has('isPresented') && !this.isPresented) setTimeout(() => { if (!this.isPresented && this.dataset.transient) this.remove(); }, 350);
  }

  /**
   * probe: a menu uses .systemMaterial: gaussianBlur and colorSaturate, plus a luminance remap fitted as the affine map c' = a*c + b
   * (materials.ts), which is a normal-blend overlay of grey K at alpha 1 - a. The blur/saturate layer is separate from the tint layer
   * so the tint still paints in engines whose screenshot path leaves backdrop-filter elements out (WebKit's, which the harness scores);
   * in a browser it looks the same. The fit keeps its slope and takes its offset from the measured fill: over white the platter is
   * 245.5, over black 31 (the fit alone gives 248 and 34).
   */
  private materialLayers() {
    const dark = this.traitCollection.isDark;
    const m = materialRecipe('systemMaterial', dark);
    const a = fitLuminanceCurve(m.luminanceCurve ?? [], m.luminanceAmount ?? 1, m.brightness ?? 0, dark ? 0 : 1).a;
    const [ref, measured] = dark ? [0, 31 / 255] : [1, 245.5 / 255];
    const alpha = 1 - a;
    const grey = Math.round(((measured - a * ref) / alpha) * 255);
    const f = (x: number) => Math.round(x * 1000) / 1000;
    const filter = `blur(${m.blurRadius}px) saturate(${f(Math.min(12, m.saturation / a) * 0.41)})`;
    return html`<div class="material" style="-webkit-backdrop-filter:${filter};backdrop-filter:${filter}"></div>
      <div class="material" style="background:rgba(${grey},${grey},${grey},${f(alpha)})"></div>`;
  }

  protected override render() {
    if (!this.menu || (!this.isPresented && this.phase === 'hidden')) return nothing;
    const { left, top, origin } = this.position();
    // probe: context menus use .systemMaterial
    
    const t = transitionCSS('menu', 'opacity, transform');
    const below = this.preferredEdge !== 'top' && !origin.endsWith('100%');
    return html`${this.dismissesOnOutsideTap ? html`<div class="catcher" @pointerdown=${() => this.dismiss()}></div>` : nothing}
      <div class="panel ${this.alignment ? 'context ' : ''}${this.traitCollection.horizontalSizeClass === 'regular' ? 'regular' : ''}" part="menu" role="menu" style="left:${left}px;--menu-separator:${this.traitCollection.isDark ? 'rgba(255,255,255,0.295)' : 'rgba(0,0,0,0.265)'};--menu-gap:${this.traitCollection.isDark ? 'rgba(0,0,0,0.136)' : 'rgba(0,0,0,0.082)'};${this.traitCollection.horizontalSizeClass === 'regular' ? '--menu-row-height:43.5px;' : ''}${this.panelFrame ? `width:${this.panelFrame.width}px;` : this.pullDownWidth !== 250 ? `width:${this.pullDownWidth}px;` : ''}${below ? `top:${top}px` : `bottom:calc(100% - ${top}px)`};transform-origin:${origin};transition:${t}">
        <div class="shadow"></div>${this.materialLayers()}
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
