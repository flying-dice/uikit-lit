/**
 * <ui-page-view-controller> — UIPageViewController (UIPageViewController.h), the scroll transition style.
 *
 * Pages are elements (view controllers). dataSource supplies viewControllerBefore / After; delegate gets
 * willTransitionTo / didFinishAnimating. setViewControllers([page], direction, animated) shows a page; a horizontal (or vertical)
 * drag swipes to the neighbour. With presentationCount / presentationIndex on the dataSource a page control is shown, as UIKit does.
 * `pageCurl` falls back to the scroll style. Logic: foundation/page-model.ts.
 */
import { html, css, nothing } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { UIPageViewControllerModel, swipeOutcome, type UIPageViewControllerDataSource, type UIPageViewControllerDelegate, type UIPageViewControllerNavigationDirection, type UIPageViewControllerNavigationOrientation, type UIPageViewControllerTransitionStyle } from '../../foundation/page-model.js';
import '../atoms/page-control.js';

export class UIPageViewController extends UIView {
  static override properties = {
    ...UIView.properties,
    transitionStyle: { attribute: 'transition-style' },
    navigationOrientation: { attribute: 'navigation-orientation' },
    interPageSpacing: { type: Number, attribute: 'inter-page-spacing' },
    version: { state: true },
  };
  transitionStyle: UIPageViewControllerTransitionStyle = 'scroll';
  navigationOrientation: UIPageViewControllerNavigationOrientation = 'horizontal';
  interPageSpacing = 0;
  version = 0;
  readonly model = new UIPageViewControllerModel<HTMLElement>();
  #drag: { start: number; neighbour: HTMLElement | null; direction: UIPageViewControllerNavigationDirection | null } | null = null;

  get dataSource(): UIPageViewControllerDataSource<HTMLElement> | null { return this.model.dataSource; }
  set dataSource(v: UIPageViewControllerDataSource<HTMLElement> | null) { this.model.dataSource = v; this.version++; }
  get delegate(): UIPageViewControllerDelegate<HTMLElement> | null { return this.model.delegate; }
  set delegate(v: UIPageViewControllerDelegate<HTMLElement> | null) { this.model.delegate = v; }
  get viewControllers() { return this.model.viewControllers; }

