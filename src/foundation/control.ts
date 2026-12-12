/**
 * UIControl (UIControl.h): enabled / selected / highlighted state machine and the
 * UIControl.Event vocabulary, dispatched as DOM events with the Swift case names:
 *   touchDown, touchUpInside, touchUpOutside, touchCancel, valueChanged,
 *   primaryActionTriggered, menuActionTriggered, editingDidBegin, editingChanged,
 *   editingDidEnd, editingDidEndOnExit
 */
import type { PropertyValues } from 'lit';
import { UIView } from './view.js';
import { UIMenuAction, type UIAction } from './menu.js';

export type UIControlEvent =
  | 'touchDown' | 'touchDownRepeat' | 'touchDragInside' | 'touchDragOutside' | 'touchDragEnter' | 'touchDragExit'
  | 'touchUpInside' | 'touchUpOutside' | 'touchCancel' | 'valueChanged' | 'primaryActionTriggered'
  | 'menuActionTriggered' | 'editingDidBegin' | 'editingChanged' | 'editingDidEnd' | 'editingDidEndOnExit';

export type UIControlContentHorizontalAlignment = 'center' | 'left' | 'right' | 'fill' | 'leading' | 'trailing';
export type UIControlContentVerticalAlignment = 'center' | 'top' | 'bottom' | 'fill';

/** UIControl.primaryAction (and UIBarButtonItem.primaryAction): a UIAction, as in UIKit, so `performWithSender` is there. */
export type UIControlPrimaryAction = UIAction;

