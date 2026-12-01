/**
 * <ui-scroll-view> — UIScrollView over a DOM scroller.
 *
 *   const scroll = document.createElement('ui-scroll-view');
 *   scroll.delegate = { scrollViewDidScroll(sv) { … } };
 *   scroll.contentSize = { width: 0, height: 1200 };   // optional: otherwise the slotted content sizes it
 *   scroll.setContentOffset({ x: 0, y: 300 }, true);
 *
 * contentOffset / contentSize / contentInset, isPagingEnabled, isScrollEnabled, directionalLockEnabled,
 * showsHorizontalScrollIndicator / showsVerticalScrollIndicator, isDragging / isDecelerating, the
 * UIScrollViewDelegate callbacks and scrollRectToVisible(_:animated:). Rubber-banding (bounces) is the browser's.
 */
import { html, css, type PropertyValues } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import type { CGPoint, CGRect, CGSize } from '../../foundation/geometry.js';
import { clampContentOffset, pagedContentOffset, offsetToReveal, type UIEdgeInsetsLike } from '../../foundation/scroll-geometry.js';

/** UIScrollViewDelegate: every method is optional. */
export interface UIScrollViewDelegate {
  scrollViewDidScroll?(scrollView: UIScrollView): void;
  scrollViewWillBeginDragging?(scrollView: UIScrollView): void;
  scrollViewWillEndDragging?(scrollView: UIScrollView, velocity: CGPoint, targetContentOffset: { value: CGPoint }): void;
  scrollViewDidEndDragging?(scrollView: UIScrollView, willDecelerate: boolean): void;
  scrollViewWillBeginDecelerating?(scrollView: UIScrollView): void;
  scrollViewDidEndDecelerating?(scrollView: UIScrollView): void;
  scrollViewDidEndScrollingAnimation?(scrollView: UIScrollView): void;
}

