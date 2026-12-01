/**
 * UIScrollView's geometry, DOM-free: contentOffset limits, paging and scrollRectToVisible. UIScrollView
 * (components/organisms/scroll-view.ts) applies these over a DOM scroller; they are kept apart so they can be tested.
 */
import type { CGPoint, CGRect, CGSize } from './geometry.js';

export interface UIEdgeInsetsLike { top: number; left: number; bottom: number; right: number }

/** The contentOffset range: from -adjustedContentInset to contentSize + inset - bounds (never below the minimum). */
export function contentOffsetRange(contentSize: CGSize, bounds: CGSize, inset: UIEdgeInsetsLike) {
  const minX = 0 - inset.left, minY = 0 - inset.top;
  return {
    minX, minY,
    maxX: Math.max(minX, contentSize.width + inset.right - bounds.width),
    maxY: Math.max(minY, contentSize.height + inset.bottom - bounds.height),
  };
}

/** Clamps a content offset into its range (what a non-bouncing scroll view does; setContentOffset itself doesn't clamp in UIKit). */
export function clampContentOffset(offset: CGPoint, contentSize: CGSize, bounds: CGSize, inset: UIEdgeInsetsLike): CGPoint {
  const r = contentOffsetRange(contentSize, bounds, inset);
  return { x: Math.min(r.maxX, Math.max(r.minX, offset.x)), y: Math.min(r.maxY, Math.max(r.minY, offset.y)) };
}

/**
 * isPagingEnabled: the offset a scroll settles on. Pages are bounds-sized; a fling (|velocity| > 0.2 pt/ms, UIKit's
 * paging threshold feel) moves one page in its direction, otherwise the nearest page wins. Offsets are clamped.
 */
export function pagedContentOffset(proposed: CGPoint, velocity: CGPoint, bounds: CGSize, contentSize: CGSize, inset: UIEdgeInsetsLike): CGPoint {
  const axis = (value: number, v: number, page: number, min: number, max: number) => {
    if (page <= 0) return value;
    const pos = (value - min) / page;
    let index = Math.round(pos);
    if (Math.abs(v) > 0.2) index = v > 0 ? Math.ceil(pos - 1e-6) : Math.floor(pos + 1e-6);
    return Math.min(max, Math.max(min, min + index * page));
  };
  const r = contentOffsetRange(contentSize, bounds, inset);
  return { x: axis(proposed.x, velocity.x, bounds.width, r.minX, r.maxX), y: axis(proposed.y, velocity.y, bounds.height, r.minY, r.maxY) };
}

/** The page index (rounded) for an offset: `Int(round(contentOffset.x / bounds.width))`. */
export function pageIndex(offset: number, pageSize: number): number { return pageSize > 0 ? Math.round(offset / pageSize) : 0; }

/**
 * scrollRectToVisible(_:animated:): the least scroll that brings `rect` (content coordinates) inside the visible
 * area, or nothing if it already is. A rect larger than the visible area aligns its leading edge, as UIKit does.
 */
export function offsetToReveal(rect: CGRect, current: CGPoint, bounds: CGSize, contentSize: CGSize, inset: UIEdgeInsetsLike): CGPoint {
  const axis = (cur: number, start: number, size: number, visible: number, before: number, after: number) => {
    const lo = cur + before, hi = cur + visible - after; // visible span of the content, minus insets
    if (start >= lo && start + size <= hi) return cur;
    if (size >= hi - lo || start < lo) return start - before;
    return start + size - visible + after;
  };
  const next = {
    x: axis(current.x, rect.origin.x, rect.size.width, bounds.width, -inset.left, inset.right),
    y: axis(current.y, rect.origin.y, rect.size.height, bounds.height, -inset.top, inset.bottom),
  };
  return clampContentOffset(next, contentSize, bounds, inset);
}

/** The scroll position a table/collection row takes: where its rect lands in the visible area. */
export type ScrollPosition = 'none' | 'top' | 'middle' | 'bottom';
export function offsetForRow(rect: CGRect, position: ScrollPosition, current: CGPoint, bounds: CGSize, contentSize: CGSize, inset: UIEdgeInsetsLike): CGPoint {
  if (position === 'none') return offsetToReveal(rect, current, bounds, contentSize, inset);
  const visible = bounds.height - inset.top - inset.bottom;
  const y = position === 'top' ? rect.origin.y - inset.top
    : position === 'bottom' ? rect.origin.y + rect.size.height - bounds.height + inset.bottom
    : rect.origin.y + rect.size.height / 2 - inset.top - visible / 2;
  return clampContentOffset({ x: current.x, y }, contentSize, bounds, inset);
}