export class UIControl extends UIView {
  static override properties = {
    ...UIView.properties,
    isEnabled: { type: Boolean, attribute: 'is-enabled', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    disabled: { type: Boolean, reflect: true },
    isSelected: { type: Boolean, attribute: 'selected', reflect: true },
    isHighlighted: { type: Boolean, attribute: 'highlighted', reflect: true },
    contentHorizontalAlignment: { attribute: 'content-horizontal-alignment' },
    contentVerticalAlignment: { attribute: 'content-vertical-alignment' },
    primaryAction: { attribute: false },
  };

  isEnabled = true;
  /** HTML convenience: `disabled` ⇔ !isEnabled */
  disabled = false;
  isSelected = false;
  isHighlighted = false;
  contentHorizontalAlignment: UIControlContentHorizontalAlignment = 'center';
  contentVerticalAlignment: UIControlContentVerticalAlignment = 'center';
  primaryAction: UIControlPrimaryAction | null = null;

  /** UIControl.State bits */
  get state(): { normal: boolean; highlighted: boolean; disabled: boolean; selected: boolean } {
    const disabled = !this.isEnabled || this.disabled;
    return { normal: !disabled && !this.isHighlighted && !this.isSelected, highlighted: this.isHighlighted, disabled, selected: this.isSelected };
  }
  get effectivelyEnabled() { return this.isEnabled && !this.disabled; }

  private _tracking = false;
  private _inside = false;

  constructor() {
    super();
    this.addEventListener('pointerdown', this._onDown);
    this.addEventListener('keydown', this._onKey);
  }

  // ── Target–action (UIControl.h) ──
  #targets: { target: object | null; action: ((sender: never) => void) | UIAction; event: UIControlEvent; listener: EventListener }[] = [];

  /**
   * addTarget(_:action:for:) — `action` (Swift's #selector) is called with the target as `this` and the control as
   * its argument: `textField.addTarget(this, { action: this.nameChanged, for: 'editingChanged' })`.
   */
  addTarget<T extends object | null>(target: T, options: { action: (this: T, sender: never) => void; for: UIControlEvent }) {
    const action = options.action;
    const listener = () => action.call(target, this as never);
    this.#targets.push({ target, action: action as (sender: never) => void, event: options.for, listener });
    this.addEventListener(options.for, listener);
  }
  /** removeTarget(_:action:for:) — null target or action matches all; 'allEvents' matches every event. */
  removeTarget(target: object | null, options: { action: ((sender: never) => void) | null; for: UIControlEvent | 'allEvents' }) {
    this.#targets = this.#targets.filter((t) => {
      if (t.action instanceof UIMenuAction) return true;
      const match = (target === null || t.target === target) && (options.action === null || t.action === options.action) && (options.for === 'allEvents' || t.event === options.for);
      if (match) this.removeEventListener(t.event, t.listener);
      return !match;
    });
  }
  /** addAction(_:for:) — a UIAction run when the event fires. */
  addAction(action: UIAction, options: { for: UIControlEvent }) {
    const listener = () => action.handler?.(action);
    this.#targets.push({ target: null, action, event: options.for, listener });
    this.addEventListener(options.for, listener);
  }
  /** removeAction(_:for:) */
  removeAction(action: UIAction, options: { for: UIControlEvent | 'allEvents' }) {
    this.#targets = this.#targets.filter((t) => {
      const match = t.action === action && (options.for === 'allEvents' || t.event === options.for);
      if (match) this.removeEventListener(t.event, t.listener);
      return !match;
    });
  }

  /** -[UIControl sendActionsForControlEvents:] */
  sendActions(event: UIControlEvent, detail: unknown = undefined) {
    this.dispatchEvent(new CustomEvent(event, { bubbles: true, composed: true, detail }));
    if (event === 'primaryActionTriggered' && this.primaryAction?.handler) (this.primaryAction.handler as (a: unknown) => void)(this.primaryAction);
  }

  /** Whether touchUpInside should also fire primaryActionTriggered (buttons yes, value controls no). */
  protected get firesPrimaryActionOnTouchUp() { return true; }

  /** Subclasses that track drags (UISlider, UISwitch) take over pointer handling. */
  protected get handlesOwnTracking() { return false; }

  private _onDown = (e: PointerEvent) => {
    if (!this.effectivelyEnabled || this.handlesOwnTracking || e.button !== 0) return;
    this._tracking = true;
    this._inside = true;
    this.isHighlighted = true;
    this.sendActions('touchDown');
    const move = (ev: PointerEvent) => {
      const r = this.getBoundingClientRect();
      // UIKit keeps a ~70pt slop around controls before treating the touch as outside.
      const slop = 70;
      const inside = ev.clientX >= r.left - slop && ev.clientX <= r.right + slop && ev.clientY >= r.top - slop && ev.clientY <= r.bottom + slop;
      if (inside !== this._inside) {
        this._inside = inside;
        this.isHighlighted = inside;
        this.sendActions(inside ? 'touchDragEnter' : 'touchDragExit');
      }
    };
    const up = (ev?: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      if (!this._tracking) return;
      this._tracking = false;
      this.isHighlighted = false;
      if (this._inside) {
        this.sendActions('touchUpInside');
        if (this.firesPrimaryActionOnTouchUp) {
          this.sendActions('primaryActionTriggered');
          if (ev) this.swallowGhostClick(ev.clientX, ev.clientY);
        }
      } else this.sendActions('touchUpOutside');
    };
    const cancel = () => { this._tracking = false; this.isHighlighted = false; this.sendActions('touchCancel'); up(); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  };

  /**
   * The browser delivers a click after pointerup. When the primary action opened something under the pointer (a sheet,
   * a pane, a menu), that click would land on the new content. Swallow only that click: the next one, promptly, at the
   * pointer-up's position and outside this control. Any other click (elsewhere, or later) goes through and disarms it.
   */
  private swallowGhostClick(x: number, y: number) {
    const swallow = (ev: MouseEvent) => {
      window.removeEventListener('click', swallow, { capture: true });
      if (ev.composedPath().includes(this)) return;
      if (Math.abs(ev.clientX - x) > 8 || Math.abs(ev.clientY - y) > 8) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
    };
    window.addEventListener('click', swallow, { capture: true });
    setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 400);
  }

  private _onKey = (e: KeyboardEvent) => {
    if (!this.effectivelyEnabled || this.handlesOwnTracking) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.sendActions('touchUpInside');
      if (this.firesPrimaryActionOnTouchUp) this.sendActions('primaryActionTriggered');
    }
  };

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    if (changed.has('isEnabled') || changed.has('disabled')) {
      // aria-disabled takes "true" (an empty value means false to assistive technology).
      if (this.effectivelyEnabled) this.removeAttribute('aria-disabled'); else this.setAttribute('aria-disabled', 'true');
      if (!this.hostIsTabStop) this.removeAttribute('tabindex');
      else if (!this.hasAttribute('tabindex') || changed.has('disabled') || changed.has('isEnabled')) this.tabIndex = this.effectivelyEnabled ? 0 : -1;
    }
  }
  /** Whether the control itself is a Tab stop. A control whose parts take focus (a segmented control's segments) is not. */
  protected get hostIsTabStop(): boolean { return true; }
}