export class UIScrollView extends UIView {
  static override properties = {
    ...UIView.properties,
    isPagingEnabled: { type: Boolean, attribute: 'paging-enabled', reflect: true },
    isScrollEnabled: { type: Boolean, attribute: 'scroll-enabled', reflect: true, converter: { fromAttribute: (v: string | null) => v !== 'false', toAttribute: (v: boolean) => (v ? null : 'false') } },
    directionalLockEnabled: { type: Boolean, attribute: 'directional-lock-enabled', reflect: true },
    showsHorizontalScrollIndicator: { type: Boolean, attribute: 'shows-horizontal-scroll-indicator', reflect: true, converter: { fromAttribute: (v: string | null) => v !== 'false', toAttribute: (v: boolean) => (v ? null : 'false') } },
    showsVerticalScrollIndicator: { type: Boolean, attribute: 'shows-vertical-scroll-indicator', reflect: true, converter: { fromAttribute: (v: string | null) => v !== 'false', toAttribute: (v: boolean) => (v ? null : 'false') } },
    _contentSize: { state: true },
    _contentInset: { state: true },
  };
  isPagingEnabled = false;
  isScrollEnabled = true;
  directionalLockEnabled = false;
  showsHorizontalScrollIndicator = true;
  showsVerticalScrollIndicator = true;
  /** UIScrollView.bounces / alwaysBounce*: the browser decides rubber-banding; kept for parity. */
  bounces = true;
  delegate: UIScrollViewDelegate | null = null;
  _contentSize: CGSize | null = null;
  _contentInset: UIEdgeInsetsLike = { top: 0, left: 0, bottom: 0, right: 0 };
  #dragging = false;
  #decelerating = false;
  #programmatic = false;
  #lastOffset: CGPoint = { x: 0, y: 0 };
  #velocity: CGPoint = { x: 0, y: 0 };
  #lastT = 0;
  #endTimer: ReturnType<typeof setTimeout> | undefined;

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; overflow: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
    :host([scroll-enabled=false]) { overflow: hidden; }
    :host([directional-lock-enabled]) { touch-action: pan-x pan-y; }
    :host { scrollbar-width: none; }
    :host::-webkit-scrollbar { display: none; }
    /* _UIScrollViewScrollIndicator: 3 pt capsule, 3 pt from the edge, black at 35% (white in dark); sits over the content. */
    .indicator { position: absolute; z-index: 2; border-radius: 1.5px; background: color-mix(in srgb, var(--ui-color-label) 35%, transparent); opacity: 0; pointer-events: none; transition: opacity 0.25s; }
    .indicator.v { width: 3px; }
    .indicator.h { height: 3px; }
    .indicator.on { opacity: 1; transition: none; }
    :host([paging-enabled]) { scroll-snap-type: both mandatory; }
    .content { position: relative; box-sizing: border-box; }
    ::slotted(*) { scroll-snap-align: start; }
  `];

  constructor() {
    super();
    this.addEventListener('scroll', this.#onScroll, { passive: true });
    this.addEventListener('pointerdown', this.#onPointerDown, { passive: true });
    this.addEventListener('pointerup', this.#onPointerUp, { passive: true });
    this.addEventListener('pointercancel', this.#onPointerUp, { passive: true });
    this.addEventListener('scrollend', this.#onScrollEnd);
  }

  protected override render() {
    const s = this._contentSize, i = this._contentInset;
    // contentSize is the content's own size; contentInset is padding around it (the box is border-box sized).
    const style = `${s ? `width:${s.width + i.left + i.right}px;height:${s.height + i.top + i.bottom}px;` : ''}padding:${i.top}px ${i.right}px ${i.bottom}px ${i.left}px;`;
    return html`<div class="content" style=${style}><slot></slot><div class="indicator v" part="vertical-scroll-indicator"></div><div class="indicator h" part="horizontal-scroll-indicator"></div></div>`;
  }

  protected override updated(changed: PropertyValues) {
    super.updated?.(changed);
    // Page snapping happens in the browser; mandatory snapping needs page-sized children, so paging sets the size.
    if (changed.has('isPagingEnabled')) this.toggleAttribute('paging-enabled', this.isPagingEnabled);
  }

  /** UIScrollView.contentSize: when set it fixes the scrollable area; null (the default) lets the content size it. */
  get contentSize(): CGSize {
    if (this._contentSize) return { ...this._contentSize };
    const c = this.shadowRoot?.querySelector('.content') as HTMLElement | null;
    return { width: c ? c.scrollWidth - this._contentInset.left - this._contentInset.right : this.scrollWidth, height: c ? c.scrollHeight - this._contentInset.top - this._contentInset.bottom : this.scrollHeight };
  }
  set contentSize(size: CGSize | null) { this._contentSize = size ? { ...size } : null; }
  /** UIScrollView.contentInset */
  get contentInset(): UIEdgeInsetsLike { return { ...this._contentInset }; }
  set contentInset(i: UIEdgeInsetsLike) { this._contentInset = { ...i }; }
  /** UIScrollView.bounds.size */
  get boundsSize(): CGSize { return { width: this.clientWidth, height: this.clientHeight }; }

  /** UIScrollView.contentOffset: the content's offset in points, (-inset.left, -inset.top) at rest at the origin. */
  get contentOffset(): CGPoint { return { x: this.scrollLeft - this._contentInset.left, y: this.scrollTop - this._contentInset.top }; }
  set contentOffset(p: CGPoint) { this.setContentOffset(p, false); }

  /** setContentOffset(_:animated:): scrolls (clamped to the content, as a browser scroller is). */
  setContentOffset(offset: CGPoint, animated = false) {
    const target = clampContentOffset(offset, this.contentSize, this.boundsSize, { top: 0, left: 0, bottom: this._contentInset.bottom, right: this._contentInset.right });
    this.#programmatic = animated;
    this.scrollTo({ left: target.x + this._contentInset.left, top: target.y + this._contentInset.top, behavior: animated ? 'smooth' : 'instant' });
    if (!animated) this.#syncNow();
  }

  /** scrollRectToVisible(_:animated:): the least scroll that shows `rect` (content coordinates). */
  scrollRectToVisible(rect: CGRect, animated = false) {
    const cs = this.contentSize;
    const full = { width: cs.width + this._contentInset.left + this._contentInset.right, height: cs.height + this._contentInset.top + this._contentInset.bottom };
    this.setContentOffset(offsetToReveal(rect, this.contentOffset, this.boundsSize, full, { top: 0, left: 0, bottom: 0, right: 0 }), animated);
  }

  /** UIScrollView.isDragging / isDecelerating / isTracking */
  get isDragging() { return this.#dragging; }
  get isDecelerating() { return this.#decelerating; }
  get isTracking() { return this.#dragging; }
  /** UIScrollView.flashScrollIndicators(): the browser shows its own indicators; nothing to flash. */
  flashScrollIndicators() {
    this.#layoutIndicators();
    const els = this.shadowRoot?.querySelectorAll('.indicator') ?? [];
    els.forEach((e) => e.classList.add('on'));
    clearTimeout(this.#flashTimer);
    // UIKit holds the indicators ~0.8 s, then fades them.
    this.#flashTimer = setTimeout(() => els.forEach((e) => e.classList.remove('on')), 800);
  }
  #flashTimer: ReturnType<typeof setTimeout> | undefined;

  /** Positions the indicator capsules for the current offset, as UIKit sizes them: proportional to bounds / content. */
  #layoutIndicators() {
    const root = this.shadowRoot;
    if (!root) return;
    const v = root.querySelector('.indicator.v') as HTMLElement | null;
    const h = root.querySelector('.indicator.h') as HTMLElement | null;
    const cs = this.contentSize, b = this.boundsSize, i = this._contentInset;
    const place = (el: HTMLElement | null, vertical: boolean, enabled: boolean) => {
      if (!el) return;
      const client = vertical ? b.height : b.width, total = (vertical ? cs.height + i.top + i.bottom : cs.width + i.left + i.right);
      if (!enabled || total <= client + 0.5) { el.style.display = 'none'; return; }
      el.style.display = '';
      // Measured on UIKit (iPhone 16 Pro, offsets -62 ... 2160, content 1500 and 3000, inset 62 / 34): the capsule starts 3.33 pt
      // above the leading inset, its track is the bounds less both insets and 21.67 pt, and its length is track * bounds / total.
      const lead = vertical ? i.top : i.left, trail = vertical ? i.bottom : i.right;
      const track = client - lead - trail - 21.67;
      const len = Math.max(36, Math.round(track * client / total * 100) / 100);
      const scroll = vertical ? this.scrollTop : this.scrollLeft, max = total - client;
      const pos = lead - 3.33 + (max > 0 ? Math.min(1, Math.max(0, scroll / max)) : 0) * (track - len);
      if (vertical) { el.style.height = `${len}px`; el.style.left = `${this.scrollLeft + b.width - 6}px`; el.style.top = `${this.scrollTop + pos}px`; }
      else { el.style.width = `${len}px`; el.style.top = `${this.scrollTop + b.height - 6}px`; el.style.left = `${this.scrollLeft + pos}px`; }
    };
    place(v, true, this.showsVerticalScrollIndicator);
    place(h, false, this.showsHorizontalScrollIndicator);
  }

  /** isPagingEnabled's current page along an axis. */
  get currentPage(): CGPoint {
    const b = this.boundsSize;
    return { x: b.width ? Math.round(this.contentOffset.x / b.width) : 0, y: b.height ? Math.round(this.contentOffset.y / b.height) : 0 };
  }

  #syncNow() { this.#lastOffset = this.contentOffset; }

  #onPointerDown = () => {
    if (!this.isScrollEnabled) return;
    this.#dragging = true; this.#decelerating = false;
    this.delegate?.scrollViewWillBeginDragging?.(this);
  };
  #onPointerUp = () => {
    if (!this.#dragging) return;
    this.#dragging = false;
    let target = { value: this.contentOffset };
    const v = { x: this.#velocity.x, y: this.#velocity.y };
    this.delegate?.scrollViewWillEndDragging?.(this, v, target);
    if (this.isPagingEnabled) target = { value: pagedContentOffset(target.value, v, this.boundsSize, this.contentSize, { top: 0, left: 0, bottom: 0, right: 0 }) };
    const moving = Math.abs(v.x) > 0.01 || Math.abs(v.y) > 0.01;
    this.delegate?.scrollViewDidEndDragging?.(this, moving);
    if (moving) { this.#decelerating = true; this.delegate?.scrollViewWillBeginDecelerating?.(this); }
    if (this.isPagingEnabled) this.setContentOffset(target.value, true);
  };
  #onScroll = () => {
    const now = performance.now(), o = this.contentOffset, dt = Math.max(1, now - this.#lastT);
    this.#velocity = { x: (o.x - this.#lastOffset.x) / dt, y: (o.y - this.#lastOffset.y) / dt };
    this.#lastOffset = o; this.#lastT = now;
    this.flashScrollIndicators();
    this.delegate?.scrollViewDidScroll?.(this);
    // Browsers without scrollend: treat 120 ms of silence as the end.
    clearTimeout(this.#endTimer);
    this.#endTimer = setTimeout(() => this.#onScrollEnd(), 120);
  };
  #onScrollEnd = () => {
    clearTimeout(this.#endTimer);
    this.#velocity = { x: 0, y: 0 };
    if (this.#programmatic) { this.#programmatic = false; this.delegate?.scrollViewDidEndScrollingAnimation?.(this); }
    if (this.#decelerating) { this.#decelerating = false; this.delegate?.scrollViewDidEndDecelerating?.(this); }
  };
}
define('ui-scroll-view', UIScrollView);
