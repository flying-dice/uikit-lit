/**
 * <ui-color-well> — UIColorWell (UIColorWell.h): a control showing `selectedColor` that opens the colour picker.
 *
 * selectedColor · title · supportsAlpha. Fires `valueChanged` { color } when the user picks. The picker is the browser's
 * own (an <input type=color> under the well), UIKit's UIColorPickerViewController equivalent on the web.
 */
import { html, css, unsafeCSS } from 'lit';
import { UIControl } from '../../foundation/control.js';
import { define } from '../../foundation/view.js';
import { cssColor, type UIColor } from '../../foundation/color.js';

/** Measured from the probe's color-well fixtures (iPhone, iOS 18.2): 28 pt well, 3 pt ring, 17.67 pt disc (2.17 pt gap, see through to what is behind). */
export const colorWellMetrics = { size: 28, ringWidth: 3, gap: 2.17 } as const;
/** The wheel's hues clockwise from 12 o'clock every 15 degrees, as UIKit draws them (sampled from the probe, desaturated as drawn). */
const WHEEL = ['227,227,73', '232,208,70', '232,186,71', '232,164,70', '232,134,70', '232,102,68', '232,71,70', '216,67,113', '201,67,162', '186,68,208', '160,68,218', '134,67,224', '109,72,231', '95,114,232', '83,154,231', '69,195,230', '71,207,200', '70,219,170', '73,232,140', '95,231,113', '118,231,93', '141,231,72', '170,228,73', '197,228,72'];
const wheelGradient = `conic-gradient(from 0deg, ${[...WHEEL, WHEEL[0]].map((c, i) => `rgb(${c}) ${i * 15}deg`).join(', ')})`;

export class UIColorWell extends UIControl {
  static override properties = {
    ...UIControl.properties,
    selectedColor: { attribute: 'selected-color' },
    title: {},
    supportsAlpha: { type: Boolean, attribute: 'supports-alpha', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
  };
  /** A CSS colour or UIColor; null shows the full colour wheel, as UIKit's nil selectedColor does. */
  selectedColor: string | UIColor | null = null;
  override title = '';
  supportsAlpha = true;

  protected override get firesPrimaryActionOnTouchUp() { return false; }
  protected override get handlesOwnTracking() { return true; }

  static override styles = [UIControl.baseStyles, css`
    :host { display: inline-block; width: ${colorWellMetrics.size}px; height: ${colorWellMetrics.size}px; position: relative; flex: none; }
    .ring { position: absolute; inset: 0; border-radius: 50%; background: ${unsafeCSS(wheelGradient)}; -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - ${colorWellMetrics.ringWidth}px), #000 calc(100% - ${colorWellMetrics.ringWidth}px)); mask: radial-gradient(farthest-side, transparent calc(100% - ${colorWellMetrics.ringWidth}px), #000 calc(100% - ${colorWellMetrics.ringWidth}px)); }
    :host([empty]) .ring { -webkit-mask: none; mask: none; background: radial-gradient(circle closest-side, rgb(231,230,230), rgba(231,230,230,0)), ${unsafeCSS(wheelGradient)}; }
    :host([empty]) .disc { display: none; }
    .disc { position: absolute; inset: ${colorWellMetrics.ringWidth + colorWellMetrics.gap}px; border-radius: 50%; }
    .disc i { position: absolute; inset: 0; border-radius: 50%; background: var(--well, transparent); }
    .disc i.alpha { background-image: linear-gradient(var(--well), var(--well)), repeating-conic-gradient(#c8c8c8 0 25%, #fff 0 50%); background-size: auto, 8px 8px; }
    input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: default; border: 0; padding: 0; }
  `];

  /** The colour as #rrggbb for the native picker. */
  get hex(): string {
    const c = typeof this.selectedColor === 'string' || this.selectedColor === null ? this.selectedColor : this.selectedColor.resolvedColor();
    return toHex(c ?? '#ffffff');
  }

  #pick = (e: Event) => {
    const hex = (e.target as HTMLInputElement).value;
    this.selectedColor = hex;
    this.sendActions('valueChanged', { color: hex });
  };

  protected override willUpdate() { this.toggleAttribute('empty', this.selectedColor === null); }
  protected override render() {
    const well = this.selectedColor === null ? 'transparent' : cssColor(this.selectedColor);
    return html`<span class="ring"></span><span class="disc"><i style="--well:${well}"></i></span>
      <input type="color" .value=${this.hex} aria-label=${this.title || 'Color well'} ?disabled=${!this.effectivelyEnabled} @input=${this.#pick} />`;
  }
}

/** Any CSS colour → #rrggbb (via a 2D canvas when available; hex and rgb() are parsed directly). */
export function toHex(css: string): string {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(css.trim());
  if (m) return m[1].length === 3 ? '#' + [...m[1]].map((c) => c + c).join('').toLowerCase() : css.trim().toLowerCase();
  const rgb = /^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(css.trim());
  if (rgb) return '#' + [rgb[1], rgb[2], rgb[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('');
  if (typeof document !== 'undefined') {
    const ctx = document.createElement('canvas').getContext('2d');
    if (ctx) { ctx.fillStyle = '#000'; ctx.fillStyle = css; return toHex(ctx.fillStyle); }
  }
  return '#000000';
}
define('ui-color-well', UIColorWell);
declare global { interface HTMLElementTagNameMap { 'ui-color-well': UIColorWell } }
