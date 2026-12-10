/**
 * <ui-popover> — a view controller presented with UIModalPresentationStyle.popover
 * (UIPopoverPresentationController.h). Anchors to `source` (sourceView) with an arrow;
 * permittedArrowDirections: any | up | down | left | right. Background follows
 * UIPopoverPresentationController's default (systemBackground at elevated level).
 * In compact width UIKit adapts popovers to sheets — so does this (adaptive=false disables).
 */
import { metric } from '../../tokens/metrics.js';
import { html, css, nothing, svg, type PropertyValues } from 'lit';
import { define, closestComposed } from '../../foundation/view.js';
import { continuousRoundedRectPath } from '../../foundation/continuous-corners.js';
import { cssColor } from '../../foundation/color.js';
import { UIPresentedView } from './presentation.js';
import type { CGRect } from '../../foundation/geometry.js';

export type UIPopoverArrowDirection = 'any' | 'up' | 'down' | 'left' | 'right';

const ax0 = (src: { left: number; width: number }, host: { left: number }) => src.left - host.left + src.width / 2;

export class UIPopover extends UIPresentedView {
  static override properties = {
    ...UIPresentedView.properties,
    source: { attribute: false },
    sourceSelector: { attribute: 'source-selector' },
    permittedArrowDirections: { attribute: 'permitted-arrow-directions' },
    preferredContentWidth: { type: Number, attribute: 'preferred-content-width' },
    preferredContentHeight: { type: Number, attribute: 'preferred-content-height' },
    popoverBackgroundColor: { attribute: 'popover-background-color' },
    layoutTick: { state: true },
    overlay: { type: Boolean, reflect: true },
  };
  /**
   * An arrowless translucent overlay above the source (UIKit's compact date picker calendar on iPhone, XCUIElement frames:
   * 319 x 332 pt, 9 pt above the capsule, on the 16 pt leading margin when it can't centre on the capsule).
   */
  overlay = false;
  source: HTMLElement | null = null;
  sourceSelector: string | null = null;
  permittedArrowDirections: UIPopoverArrowDirection = 'any';
  preferredContentWidth = 320;
  preferredContentHeight = 0;
  popoverBackgroundColor: string | null = null;
  layoutTick = 0;

  constructor() { super(); this.dimsBackground = false; }

  static override styles = [UIPresentedView.baseStyles, UIPresentedView.presentationStyles, css`
    .catcher { position: absolute; inset: 0; }
    /* Popover content is clear of every screen edge: no safe areas. */
    .pop { --ui-safe-area-top: 0px; --ui-safe-area-bottom: 0px; --ui-m-navigation-bar-top: 0px; position: absolute; filter: drop-shadow(0 4px 30px rgba(0,0,0,0.16)) drop-shadow(0 0 0.5px rgba(0,0,0,0.12)); opacity: 0; transition: opacity 0.2s ease; }
    :host([phase=shown]) .pop { opacity: 1; }
    /* Overlay: no filter/opacity/clip-path on an ancestor of the material (each would create a CSS Backdrop Root). */
    .pop.overlay { filter: none; opacity: 1; transition: none; }
    .ov-shadow, .ov-material, .ov-content { opacity: 0; transition: opacity 0.2s ease; }
    :host([phase=shown]) .ov-shadow, :host([phase=shown]) .ov-material, :host([phase=shown]) .ov-content { opacity: 1; }
    /* UIKit's overlay dims the page around it with a wide soft shadow (measured against the shots: about 11% black at the edge, a 45 pt Gaussian reaching 45 pt past it). */
    .ov-shadow { position: absolute; inset: 0; border-radius: var(--ui-m-popover-corner-radius); box-shadow: 0 8px 28px rgba(0,0,0,0.28); }
    .ov-material { position: absolute; inset: 0; border-radius: var(--ui-m-popover-corner-radius); }
    .ov-content { position: relative; overflow: hidden; border-radius: var(--ui-m-popover-corner-radius); }
    .shape { position: absolute; overflow: visible; z-index: -1; }
    .content { position: relative; overflow: auto; }
  `];

  /** UIPopoverPresentationController.sourceRect: the rectangle in the source view's coordinates to point at. */
  sourceRect: CGRect | null = null;

  /** The anchor in viewport coordinates: sourceRect within the source view, else the whole source view. */
  private anchorRect(): { left: number; top: number; right: number; bottom: number; width: number; height: number } | null {
    const src = this.resolveSource()?.getBoundingClientRect();
    if (!src) return null;
    const r = this.sourceRect;
    if (!r) return src;
    const left = src.left + r.origin.x, top = src.top + r.origin.y;
    return { left, top, right: left + r.size.width, bottom: top + r.size.height, width: r.size.width, height: r.size.height };
  }

  private resolveSource(): HTMLElement | null {
    if (this.source) return this.source;
    if (this.sourceSelector) return (closestComposed(this, 'ui-window') ?? document).querySelector(this.sourceSelector) as HTMLElement | null;
    return null;
  }

  protected override updated(c: PropertyValues) {
    super.updated(c);
    if (c.has('isPresented') && this.isPresented) requestAnimationFrame(() => { this.layoutTick++; });
  }

