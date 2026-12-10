/**
 * <ui-sheet> — a view controller presented with UISheetPresentationController
 * (UISheetPresentationController.h).
 *
 * detents: "medium,large" (UISheetPresentationController.Detent identifiers);
 * selected-detent-identifier; prefers-grabber-visible; preferred-corner-radius;
 * largest-undimmed-detent-identifier; modal-presentation-style: pageSheet | formSheet | automatic.
 *
 * Phone (compact width): bottom-attached sheet; at the large detent the presenting view
 * recedes (scaled, corner-rounded) as in UIKit. Pad (regular width): formSheet / pageSheet
 * centered card. Grabber drag changes detent; dragging down past the smallest detent dismisses. fullScreen and
 * overFullScreen cover the whole window (no dimming, no corners, no detents), sliding up from the bottom.
 * Events: didChangeSelectedDetentIdentifier, didDismiss, didAttemptToDismiss (blocked by isModalInPresentation).
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { define, closestComposed } from '../../foundation/view.js';
import { springEasing, systemTransitions } from '../../foundation/timing.js';
import { ContinuousCorners } from '../../foundation/continuous-corners.js';
import { UIPresentedView } from './presentation.js';
import { metric } from '../../tokens/metrics.js';

export type UIModalPresentationStyle = 'automatic' | 'pageSheet' | 'formSheet' | 'fullScreen' | 'overFullScreen';

export class UISheet extends UIPresentedView {
  static override properties = {
    ...UIPresentedView.properties,
    detents: { converter: { fromAttribute: (v: string | null) => (v ? v.split(',').map((s) => s.trim()) : ['large']) } },
    selectedDetentIdentifier: { attribute: 'selected-detent-identifier' },
    prefersGrabberVisible: { type: Boolean, attribute: 'prefers-grabber-visible' },
    preferredCornerRadius: { type: Number, attribute: 'preferred-corner-radius' },
    largestUndimmedDetentIdentifier: { attribute: 'largest-undimmed-detent-identifier' },
    modalPresentationStyle: { attribute: 'modal-presentation-style' },
    isModalInPresentation: { type: Boolean, attribute: 'is-modal-in-presentation' },
    prefersScrollingExpandsWhenScrolledToEdge: { type: Boolean, attribute: 'prefers-scrolling-expands-when-scrolled-to-edge' },
    dragOffset: { state: true },
  };
  detents: string[] = ['large'];
  selectedDetentIdentifier: string | null = null;
  prefersGrabberVisible = false;
  preferredCornerRadius: number | null = null;
  largestUndimmedDetentIdentifier: string | null = null;
  modalPresentationStyle: UIModalPresentationStyle = 'automatic';
  isModalInPresentation = false;
  dragOffset = 0;
  private corners?: ContinuousCorners;

  static override styles = [UIPresentedView.baseStyles, UIPresentedView.presentationStyles, css`
    /* A sheet isn't under the status bar: its content has no top safe area, so bars start at the sheet's top edge. */
    .card { position: absolute; background: var(--ui-color-system-background); overflow: hidden; display: flex; flex-direction: column; }
    .card.bottom, .card.center { --ui-safe-area-top: 0px; --ui-m-navigation-bar-top: 0px; }
    /* fullScreen / overFullScreen: the presented view is the window's size and keeps the window's safe areas. */
    .card.full { inset: 0; transform: translateY(100%); }
    :host([phase=shown]) .card.full { transform: none; }
    /* XCUITest frames (Projects parity, iPhone): a navigation bar in a sheet is 56 pt tall, its items centred (6 pt
       above and below a 44 pt row): Settings' Done at y 78 in a sheet whose top is 72. */
    .card.bottom { left: 0; right: 0; bottom: 0; transform: translateY(100%); --ui-m-navigation-bar-height: 56px; }
    :host([phase=shown]) .card.bottom { transform: translateY(var(--_drag, 0px)); }
    .card.center { --ui-m-navigation-bar-height: 56px; left: 50%; transform: translate(-50%, 100vh); --ui-safe-area-bottom: 0px; }
    :host([phase=shown]) .card.center { transform: translate(-50%, 0); }
    /* A form sheet casts a soft, centred halo (UIKit frames: a faintly green black (10,43,0) at 0.19, sigma 70 pt; 0.09 at the edge, gone by ~125 pt). */
    /* It is a sibling of the card because the card is clipped to its continuous corners, which would cut a shadow. */
    .halo { position: absolute; left: 50%; pointer-events: none; transform: translate(-50%, 100vh); box-shadow: 0 0 140px rgba(10, 43, 0, 0.19); }
    :host([phase=shown]) .halo { transform: translate(-50%, 0); }
    .grabber { position: absolute; top: var(--ui-m-sheet-grabber-top); left: 50%; transform: translateX(-50%); width: var(--ui-m-sheet-grabber-width);
      height: var(--ui-m-sheet-grabber-height); border-radius: 999px; background: var(--ui-color-tertiary-label); z-index: 5; touch-action: none; }
    .content { flex: 1; min-height: 0; overflow: auto; position: relative; }
    .dim.undimmed { opacity: 0 !important; pointer-events: none; }
  `];

  /** presentationControllerDidAttemptToDismiss(_:): an interactive dismissal was blocked by isModalInPresentation. */
  private attemptToDismiss() {
    this.dispatchEvent(new CustomEvent('didAttemptToDismiss', { bubbles: true, composed: true }));
  }

  /** Scrolling the content at a smaller detent expands the sheet to the next detent first (UISheetPresentationController). */
  prefersScrollingExpandsWhenScrolledToEdge = true;

  /** Expands to the next larger detent instead of scrolling, while not at the largest detent. */
  private onContentScrollIntent = (e: WheelEvent | TouchEvent) => {
    if (!this.prefersScrollingExpandsWhenScrolledToEdge || !this.isCompact) return;
    const index = this.detents.indexOf(this.selectedDetent);
    if (index < 0 || index >= this.detents.length - 1) return;
    if (e instanceof WheelEvent && e.deltaY <= 0) return;
    if (e instanceof TouchEvent) {
      const y = e.touches[0]?.clientY ?? 0;
      if (this.touchStartY === null || this.touchStartY - y < 10) return;
    }
    e.preventDefault();
    const next = this.detents[index + 1];
    this.selectedDetentIdentifier = next;
    this.dispatchEvent(new CustomEvent('didChangeSelectedDetentIdentifier', { bubbles: true, composed: true, detail: { identifier: next } }));
  };
  private touchStartY: number | null = null;

  get selectedDetent(): string {
    const s = this.selectedDetentIdentifier;
    return s && this.detents.includes(s) ? s : this.detents[0] ?? 'large';
  }

  /** UIKit frames (labels-picker): the dimming view is 12% black in light and about 29% in dark on phones. */
  private dimmingAlpha(idiom: 'phone' | 'pad') {
    return idiom === 'phone' && this.traitCollection.isDark ? 0.29 : metric('sheetDimmingAlpha', idiom);
  }
  /** A full-screen presentation replaces the window's content: its traits stay at the base level (sheets are elevated). */
  protected override ownTraitOverrides() {
    const overrides = super.ownTraitOverrides();
    return this.isFullScreen ? { ...overrides, userInterfaceLevel: 'base' as const } : overrides;
  }

  /** fullScreen and overFullScreen cover the window: no card, dimming or detents. */
  private get isFullScreen() {
    return this.modalPresentationStyle === 'fullScreen' || this.modalPresentationStyle === 'overFullScreen';
  }
  private get isCompact() {
    return this.traitCollection.horizontalSizeClass === 'compact' || this.traitCollection.userInterfaceIdiom === 'phone';
  }

  /** Detent heights (probe: presented view height at .medium / .large on the device). */
  private detentHeight(id: string, maximum: number): number {
    const idiom = this.traitCollection.metricIdiom;
    if (id === 'medium') return Math.min(maximum, metric('sheetMediumHeight', idiom));
    if (id === 'large') return maximum;
    const n = Number(id);
    return Number.isFinite(n) ? Math.min(n, maximum) : maximum;
  }

  /**
   * The top 24 pt of a compact sheet drags it, except over a control: the sheet's navigation bar items (Cancel, Done,
   * Add) sit in that band and take their taps, as in UIKit.
   */
  private onCardPointerDown(e: PointerEvent) {
    const card = e.currentTarget as HTMLElement;
    if (e.button !== 0 || e.clientY - card.getBoundingClientRect().top > 24) return;
    const controls = new Set(['ui-bar-button-item', 'ui-button', 'ui-text-field', 'ui-search-bar', 'button', 'input', 'textarea', 'a']);
    if ((e.composedPath() as Element[]).some((el) => el instanceof Element && controls.has(el.localName))) return;
    if ((e.composedPath() as Element[]).some((el) => el instanceof Element && el.classList?.contains('grabber'))) return;
    this.onDragStart(e);
  }

  private onDragStart(e: PointerEvent) {
    const startY = e.clientY;
    const host = this.getBoundingClientRect();
    const maximum = this.maximumDetentValue(host.height);
    const current = this.detentHeight(this.selectedDetent, maximum);
    const move = (ev: PointerEvent) => { this.dragOffset = Math.max(-maximum + current, ev.clientY - startY); };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      const target = current - this.dragOffset;
      this.dragOffset = 0;
      const heights = this.detents.map((d) => ({ d, h: this.detentHeight(d, maximum) })).sort((a, b) => a.h - b.h);
      if (target < heights[0].h * 0.6) { if (this.isModalInPresentation) this.attemptToDismiss(); else { this.dismiss(); return; } }
      const nearest = heights.reduce((a, b) => (Math.abs(b.h - target) < Math.abs(a.h - target) ? b : a));
      if (nearest.d !== this.selectedDetent) {
        this.selectedDetentIdentifier = nearest.d;
        this.dispatchEvent(new CustomEvent('didChangeSelectedDetentIdentifier', { bubbles: true, composed: true, detail: { identifier: nearest.d } }));
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  private maximumDetentValue(hostHeight: number) {
    if (!this.isCompact) return metric('sheetLargeHeight', this.traitCollection.metricIdiom);
    const top = parseFloat(getComputedStyle(this).getPropertyValue('--ui-safe-area-top')) || 0;
    return Math.min(hostHeight - top - 10, metric('sheetLargeHeight', 'phone'));
  }

  protected override willUpdate(changed: PropertyValues) {
    super.willUpdate(changed);
    if (changed.has('modalPresentationStyle')) this.recomputeTraits();
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    const card = this.renderRoot.querySelector('.card') as HTMLElement | null;
    if (card && !this.isFullScreen) {
      const r = this.preferredCornerRadius ?? metric('sheetCornerRadius', this.traitCollection.metricIdiom);
      const corners = this.isCompact ? 0b0011 : 0b1111;
      if (!this.corners) { this.corners = new ContinuousCorners(card, r, 'continuous', corners); this.corners.attach(); }
      else this.corners.update(r, 'continuous', corners);
    } else if (this.corners) { this.corners.detach(); this.corners = undefined; }
    this.updatePresentingRecession();
  }

  /** The controller that presented this sheet: the window's content that holds it is what recedes. */
  presentingElement: HTMLElement | null = null;

  /** The window's child that holds the presenting controller (in a host with several layers, the app's), else its first content. */
  private presentingContent(win: HTMLElement): HTMLElement | null {
    for (let n: Node | null = this.presentingElement; n && n !== win; n = n.parentNode ?? (n instanceof ShadowRoot ? n.host : null)) {
      if (n.parentNode === win && n instanceof HTMLElement) return n;
    }
    return win.querySelector(':scope > :not(ui-sheet):not(ui-alert-controller):not(ui-menu):not(ui-popover)') as HTMLElement | null;
  }

  /** The element whose tintAdjustmentMode UIKit dimmed for this sheet, to restore on dismissal. */
  private dimmedTint: (HTMLElement & { tintAdjustmentMode: string }) | null = null;

  /** UIKit sets tintAdjustmentMode = .dimmed on the presenting hierarchy under a sheet that dims (not an undimmed detent). */
  private updatePresentingTint(presenting: HTMLElement) {
    const undimmed = this.largestUndimmedDetentIdentifier && this.detents.indexOf(this.selectedDetent) <= this.detents.indexOf(this.largestUndimmedDetentIdentifier);
    const dim = this.isPresented && !undimmed;
    type Tinted = HTMLElement & { tintAdjustmentMode: string };
    const isView = (e: Element): e is Tinted => 'tintAdjustmentMode' in e;
    const target = dim ? (isView(presenting) ? presenting : ([...presenting.querySelectorAll('*')].find(isView) ?? null)) : this.dimmedTint;
    if (!target) return;
    if (dim) { target.tintAdjustmentMode = 'dimmed'; this.dimmedTint = target; }
    else { target.tintAdjustmentMode = 'automatic'; this.dimmedTint = null; }
  }

  /** At the large detent on phones the presenting content scales back (UIKit's "card stack"). */
  private updatePresentingRecession() {
    const win = closestComposed(this, 'ui-window');
    const presenting = win ? this.presentingContent(win) : null;
    if (!presenting) return;
    const recede = !this.isFullScreen && this.isCompact && this.isPresented && this.phase === 'shown' && this.selectedDetent === 'large';
    this.updatePresentingTint(presenting);
    const { easing, duration } = springEasing(systemTransitions.sheet);
    // probe (sheet-large): the presenting view becomes a card inset by sheetRecededInsetH on each side,
    // its top at the safe-area top, with sheetRecededCornerRadius; the bare window (black) shows around it.
    const idiom = this.traitCollection.metricIdiom;
    const W = win!.getBoundingClientRect().width || 1;
    const scale = (W - 2 * metric('sheetRecededInsetH', idiom)) / W;
    presenting.style.transition = `transform ${duration}ms ${easing}, border-radius ${duration}ms ${easing}`;
    presenting.style.transformOrigin = 'center top';
    presenting.style.transform = recede ? `translateY(calc(var(--ui-safe-area-top, 0px) + ${metric('sheetRecededTop', idiom)}px)) scale(${scale})` : '';
    presenting.style.borderRadius = recede ? `${metric('sheetRecededCornerRadius', idiom) / scale}px` : '';
    presenting.style.overflow = recede ? 'hidden' : '';
    win!.style.background = recede ? '#000' : '';
    // Only the app's window shows behind the card: other layers in the window (a host's home screen) step aside.
    for (const child of win!.children) {
      if (child === presenting || !(child instanceof HTMLElement) || /^ui-(sheet|alert-controller|menu|popover|context-menu)$/.test(child.localName)) continue;
      if (recede && !child.hasAttribute('data-receded-hidden')) { child.setAttribute('data-receded-hidden', child.style.visibility); child.style.visibility = 'hidden'; }
      if (!recede && child.hasAttribute('data-receded-hidden')) { child.style.visibility = child.getAttribute('data-receded-hidden') ?? ''; child.removeAttribute('data-receded-hidden'); }
    }
    // The status bar turns light over the bare (black) window.
    (win as HTMLElement & { recededByPresentation?: boolean }).recededByPresentation = recede;
  }

  protected override render() {
    if (!this.isPresented && this.phase === 'hidden') return nothing;
    const host = this.getBoundingClientRect();
    const { easing, duration } = springEasing(systemTransitions.sheet);
    const undimmed = this.largestUndimmedDetentIdentifier && this.detents.indexOf(this.selectedDetent) <= this.detents.indexOf(this.largestUndimmedDetentIdentifier);
    const grabber = this.prefersGrabberVisible
      ? html`<div class="grabber" part="grabber" style=${this.traitCollection.isDark ? 'background:rgba(235,235,245,0.34)' : nothing} @pointerdown=${(e: PointerEvent) => this.onDragStart(e)}></div>` : nothing;
    if (this.isFullScreen) {
      return html`<div class="card full" part="sheet" style="transition:transform ${duration}ms ${easing}"><div class="content" part="content"><slot></slot></div></div>`;
    }
    if (this.isCompact) {
      const maximum = this.maximumDetentValue(host.height || 800);
      const height = this.detentHeight(this.selectedDetent, maximum);
      return html`<div class="dim ${undimmed ? 'undimmed' : ''}" part="dimming-view" style="background:rgba(0,0,0,${this.dimmingAlpha('phone')})" @click=${() => (this.isModalInPresentation ? this.attemptToDismiss() : this.dismiss())}></div>
        <div class="card bottom" part="sheet" style="height:${height}px;--_drag:${this.dragOffset}px;transition:${this.dragOffset ? 'none' : `transform ${duration}ms ${easing}, height ${duration}ms ${easing}`}"
            @pointerdown=${(e: PointerEvent) => this.onCardPointerDown(e)}>${grabber}
          <div class="content" part="content" @wheel=${this.onContentScrollIntent} @touchmove=${this.onContentScrollIntent}
            @touchstart=${(e: TouchEvent) => { this.touchStartY = e.touches[0]?.clientY ?? null; }}><slot></slot></div></div>`;
    }
    const idiom = this.traitCollection.metricIdiom;
    // probe (sheet-large, 13" iPad portrait): the large form sheet is centred, 368 pt above the screen's bottom edge, and a
    // medium one keeps that bottom edge. In a window too short for it (a resizable window, Stage Manager) the large height
    // shrinks to leave a margin above and below, and the sheet stays centred (EST: not probed).
    const windowHeight = host.height || 1000;
    const margin = 20;
    const large = Math.min(this.maximumDetentValue(windowHeight), Math.max(0, windowHeight - 2 * margin));
    const height = Math.min(this.detentHeight(this.selectedDetent, large), large);
    const bottom = windowHeight >= metric('sheetLargeHeight', idiom) + 2 * metric('sheetBottomInset', idiom) ? metric('sheetBottomInset', idiom) : Math.max(margin, (windowHeight - large) / 2);
    const formFrame = `width:var(--ui-m-form-sheet-width);height:${height}px;top:auto;bottom:calc(${bottom}px + var(--ui-keyboard-height, 0px) / 2);transition:transform ${duration}ms ${easing}, height ${duration}ms ${easing}`;
    return html`<div class="dim" part="dimming-view" style="background:rgba(0,0,0,${this.dimmingAlpha(idiom)})" @click=${() => (this.isModalInPresentation ? this.attemptToDismiss() : this.dismiss())}></div>
      <div class="halo" style="${formFrame};border-radius:${this.preferredCornerRadius ?? metric('sheetCornerRadius', this.traitCollection.metricIdiom)}px"></div>
      <div class="card center" part="sheet" style="${formFrame}">${grabber}
        <div class="content" part="content"><slot></slot></div></div>`;
  }
}
define('ui-sheet', UISheet);
declare global { interface HTMLElementTagNameMap { 'ui-sheet': UISheet } }
