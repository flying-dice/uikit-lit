/**
 * <ui-slider> — UISlider (UISlider.h): value, minimumValue, maximumValue, isContinuous,
 * minimumTrackTintColor (tint), maximumTrackTintColor (systemFill), thumbTintColor (white),
 * minimumValueImage / maximumValueImage. Fires `valueChanged`.
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIControl } from '../../foundation/control.js';
import { define } from '../../foundation/view.js';
import { cssColor } from '../../foundation/color.js';
import './image-view.js';

export class UISlider extends UIControl {
  static override properties = {
    ...UIControl.properties,
    value: { type: Number },
    minimumValue: { type: Number, attribute: 'minimum-value' },
    maximumValue: { type: Number, attribute: 'maximum-value' },
    isContinuous: { type: Boolean, attribute: 'is-continuous', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    minimumTrackTintColor: { attribute: 'minimum-track-tint-color' },
    maximumTrackTintColor: { attribute: 'maximum-track-tint-color' },
    thumbTintColor: { attribute: 'thumb-tint-color' },
    minimumValueImage: { attribute: 'minimum-value-image' },
    maximumValueImage: { attribute: 'maximum-value-image' },
  };
  value = 0;
  minimumValue = 0;
  maximumValue = 1;
  isContinuous = true;
  minimumTrackTintColor: string | null = null;
  maximumTrackTintColor: string | null = null;
  thumbTintColor: string | null = null;
  minimumValueImage: string | null = null;
  maximumValueImage: string | null = null;

  protected override get handlesOwnTracking() { return true; }
  protected override get firesPrimaryActionOnTouchUp() { return false; }

  /** -[UISlider setValue:animated:] */
  setValue(v: number, _animated = false) { this.value = this.clamp(v); }
  private clamp(v: number) { return Math.min(this.maximumValue, Math.max(this.minimumValue, v)); }
  private get fraction() { const span = this.maximumValue - this.minimumValue; return span ? (this.clamp(this.value) - this.minimumValue) / span : 0; }

  static override styles = [UIControl.baseStyles, css`
    :host { display: flex; align-items: center; gap: 12px; height: var(--ui-m-slider-height); min-width: 60px; touch-action: none; outline: none; }
    .track-area { position: relative; flex: 1; height: 100%; }
    .track { position: absolute; left: 3px; right: 3px; top: 50%; height: var(--ui-m-slider-track-height); transform: translateY(-50%); border-radius: 999px; overflow: hidden; }
    .min { position: absolute; top: 0; bottom: 0; inset-inline-start: 0; }
    .thumb { position: absolute; top: 50%; width: calc(var(--ui-m-slider-thumb-size) - 4px); height: calc(var(--ui-m-slider-thumb-size) - 4px); border-radius: 50%;
      transform: translate(-50%, -50%); box-shadow: 0 0.5px 4px rgba(0,0,0,0.12), 0 6px 13px rgba(0,0,0,0.12), 0 0 0 0.5px rgba(0,0,0,0.04); }
    :host([dir=rtl]) .thumb, :host(:dir(rtl)) .thumb { transform: translate(50%, -50%); }
    :host([disabled]) { opacity: 0.5; }
    ui-image-view { color: var(--ui-color-secondary-label); }
  `];

  constructor() {
    super();
    this.addEventListener('pointerdown', this.onDown);
    this.addEventListener('keydown', (e) => {
      const step = (this.maximumValue - this.minimumValue) / 10;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { this.value = this.clamp(this.value + step); this.sendActions('valueChanged', { value: this.value }); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { this.value = this.clamp(this.value - step); this.sendActions('valueChanged', { value: this.value }); }
    });
  }

  private onDown = (e: PointerEvent) => {
    if (!this.effectivelyEnabled) return;
    const area = this.renderRoot.querySelector('.track-area') as HTMLElement;
    const rect = area.getBoundingClientRect();
    const thumbSize = parseFloat(getComputedStyle(this).getPropertyValue('--ui-m-slider-thumb-size')) || 31;
    const rtl = getComputedStyle(this).direction === 'rtl';
    const setFrom = (x: number) => {
      let f = (x - rect.left - thumbSize / 2) / (rect.width - thumbSize);
      if (rtl) f = 1 - f;
      const v = this.clamp(this.minimumValue + f * (this.maximumValue - this.minimumValue));
      if (v !== this.value) { this.value = v; if (this.isContinuous) this.sendActions('valueChanged', { value: v }); }
    };
    this.isHighlighted = true;
    this.sendActions('touchDown');
    setFrom(e.clientX);
    const move = (ev: PointerEvent) => setFrom(ev.clientX);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      this.isHighlighted = false;
      if (!this.isContinuous) this.sendActions('valueChanged', { value: this.value });
      this.sendActions('touchUpInside');
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.setAttribute('role', 'slider');
    this.setAttribute('aria-valuemin', String(this.minimumValue));
    this.setAttribute('aria-valuemax', String(this.maximumValue));
    this.setAttribute('aria-valuenow', String(this.value));
  }

  protected override render() {
    const f = this.fraction;
    const thumbPos = `calc(var(--ui-m-slider-thumb-size) / 2 + (100% - var(--ui-m-slider-thumb-size)) * ${f})`;
    const minWidth = `calc(${thumbPos} - 3px)`;
    return html`
      ${this.minimumValueImage ? html`<ui-image-view .image=${this.minimumValueImage} tint-color="secondaryLabel"></ui-image-view>` : nothing}
      <div class="track-area">
        <div class="track" part="track" style="background:${cssColor(this.maximumTrackTintColor, 'var(--ui-color-system-fill)')}">
          <div class="min" part="minimum-track" style="width:${minWidth};background:${cssColor(this.minimumTrackTintColor, 'var(--ui-tint)')}"></div>
        </div>
        <div class="thumb" part="thumb" style="inset-inline-start:${thumbPos};background:${cssColor(this.thumbTintColor, '#FFFFFF')}"></div>
      </div>
      ${this.maximumValueImage ? html`<ui-image-view .image=${this.maximumValueImage} tint-color="secondaryLabel"></ui-image-view>` : nothing}`;
  }
}
define('ui-slider', UISlider);
declare global { interface HTMLElementTagNameMap { 'ui-slider': UISlider } }
