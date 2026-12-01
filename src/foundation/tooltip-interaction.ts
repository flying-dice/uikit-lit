/**
 * UIToolTipInteraction: a tooltip bubble shown after the pointer rests over a view.
 * The timing logic (`UIToolTipController`) is DOM-free; `UIToolTipInteraction.attach(el)` binds it to pointer events and
 * draws a bubble. The bubble's look is an approximation (a tool-tip is not snapshot-able) and the delays are estimates:
 * UIToolTipInteraction exposes no delay API (harness/behaviour-constants.json).
 */
export interface UIToolTipConfiguration { toolTip: string }
export interface UIToolTipInteractionDelegate {
  /** Return null to show no tooltip at `point` (view coordinates). */
  toolTipInteraction_configurationAt?(interaction: UIToolTipInteraction, point: { x: number; y: number }): UIToolTipConfiguration | null;
}

export const UIToolTipClock = {
  setTimeout: (fn: () => void, seconds: number): unknown => setTimeout(fn, seconds * 1000),
  clearTimeout: (h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

export class UIToolTipController {
  /** Seconds the pointer must rest before the first tooltip; once one has shown, neighbours show quicker. */
  static restDelay = 1.0;
  static warmDelay = 0.15;
  /** Seconds the "warm" state lasts after a tooltip hides. */
  static warmWindow = 1.0;
  private timer: unknown = null;
  private warmUntil = 0;
  shown: { text: string; x: number; y: number } | null = null;
  constructor(private resolve: (p: { x: number; y: number }) => string | null,
              private show: (text: string, p: { x: number; y: number }) => void,
              private hide: () => void,
              private now: () => number = () => Date.now() / 1000) {}

  /** Pointer moved (or entered) at `p`: restart the rest timer; a visible tooltip hides while the pointer travels. */
  pointerMoved(p: { x: number; y: number }) {
    this.cancelTimer();
    if (this.shown) this.dismiss();
    const delay = this.now() < this.warmUntil ? UIToolTipController.warmDelay : UIToolTipController.restDelay;
    this.timer = UIToolTipClock.setTimeout(() => {
      this.timer = null;
      const text = this.resolve(p);
      if (!text) return;
      this.shown = { text, x: p.x, y: p.y };
      this.show(text, p);
    }, delay);
  }
  pointerExited() { this.cancelTimer(); this.dismiss(); }
  /** Press, scroll or exit: hide immediately. */
  dismiss() {
    this.cancelTimer();
    if (this.shown) { this.shown = null; this.hide(); this.warmUntil = this.now() + UIToolTipController.warmWindow; }
  }
  private cancelTimer() { if (this.timer != null) { UIToolTipClock.clearTimeout(this.timer); this.timer = null; } }
}

export class UIToolTipInteraction {
  delegate: UIToolTipInteractionDelegate | null = null;
  isEnabled = true;
  private controller: UIToolTipController;
  private bubble: HTMLElement | null = null;
  private teardown: (() => void) | null = null;
  private el: HTMLElement | null = null;

  constructor(public defaultToolTip: string | null = null) {
    this.controller = new UIToolTipController(
      p => this.configuration(p)?.toolTip ?? null,
      (text, p) => this.showBubble(text, p),
      () => this.hideBubble());
  }

  configuration(p: { x: number; y: number }): UIToolTipConfiguration | null {
    if (!this.isEnabled) return null;
    if (this.delegate?.toolTipInteraction_configurationAt) return this.delegate.toolTipInteraction_configurationAt(this, p);
    return this.defaultToolTip ? { toolTip: this.defaultToolTip } : null;
  }
  /** Exposed so tests and the simulator can drive pointer rest directly. */
  get logic() { return this.controller; }

  /** `view.addInteraction(_:)`. */
  attach(el: HTMLElement) {
    this.detach(); this.el = el;
    const local = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const move = (e: PointerEvent) => { if (e.pointerType !== 'touch') this.controller.pointerMoved(local(e)); };
    const leave = () => this.controller.pointerExited();
    const down = () => this.controller.dismiss();
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave); el.addEventListener('pointerdown', down);
    this.teardown = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); el.removeEventListener('pointerdown', down); };
  }
  detach() { this.teardown?.(); this.teardown = null; this.controller.pointerExited(); this.el = null; }

  private showBubble(text: string, p: { x: number; y: number }) {
    if (!this.el || typeof document === 'undefined') return;
    const r = this.el.getBoundingClientRect();
    const dark = typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
    const b = document.createElement('div');
    b.setAttribute('role', 'tooltip');
    b.textContent = text;
    Object.assign(b.style, {
      position: 'fixed', left: `${r.left + p.x + 12}px`, top: `${r.top + p.y + 22}px`, zIndex: '2147483647', pointerEvents: 'none',
      padding: '6px 10px', borderRadius: '8px', font: '13px/16px -apple-system, system-ui, sans-serif', maxWidth: '260px',
      background: dark ? 'rgba(58,58,60,0.96)' : 'rgba(255,255,255,0.96)', color: dark ? '#fff' : '#000',
      boxShadow: '0 2px 12px rgba(0,0,0,0.25)',
    } satisfies Partial<CSSStyleDeclaration>);
    document.body.appendChild(b); this.bubble = b;
  }
  private hideBubble() { this.bubble?.remove(); this.bubble = null; }
}