  /** setViewControllers(_:direction:animated:completion:) */
  async setViewControllers(viewControllers: HTMLElement[], direction: UIPageViewControllerNavigationDirection = 'forward', animated = false, completion?: (finished: boolean) => void) {
    const from = this.model.viewControllers[0];
    const to = viewControllers[0];
    this.model.setViewControllers(viewControllers);
    if (to && to.parentElement !== this) this.append(to);
    if (animated && from && to && from !== to) await this.#animate(from, to, direction === 'forward' ? -1 : 1);
    this.#settle();
    this.version++;
    completion?.(true);
  }

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; overflow: hidden; touch-action: pan-y; }
    :host([vertical]) { touch-action: pan-x; }
    ::slotted(*) { position: absolute !important; inset: 0; will-change: transform; }
    /* Measured: with the page control shown, UIKit lays a page out 24 pt short of the bottom (a centred label sits 12 pt higher). */
    :host([has-control]) ::slotted(*) { inset: 0 0 24px 0; }
    ::slotted([hidden-page]) { visibility: hidden; }
    /* Measured: UIKit's own page control (white indicators, 45% for the others, so invisible on a light page) sits on the view's bottom edge. */
    ui-page-control { position: absolute; inset-inline: 0; bottom: 0; margin-inline: auto; width: fit-content; }
  `];

  get #vertical() { return this.navigationOrientation === 'vertical'; }
  get #size() { return this.#vertical ? this.clientHeight : this.clientWidth; }
  #place(el: HTMLElement, offset: number) { el.style.transform = this.#vertical ? `translateY(${offset}px)` : `translateX(${offset}px)`; el.removeAttribute('hidden-page'); }
  /** Rest state: the current page in view, everything else off screen. */
  #settle() {
    const cur = this.model.viewControllers[0];
    for (const el of [...this.children] as HTMLElement[]) {
      if (el.slot || el.tagName === 'UI-PAGE-CONTROL') continue;
      if (el === cur) { el.style.transform = ''; el.removeAttribute('hidden-page'); } else el.setAttribute('hidden-page', '');
    }
  }
  /** Slide `from` out and `to` in; sign -1 moves content leftwards (forward). */
  async #animate(from: HTMLElement, to: HTMLElement, sign: number) {
    const size = this.#size + this.interPageSpacing;
    this.#place(to, -sign * size);
    const opts: KeyframeAnimationOptions = { duration: 300, easing: 'cubic-bezier(0.25, 0.1, 0.25, 1)', fill: 'forwards' };
    const t = (o: number) => (this.#vertical ? `translateY(${o}px)` : `translateX(${o}px)`);
    const a = from.animate([{ transform: t(0) }, { transform: t(sign * size) }], opts);
    const b = to.animate([{ transform: t(-sign * size) }, { transform: t(0) }], opts);
    await Promise.all([a.finished, b.finished]).catch(() => {});
    a.cancel(); b.cancel();
  }

  override connectedCallback() {
    super.connectedCallback();
    this.addEventListener('pointerdown', this.#down);
    this.addEventListener('pointermove', this.#move);
    this.addEventListener('pointerup', this.#up);
    this.addEventListener('pointercancel', this.#up);
  }
  override disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener('pointerdown', this.#down);
    this.removeEventListener('pointermove', this.#move);
    this.removeEventListener('pointerup', this.#up);
    this.removeEventListener('pointercancel', this.#up);
  }
  #axis = (e: PointerEvent) => (this.#vertical ? e.clientY : e.clientX);
  #down = (e: PointerEvent) => { if (this.model.viewControllers.length) this.#drag = { start: this.#axis(e), neighbour: null, direction: null }; };
  #move = (e: PointerEvent) => {
    const d = this.#drag;
    const cur = this.model.viewControllers[0];
    if (!d || !cur) return;
    const dx = this.#axis(e) - d.start;
    if (Math.abs(dx) < 4 && !d.direction) return;
    const direction: UIPageViewControllerNavigationDirection = dx < 0 ? 'forward' : 'reverse';
    if (direction !== d.direction) {
      d.neighbour?.setAttribute('hidden-page', '');
      d.direction = direction;
      d.neighbour = this.model.neighbour(direction);
      if (d.neighbour && d.neighbour.parentElement !== this) this.append(d.neighbour);
    }
    const size = this.#size + this.interPageSpacing;
    // At either end the page rubber-bands instead of revealing a neighbour.
    const shown = d.neighbour ? dx : dx * 0.3;
    this.#place(cur, shown);
    if (d.neighbour) this.#place(d.neighbour, shown + (dx < 0 ? size : -size));
  };
  #up = (e: PointerEvent) => {
    const d = this.#drag;
    this.#drag = null;
    const cur = this.model.viewControllers[0];
    if (!d || !cur || !d.direction) return;
    const dx = this.#axis(e) - d.start;
    const out = swipeOutcome(dx, this.#size);
    const next = out ? this.model.swipe(out.direction, out.completed && !!d.neighbour) : null;
    const sign = d.direction === 'forward' ? -1 : 1;
    const size = this.#size + this.interPageSpacing;
    const t = (o: number) => (this.#vertical ? `translateY(${o}px)` : `translateX(${o}px)`);
    const opts: KeyframeAnimationOptions = { duration: 250, easing: 'ease-out', fill: 'forwards' };
    const anims = [cur.animate([{ transform: cur.style.transform || t(0) }, { transform: next ? t(sign * size) : t(0) }], opts)];
    if (d.neighbour) anims.push(d.neighbour.animate([{ transform: d.neighbour.style.transform || t(-sign * size) }, { transform: next ? t(0) : t(-sign * size) }], opts));
    Promise.all(anims.map((a) => a.finished)).catch(() => {}).then(() => { anims.forEach((a) => a.cancel()); this.#settle(); this.version++; });
  };

  protected override willUpdate() { this.toggleAttribute('vertical', this.#vertical); this.toggleAttribute('has-control', this.model.presentationCount > 0); }
  protected override updated() { this.#settle(); }
  protected override render() {
    const count = this.model.presentationCount;
    return html`<slot></slot>${count > 0 ? html`<ui-page-control number-of-pages=${count} current-page=${this.model.presentationIndex}></ui-page-control>` : nothing}`;
  }
}
define('ui-page-view-controller', UIPageViewController);
declare global { interface HTMLElementTagNameMap { 'ui-page-view-controller': UIPageViewController } }
