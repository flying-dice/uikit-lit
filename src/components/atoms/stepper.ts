/**
 * <ui-stepper> — UIStepper (UIStepper.h): value, minimumValue, maximumValue, stepValue,
 * isContinuous, autorepeat, wraps. 94×32 tertiarySystemFill capsule-ish rect with a
 * vertical divider. Fires `valueChanged`.
 */
import { html, css, type PropertyValues } from 'lit';
import { UIControl } from '../../foundation/control.js';
import { define } from '../../foundation/view.js';
import '../../foundation/shape.js';
import { metric } from '../../tokens/metrics.js';
import './image-view.js';

export class UIStepper extends UIControl {
  static override properties = {
    ...UIControl.properties,
    value: { type: Number },
    minimumValue: { type: Number, attribute: 'minimum-value' },
    maximumValue: { type: Number, attribute: 'maximum-value' },
    stepValue: { type: Number, attribute: 'step-value' },
    isContinuous: { type: Boolean, attribute: 'is-continuous', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    autorepeat: { type: Boolean, converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    wraps: { type: Boolean },
    pressedSide: { state: true },
  };
  value = 0;
  minimumValue = 0;
  maximumValue = 100;
  stepValue = 1;
  isContinuous = true;
  autorepeat = true;
  wraps = false;
  pressedSide: 'minus' | 'plus' | null = null;

  protected override get handlesOwnTracking() { return true; }

  static override styles = [UIControl.baseStyles, css`
    :host { display: inline-flex; flex: none; width: var(--ui-m-stepper-width); height: var(--ui-m-stepper-height); position: relative; user-select: none; -webkit-user-select: none; }
    button { all: unset; flex: 1; display: flex; align-items: center; justify-content: center; position: relative; z-index: 1; }
    button[disabled] { opacity: 0.3; }
    .hl { position: absolute; inset: 0; background: var(--ui-color-tertiary-system-fill); }
    .divider { width: 1px; align-self: center; height: 16px; background: var(--ui-color-opaque-separator); position: relative; z-index: 1; }
  `];

  private step(dir: 1 | -1) {
    let v = this.value + dir * this.stepValue;
    if (v > this.maximumValue) v = this.wraps ? this.minimumValue : this.maximumValue;
    if (v < this.minimumValue) v = this.wraps ? this.maximumValue : this.minimumValue;
    if (v !== this.value) { this.value = v; this.sendActions('valueChanged', { value: v }); }
  }

  private press(side: 'minus' | 'plus') {
    if (!this.effectivelyEnabled) return;
    this.pressedSide = side;
    const dir = side === 'plus' ? 1 : -1;
    this.step(dir);
    let timer: ReturnType<typeof setTimeout> | undefined;
    // UIStepper autorepeat: 0.5 s initial delay, then accelerating repeats (EST timings).
    if (this.autorepeat) {
      let interval = 200;
      const tick = () => { this.step(dir); interval = Math.max(50, interval * 0.85); timer = setTimeout(tick, interval); };
      timer = setTimeout(tick, 500);
    }
    const up = () => { clearTimeout(timer); this.pressedSide = null; window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  protected override updated(changed: PropertyValues) { super.updated(changed); this.setAttribute('role', 'group'); }

  protected override render() {
    const atMin = !this.wraps && this.value <= this.minimumValue;
    const atMax = !this.wraps && this.value >= this.maximumValue;
    // probe: the stepper's plus / minus image views have no symbol weight (regular, 17 pt boxes 18 × 16 / 18 × 3.5)
    const glyph = (name: string) => html`<ui-image-view image=${name} point-size="17" symbol-weight="regular" tint-color="label"></ui-image-view>`;
    return html`<ui-shape part="background" .radius=${metric('stepperCornerRadius', this.traitCollection.metricIdiom)} fill="var(--ui-color-tertiary-system-fill)"></ui-shape>
      <button part="decrement" aria-label="Decrement" ?disabled=${atMin || !this.effectivelyEnabled} @pointerdown=${() => this.press('minus')}>
        ${this.pressedSide === 'minus' ? html`<ui-shape radius="8" corners="9" fill="var(--ui-color-tertiary-system-fill)"></ui-shape>` : null}${glyph('minus')}</button>
      <span class="divider"></span>
      <button part="increment" aria-label="Increment" ?disabled=${atMax || !this.effectivelyEnabled} @pointerdown=${() => this.press('plus')}>
        ${this.pressedSide === 'plus' ? html`<ui-shape radius="8" corners="6" fill="var(--ui-color-tertiary-system-fill)"></ui-shape>` : null}${glyph('plus')}</button>`;
  }
}
define('ui-stepper', UIStepper);
declare global { interface HTMLElementTagNameMap { 'ui-stepper': UIStepper } }
