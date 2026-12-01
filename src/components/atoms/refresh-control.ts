/**
 * <ui-refresh-control> — UIRefreshControl (UIRefreshControl.h): pull-to-refresh for a scroll view.
 *
 * Place it first inside a scrolling element (`refreshControl` in UIScrollView terms). Dragging down from the top reveals the
 * spinner; releasing past 60 pt starts refreshing and fires `valueChanged`; call endRefreshing() when done.
 * isRefreshing · beginRefreshing() · endRefreshing() · attributedTitle (title) · tintColor. Logic: foundation/refresh-model.ts.
 */
import { html, css, nothing } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { UIRefreshControlModel, refreshMetrics } from '../../foundation/refresh-model.js';
import { sysFont } from '../shared.js';
import './activity-indicator-view.js';

export class UIRefreshControl extends UIView {
  static override properties = { ...UIView.properties, attributedTitle: { attribute: 'attributed-title' }, tick: { state: true } };
  /** attributedTitle: shown under the spinner (plain string here). */
  attributedTitle: string | null = null;
  tick = 0;
  readonly model = new UIRefreshControlModel();
  #scroller: HTMLElement | null = null;
  #start: number | null = null;
  #dragging = false;

  get isRefreshing() { return this.model.isRefreshing; }
  beginRefreshing() { this.model.beginRefreshing(); }
  endRefreshing() { this.model.endRefreshing(); }
  /** addTarget equivalent: the control fires `valueChanged` on a user-initiated refresh. */
  constructor() {
    super();
    this.model.onChange = () => { this.tick++; };
    this.model.onRefresh = () => this.dispatchEvent(new CustomEvent('valueChanged', { bubbles: true, composed: true }));
  }

  static override styles = [UIView.baseStyles, css`
    :host { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; overflow: hidden; height: 0; flex: none; box-sizing: border-box; }
    :host([settling]) { transition: height 0.3s ease; }
    .box { height: var(--rc-height, ${refreshMetrics.restingInset}px); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; flex: none; }
    .title { ${sysFont(12)}; color: var(--ui-color-secondary-label); }
  `];

  override connectedCallback() {
    super.connectedCallback();
    this.#scroller = this.parentElement;
    const s = this.#scroller;
    if (!s) return;
    s.addEventListener('touchstart', this.#down as EventListener, { passive: true });
    s.addEventListener('touchmove', this.#move as EventListener, { passive: false });
    s.addEventListener('touchend', this.#up);
    s.addEventListener('touchcancel', this.#up);
    s.addEventListener('mousedown', this.#down as EventListener);
    window.addEventListener('mousemove', this.#move as EventListener);
    window.addEventListener('mouseup', this.#up);
  }
  override disconnectedCallback() {
    super.disconnectedCallback();
    const s = this.#scroller;
    s?.removeEventListener('touchstart', this.#down as EventListener);
    s?.removeEventListener('touchmove', this.#move as EventListener);
    s?.removeEventListener('touchend', this.#up);
    s?.removeEventListener('touchcancel', this.#up);
    s?.removeEventListener('mousedown', this.#down as EventListener);
    window.removeEventListener('mousemove', this.#move as EventListener);
    window.removeEventListener('mouseup', this.#up);
  }

  #y = (e: TouchEvent | MouseEvent) => ('touches' in e ? e.touches[0]?.clientY ?? 0 : e.clientY);
  #down = (e: TouchEvent | MouseEvent) => {
    if (this.model.isRefreshing || (this.#scroller?.scrollTop ?? 0) > 0) return;
    this.#start = this.#y(e);
  };
  #move = (e: TouchEvent | MouseEvent) => {
    if (this.#start === null) return;
    const travel = this.#y(e) - this.#start;
    if (travel <= 0 && !this.#dragging) { return; }
    if ((this.#scroller?.scrollTop ?? 0) > 0) { this.#start = null; return; }
    this.#dragging = true;
    this.removeAttribute('settling');
    if (e.cancelable) e.preventDefault();
    this.model.drag(travel);
  };
  #up = () => {
    if (this.#start === null) return;
    this.#start = null;
    this.#dragging = false;
    this.setAttribute('settling', '');
    this.model.release();
  };

  protected override render() {
    const m = this.model;
    m.restingInset = refreshMetrics.restingInset + (this.attributedTitle ? refreshMetrics.titleExtra : 0);
    this.style.setProperty('--rc-height', `${m.restingInset}px`);
    this.style.height = `${m.pull}px`;
    if (!m.isRefreshing && m.pull === 0 && !this.hasAttribute('settling')) this.style.height = '0px';
    const reveal = m.isRefreshing ? 1 : m.progress;
    return html`<div class="box" style="opacity:${reveal};transform:scale(${0.5 + reveal / 2})">
      <ui-activity-indicator-view .hidesWhenStopped=${false} .isAnimating=${m.isRefreshing || m.phase === 'armed'}></ui-activity-indicator-view>
      ${this.attributedTitle ? html`<span class="title" style="opacity:${m.isRefreshing ? 0 : Math.min(1, m.pull * refreshMetrics.titleAlphaPerPoint)}">${this.attributedTitle}</span>` : nothing}</div>`;
  }
}
define('ui-refresh-control', UIRefreshControl);
declare global { interface HTMLElementTagNameMap { 'ui-refresh-control': UIRefreshControl } }
