/**
 * <ui-shape> — a CAShapeLayer-style background: fills its box with a (continuous or
 * circular) rounded rect drawn as an SVG path, optionally stroked. Used internally as
 * the background layer of components so shadows and strokes follow the real curve.
 */
import { LitElement, html, svg, css, type PropertyValues } from 'lit';
import { continuousRoundedRectPath, circularRoundedRectPath } from './continuous-corners.js';
import { define } from './view.js';

export class UIShape extends LitElement {
  static override properties = {
    radius: {},
    curve: {},
    corners: { type: Number },
    fill: {},
    stroke: {},
    strokeWidth: { type: Number, attribute: 'stroke-width' },
    strokeInside: { type: Boolean, attribute: 'stroke-inside' },
    w: { state: true },
    h: { state: true },
  };
  radius: string | number = 0;
  curve: 'continuous' | 'circular' = 'continuous';
  corners = 0b1111;
  fill = 'transparent';
  stroke: string | null = null;
  strokeWidth = 0;
  strokeInside = true;
  w = 0;
  h = 0;
  private ro?: ResizeObserver;

  static override styles = css`
    :host { position: absolute; inset: 0; pointer-events: none; display: block; z-index: -1; }
    svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; display: block; }
  `;

  override connectedCallback() {
    super.connectedCallback();
    this.ro = new ResizeObserver((e) => {
      const b = e[0].borderBoxSize?.[0];
      this.w = b ? b.inlineSize : this.offsetWidth;
      this.h = b ? b.blockSize : this.offsetHeight;
    });
    this.ro.observe(this);
  }
  override disconnectedCallback() { super.disconnectedCallback(); this.ro?.disconnect(); }

  pathFor(inset = 0): string {
    const { w, h } = this;
    if (!w || !h) return '';
    const r = this.radius === 'capsule' ? Math.min(w, h) / 2 : Number(this.radius) || 0;
    const ri = Math.max(0, r - inset);
    return this.curve === 'continuous'
      ? continuousRoundedRectPath(inset, inset, w - inset * 2, h - inset * 2, ri, this.corners)
      : circularRoundedRectPath(inset, inset, w - inset * 2, h - inset * 2, Math.min(ri, Math.min(w, h) / 2 - inset), this.corners);
  }

  protected override render() {
    const d = this.pathFor();
    const sw = this.stroke ? this.strokeWidth : 0;
    return html`<svg viewBox="0 0 ${this.w || 1} ${this.h || 1}" preserveAspectRatio="none">
      ${svg`<path d=${d} style="fill:${this.fill}"></path>`}
      ${sw ? svg`<path d=${this.pathFor(this.strokeInside ? sw / 2 : 0)} style="fill:none;stroke:${this.stroke};stroke-width:${sw}px"></path>` : null}
    </svg>`;
  }

  protected override updated(_c: PropertyValues) {}
}
define('ui-shape', UIShape);

declare global { interface HTMLElementTagNameMap { 'ui-shape': UIShape } }
