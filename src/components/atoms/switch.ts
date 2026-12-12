/**
 * <ui-switch> — UISwitch (UISwitch.h). 51×31, thumb inset 2, on-tint systemGreen,
 * off-track secondarySystemFill. Tap toggles; drag moves the thumb (thumb widens while
 * pressed, like UIKit). Fires `valueChanged`.
 */
import { html, css, type PropertyValues } from 'lit';
import { UIControl } from '../../foundation/control.js';
import { define } from '../../foundation/view.js';
import { cssColor } from '../../foundation/color.js';
import { transitionCSS } from '../../foundation/timing.js';

export type UISwitchStyle = 'automatic' | 'checkbox' | 'sliding';

export class UISwitch extends UIControl {
  static override properties = {
    ...UIControl.properties,
    isOn: { type: Boolean, attribute: 'on', reflect: true },
    onTintColor: { attribute: 'on-tint-color' },
    thumbTintColor: { attribute: 'thumb-tint-color' },
    preferredStyle: { attribute: 'preferred-style' },
    title: {},
    pressed: { state: true },
  };
  isOn = false;
  onTintColor: string | null = null;
  thumbTintColor: string | null = null;
  preferredStyle: UISwitchStyle = 'automatic';
  /** UISwitch.title (Mac idiom only; ignored on iOS, kept for API parity). */
  override title = '';
  pressed = false;

  /** UISwitch.style (renamed: `style` is the CSS style attribute) — always .sliding on iOS/iPadOS. */
  get switchStyle(): UISwitchStyle { return 'sliding'; }

  /** -[UISwitch setOn:animated:] */
  setOn(on: boolean, _animated = true) { this.isOn = on; }

  protected override get handlesOwnTracking() { return true; }
  protected override get firesPrimaryActionOnTouchUp() { return false; }

  static override styles = [UIControl.baseStyles, css`
    :host { display: inline-block; flex: none; width: var(--ui-m-switch-width); height: var(--ui-m-switch-height); position: relative; touch-action: none; cursor: default; outline: none; }
    .track { position: absolute; inset: 0; border-radius: 6px; transition: background-color 0.25s ease; }
    /* UIKit's thumb shadow never leaves the track (probe switch-on: no halo outside it), so the thumb sits in a track-sized clip */
    .clip { position: absolute; inset: 0; border-radius: 6px; overflow: hidden; }
    .thumb { position: absolute; top: var(--ui-m-switch-thumb-inset); bottom: var(--ui-m-switch-thumb-inset); border-radius: 4px; background: var(--_thumb);
      box-shadow: 0 1px 2px rgba(0,0,0,0.25); }
    /* A touch area past the drawn switch (--ui-switch-touch-outset above and below, 0 by default): an app layer can draw the
       switch shorter than 44 pt (the NeoCloud cards' 63 x 28) and keep a 44 pt target. A press there presses the switch. */
    :host::before { content: ''; position: absolute; inset: calc(-1 * var(--ui-switch-touch-outset, 0px)) 0; }
    :host([disabled]) { opacity: 0.5; }
    :host(:focus-visible) .track { outline: 3px solid var(--ui-focus-ring, color-mix(in srgb, var(--ui-tint) 50%, transparent)); outline-offset: 2px; }
  `];

  constructor() {
    super();
    this.addEventListener('pointerdown', this.onDown);
    this.addEventListener('keydown', (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && this.effectivelyEnabled) { e.preventDefault(); this.toggle(); }
    });
  }

  private toggle() {
    this.isOn = !this.isOn;
    this.sendActions('valueChanged', { isOn: this.isOn });
    this.sendActions('primaryActionTriggered');
  }

  private onDown = (e: PointerEvent) => {
    if (!this.effectivelyEnabled) return;
    const startX = e.clientX;
    const startOn = this.isOn;
    let moved = false;
    this.pressed = true;
    this.isHighlighted = true;
    const w = this.getBoundingClientRect().width;
    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) * (this.traitCollection.isRTL ? -1 : 1);
      if (Math.abs(dx) > 4) moved = true;
      if (moved) {
        const target = dx > w / 4 ? true : dx < -w / 4 ? false : startOn;
        if (target !== this.isOn) this.isOn = target;
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      this.pressed = false;
      this.isHighlighted = false;
      if (!moved) this.toggle();
      else if (this.isOn !== startOn) { this.sendActions('valueChanged', { isOn: this.isOn }); this.sendActions('primaryActionTriggered'); }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.setAttribute('role', 'switch');
    this.setAttribute('aria-checked', String(this.isOn));
  }

  protected override render() {
    // An app layer can give every switch its tracks (fleet-base: the window's tint, and its fill when off).
    const onColor = cssColor(this.onTintColor, 'var(--ui-switch-on-tint, var(--ui-color-system-blue))');
    const thumb = cssColor(this.thumbTintColor, '#FFFFFF');
    // Thumb: 27pt circle; widens by 7pt while pressed (EST — probe captures pressed state). An app layer can draw a wider
    // capsule thumb with --ui-switch-thumb-width (the NeoCloud cards' 37 pt); by default it is as wide as it is tall.
    const d = 'var(--ui-switch-thumb-width, calc(var(--ui-m-switch-height) - 2 * var(--ui-m-switch-thumb-inset)))';
    const width = this.pressed ? `calc(${d} + 7px)` : d;
    const left = this.isOn
      ? `calc(100% - var(--ui-m-switch-thumb-inset) - ${width})`
      : 'var(--ui-m-switch-thumb-inset)';
    const t = transitionCSS('switchToggle', 'left, width');
    return html`<div class="track" part="track" style="background:${this.isOn ? onColor : 'var(--ui-switch-off-tint, var(--ui-color-secondary-system-fill))'}"></div>
      <div class="clip"><div class="thumb" part="thumb" style="--_thumb:${thumb};width:${width};inset-inline-start:${left};transition:${t.replace(/left/g, 'inset-inline-start')}"></div></div>`;
  }
}
define('ui-switch', UISwitch);
declare global { interface HTMLElementTagNameMap { 'ui-switch': UISwitch } }
