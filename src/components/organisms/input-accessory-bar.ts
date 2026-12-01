/**
 * <ui-input-accessory-bar> — an inputAccessoryView (UIResponder.inputAccessoryView) as a formatting bar: a UIToolbar docked
 * to the bottom of the window, above where the keyboard would sit. The kit has no functional keyboard, so the bar rests at the
 * window's bottom edge (UIKit's hardware-keyboard layout) and shows while its `responder`
 * (UIResponderInputAccessory, src/foundation/input-assistant.ts) is first responder. Slot <ui-bar-button-item>s.
 * Visuals are the toolbar's, measured against UIKit's inputAccessoryView fixture (input-accessory-bar).
 */
import { html, css } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import type { UIResponderInputAccessory } from '../../foundation/input-assistant.js';
import './toolbar.js';

export class UIInputAccessoryBar extends UIView {
  static override properties = { ...UIView.properties, active: { type: Boolean, reflect: true } };
  /** Shown whenever true; with a `responder`, whenever it is first responder. */
  active = true;
  #responder: UIResponderInputAccessory | null = null;
  get responder() { return this.#responder; }
  set responder(r: UIResponderInputAccessory | null) { this.#responder = r; this.requestUpdate(); }
  get isShown() { return this.#responder ? this.#responder.isFirstResponder : this.active; }

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: absolute; left: 0; right: 0; bottom: 0; z-index: 20; }
    :host([hidden]) { display: none; }
    /* An accessory view sits at the screen's edge: the 44 pt bar itself, not padded by the home indicator. */
    ui-toolbar { display: block; }
    /* probe (input-accessory-bar): image items sit 26.7 pt apart centre to centre, closer than a navigation toolbar's. */
    ::slotted(ui-bar-button-item[image-only]) { margin-inline-end: -6.6px; }
  `];

  protected override render() {
    this.toggleAttribute('hidden', !this.isShown);
    return html`<ui-toolbar bar-position="bottom" style="--ui-safe-area-bottom:0px"><slot></slot></ui-toolbar>`;
  }
}
define('ui-input-accessory-bar', UIInputAccessoryBar);
declare global { interface HTMLElementTagNameMap { 'ui-input-accessory-bar': UIInputAccessoryBar } }
