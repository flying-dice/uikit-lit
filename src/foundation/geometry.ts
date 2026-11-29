/** CoreGraphics / UIGeometry value types (UIGeometry.h). */

export interface CGPoint { x: number; y: number }
export interface CGSize { width: number; height: number }
export interface CGRect { origin: CGPoint; size: CGSize }
export interface UIEdgeInsets { top: number; left: number; bottom: number; right: number }
export interface NSDirectionalEdgeInsets { top: number; leading: number; bottom: number; trailing: number }
export interface UIOffset { horizontal: number; vertical: number }

export const CGPointZero: CGPoint = { x: 0, y: 0 };
export const CGSizeZero: CGSize = { width: 0, height: 0 };
export const UIEdgeInsetsZero: UIEdgeInsets = { top: 0, left: 0, bottom: 0, right: 0 };
export const NSDirectionalEdgeInsetsZero: NSDirectionalEdgeInsets = { top: 0, leading: 0, bottom: 0, trailing: 0 };

export const CGRectMake = (x: number, y: number, width: number, height: number): CGRect => ({ origin: { x, y }, size: { width, height } });
/** CGRectGetMinX … CGRectGetHeight: Swift's `rect.minX`, `rect.maxY`, `rect.midX`, `rect.height` (CGRect is a plain value here). */
export const CGRectGetMinX = (r: CGRect) => Math.min(r.origin.x, r.origin.x + r.size.width);
export const CGRectGetMinY = (r: CGRect) => Math.min(r.origin.y, r.origin.y + r.size.height);
export const CGRectGetMaxX = (r: CGRect) => Math.max(r.origin.x, r.origin.x + r.size.width);
export const CGRectGetMaxY = (r: CGRect) => Math.max(r.origin.y, r.origin.y + r.size.height);
export const CGRectGetMidX = (r: CGRect) => r.origin.x + r.size.width / 2;
export const CGRectGetMidY = (r: CGRect) => r.origin.y + r.size.height / 2;
export const CGRectGetWidth = (r: CGRect) => Math.abs(r.size.width);
export const CGRectGetHeight = (r: CGRect) => Math.abs(r.size.height);
/** CGRectContainsPoint: `rect.contains(point)` (the max edges are outside, as in Core Graphics). */
export const CGRectContainsPoint = (r: CGRect, p: CGPoint) =>
  p.x >= CGRectGetMinX(r) && p.x < CGRectGetMaxX(r) && p.y >= CGRectGetMinY(r) && p.y < CGRectGetMaxY(r);
export const NSDirectionalEdgeInsetsMake = (top: number, leading: number, bottom: number, trailing: number): NSDirectionalEdgeInsets => ({ top, leading, bottom, trailing });

/** Parse "t l b r" / "v h" / "all" (CSS order: top trailing… no — UIKit order: top leading bottom trailing). */
export function parseDirectionalInsets(value: string | NSDirectionalEdgeInsets | null | undefined): NSDirectionalEdgeInsets | null {
  if (value == null) return null;
  if (typeof value !== 'string') return value;
  const n = value.trim().split(/[\s,]+/).map(Number);
  if (n.some(Number.isNaN)) return null;
  if (n.length === 1) return { top: n[0], leading: n[0], bottom: n[0], trailing: n[0] };
  if (n.length === 2) return { top: n[0], leading: n[1], bottom: n[0], trailing: n[1] };
  return { top: n[0], leading: n[1], bottom: n[2] ?? n[0], trailing: n[3] ?? n[1] };
}

export const insetsCSS = (i: NSDirectionalEdgeInsets) =>
  `padding-block: ${i.top}px ${i.bottom}px; padding-inline: ${i.leading}px ${i.trailing}px;`;

/** NSDirectionalRectEdge */
export type NSDirectionalRectEdge = 'none' | 'top' | 'leading' | 'bottom' | 'trailing' | 'all';

/** UIAxis */
export type UIAxis = 'neither' | 'horizontal' | 'vertical' | 'both';

/** NSLineBreakMode */
export type NSLineBreakMode =
  | 'byWordWrapping' | 'byCharWrapping' | 'byClipping' | 'byTruncatingHead' | 'byTruncatingTail' | 'byTruncatingMiddle';

/** NSTextAlignment */
export type NSTextAlignment = 'left' | 'center' | 'right' | 'justified' | 'natural';

export const textAlignCSS = (a: NSTextAlignment | undefined) =>
  a === 'natural' || !a ? 'start' : a === 'justified' ? 'justify' : a;

/** UIViewContentMode */
export type UIViewContentMode =
  | 'scaleToFill' | 'scaleAspectFit' | 'scaleAspectFill' | 'redraw' | 'center' | 'top' | 'bottom'
  | 'left' | 'right' | 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';

export const objectFitCSS = (m: UIViewContentMode) => ({
  scaleToFill: 'fill', scaleAspectFit: 'contain', scaleAspectFill: 'cover', redraw: 'fill',
  center: 'none', top: 'none', bottom: 'none', left: 'none', right: 'none',
  topLeft: 'none', topRight: 'none', bottomLeft: 'none', bottomRight: 'none',
} as const)[m];