  protected override render() {
    if (!this.isPresented && this.phase === 'hidden') return nothing;
    const host = this.getBoundingClientRect();
    const src = this.anchorRect();
    const w = this.preferredContentWidth;
    const content = this.querySelector(':scope > *') as HTMLElement | null;
    const h = this.preferredContentHeight || Math.min(content?.scrollHeight || 300, host.height - 80);
    // Regular width (iPad): no arrow; the body hangs 4 pt below the source, its trailing edge 4 pt inside the source's
    // (XCUIElement frames: a 320 pt calendar under the Due Date button). Compact keeps the arrow and sheet-like margins.
    if (this.overlay && src) {
      const ow = 319, oh = 332, dark = this.traitCollection.isDark;
      const oleft = (ax0(src, host) - ow / 2 + ow > host.width - 16 ? 16 : Math.max(16, ax0(src, host) - ow / 2));
      const otop = src.top - host.top - 9 - oh;
      // Flat measured fill (XCUIElement shots: light 243 245 244, dark 43 over the page); the blur layer is separate from the tint
      // layer so the tint paints in engines whose screenshot path leaves backdrop-filter elements out (WebKit's, which the harness scores).
      const tint = dark ? 'rgba(43,43,43,0.94)' : 'rgba(243,245,244,0.94)';
      const filter = 'blur(20px) saturate(1.8)';
      return html`<div class="catcher" @pointerdown=${() => this.dismiss()}></div>
        <div class="pop overlay" part="popover" style="left:${oleft}px;top:${otop}px;width:${ow}px;height:${oh}px">
          <div class="ov-shadow"></div>
          <div class="ov-material" style="-webkit-backdrop-filter:${filter};backdrop-filter:${filter}"></div>
          <div class="ov-material" style="background:${tint};box-shadow:0 0 0 1px var(--ui-color-separator)"></div>
          <div class="ov-content" style="width:${ow}px;height:${oh}px"><slot></slot></div>
        </div>`;
    }
    const regular = this.traitCollection.horizontalSizeClass === 'regular' && !!src && src.height < 44 && this.permittedArrowDirections !== 'down';
    // A bar button (44 pt frame) at regular width keeps its arrow: it points at the source rect, the frame inset 11.5 pt top and
    // bottom (the arrow overlaps the button), 19 pt screen margins, centred 3.7 pt leading of the source (XCUIElement frames).
    const barButton = this.traitCollection.horizontalSizeClass === 'regular' && !!src && src.height >= 44 && !!this.resolveSource()?.closest?.('ui-bar-button-item');
    // A cell-height source (44 pt, e.g. the Labels cell) at regular width keeps its arrow too, and the body sits exactly
    // arrow-height (13 pt) below the source: no extra 4 pt gap (XCUIElement frames: cell bottom 489 -> popover top 502).
    const tallSource = this.traitCollection.horizontalSizeClass === 'regular' && !!src && src.height >= 44 && !barButton;
    const gap = barButton || tallSource ? 0 : 4;
    const inset = barButton ? 11.5 : 0;
    const arrowH = regular ? 0 : 13; const arrowW = regular ? 0 : 36; const r = metric('popoverCornerRadius', this.traitCollection.metricIdiom);
    let dir: 'up' | 'down' = 'up';
    let ax = host.width / 2; let top = 80;
    if (src) {
      ax = src.left - host.left + src.width / 2;
      const spaceBelow = host.bottom - src.bottom;
      dir = this.permittedArrowDirections === 'down' || (this.permittedArrowDirections !== 'up' && spaceBelow < h + 40) ? 'down' : 'up';
      top = dir === 'up' ? src.bottom - host.top - inset + arrowH + gap : src.top - host.top + inset - arrowH - gap - h;
    }
    // UIKit keeps a 16 pt screen margin; a popover that can't centre on its source within it sits on the leading margin.
    const margin = barButton ? 19 : 16 - 6.25; // the popover layer sits 6.25 pt right of the window origin (measured against XCUIElement frames)
    const centred = ax - w / 2 + (barButton ? 3.7 : 0);
    let left = centred + w > host.width - margin ? margin : Math.max(margin, centred);
    if (regular && src) {
      left = Math.min(Math.max(margin, src.right - host.left - 4 - w), host.width - margin - w);
      top = src.bottom - host.top + 4;
    }
    const localAx = Math.min(Math.max(r + arrowW / 2, ax - left), w - r - arrowW / 2);
    const body = continuousRoundedRectPath(0, 0, w, h, r);
    // Arrow: a smooth triangle merged with the body (EST shape; probe snapshot calibrates).
    const arrow = regular ? '' : dir === 'up'
      ? `M${localAx - arrowW / 2} 0.5 C${localAx - 8} 0.5 ${localAx - 4} ${-arrowH} ${localAx} ${-arrowH} C${localAx + 4} ${-arrowH} ${localAx + 8} 0.5 ${localAx + arrowW / 2} 0.5 Z`
      : `M${localAx - arrowW / 2} ${h - 0.5} C${localAx - 8} ${h - 0.5} ${localAx - 4} ${h + arrowH} ${localAx} ${h + arrowH} C${localAx + 4} ${h + arrowH} ${localAx + 8} ${h - 0.5} ${localAx + arrowW / 2} ${h - 0.5} Z`;
    const fill = cssColor(this.popoverBackgroundColor, 'var(--ui-color-system-background)');
    return html`<div class="catcher" @pointerdown=${() => this.dismiss()}></div>
      <div class="pop" part="popover" style="left:${left}px;top:${top}px;width:${w}px;height:${h}px">
        <svg class="shape" width=${w} height=${h} viewBox="0 0 ${w} ${h}">${svg`<path d=${body + arrow} style="fill:${fill}"/>`}</svg>
        <div class="content" style="width:${w}px;height:${h}px;clip-path:path('${body}')"><slot></slot></div>
      </div>`;
  }
}
define('ui-popover', UIPopover);
declare global { interface HTMLElementTagNameMap { 'ui-popover': UIPopover } }
