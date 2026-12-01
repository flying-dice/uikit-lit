/**
 * UIGestureRecognizer and its concrete subclasses over Pointer Events.
 *
 * The recognizers are pure state machines fed with `TouchPoint`s, so they run (and are tested) without a DOM:
 * `UIGestureHost` plays the part of UIKit's gesture arbitration for one view, and `addGestureRecognizer(element, g)` binds a
 * host to a DOM element's pointer events. Thresholds follow UIKit's documented defaults where UIKit documents them
 * (long press 0.5 s / 10 pt, tap slop 10 pt, screen edge 20 pt); the rest (pan slop, pinch / rotation begin thresholds, swipe
 * distance and velocity) are measured approximations and are marked as such.
 */

/** UIGestureRecognizer.State. `recognized` is UIKit's alias of `ended`. */
export type UIGestureRecognizerState = 'possible' | 'began' | 'changed' | 'ended' | 'cancelled' | 'failed';
export const UIGestureRecognizerStateRecognized: UIGestureRecognizerState = 'ended';

export interface UIPoint { x: number; y: number }
/** One finger / pointer, in the host view's coordinate space, with a timestamp in seconds. */
export interface TouchPoint { id: number; x: number; y: number; timestamp: number; pointerType?: string }
export interface GestureView { bounds: { width: number; height: number } }

export interface UIGestureRecognizerDelegate {
  gestureRecognizerShouldBegin?(g: UIGestureRecognizer): boolean;
  gestureRecognizer_shouldReceive?(g: UIGestureRecognizer, touch: TouchPoint): boolean;
  gestureRecognizer_shouldRecognizeSimultaneouslyWith?(g: UIGestureRecognizer, other: UIGestureRecognizer): boolean;
  gestureRecognizer_shouldRequireFailureOf?(g: UIGestureRecognizer, other: UIGestureRecognizer): boolean;
  gestureRecognizer_shouldBeRequiredToFailBy?(g: UIGestureRecognizer, other: UIGestureRecognizer): boolean;
}

/** Replaceable timer source so tests can drive time. */
export const UIGestureClock = {
  setTimeout: (fn: () => void, seconds: number): unknown => setTimeout(fn, seconds * 1000),
  clearTimeout: (h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

const dist = (a: UIPoint, b: UIPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const centroid = (ts: TouchPoint[]): UIPoint => ({
  x: ts.reduce((s, t) => s + t.x, 0) / (ts.length || 1),
  y: ts.reduce((s, t) => s + t.y, 0) / (ts.length || 1),
});

/** Rolling samples of a scalar / point for velocity (UIKit reports points per second). */
class Sampler {
  private s: { t: number; v: number[] }[] = [];
  static window = 0.1;
  add(t: number, ...v: number[]) { this.s.push({ t, v }); while (this.s.length > 2 && t - this.s[0].t > 0.25) this.s.shift(); }
  velocity(n = 1): number[] {
    if (this.s.length < 2) return new Array(n).fill(0);
    const last = this.s[this.s.length - 1];
    let first = this.s[0];
    for (const x of this.s) if (last.t - x.t <= Sampler.window) { first = x; break; }
    const dt = last.t - first.t;
    if (dt <= 0) return new Array(n).fill(0);
    return last.v.map((v, i) => (v - first.v[i]) / dt);
  }
  clear() { this.s = []; }
}

export class UIGestureRecognizer {
  state: UIGestureRecognizerState = 'possible';
  isEnabled = true;
  view: GestureView | null = null;
  delegate: UIGestureRecognizerDelegate | null = null;
  cancelsTouchesInView = true;
  delaysTouchesBegan = false;
  delaysTouchesEnded = true;
  /** Names the states passed through since the interaction began, for tests and the simulator. */
  history: UIGestureRecognizerState[] = [];
  /** Inline `touch-action` the DOM binding applies so the browser does not scroll / zoom under this gesture. */
  readonly wantsTouchActionNone: boolean = false;
  /** Touch-driven recognizers receive pointer touches; hover recognizers receive pointer movement instead. */
  readonly isHover: boolean = false;

  /** @internal set by UIGestureHost */ host: UIGestureHost | null = null;
  private targets: ((g: this) => void)[] = [];
  private requirements: UIGestureRecognizer[] = [];
  private dependents: UIGestureRecognizer[] = [];
  private held: 'began' | 'ended' | null = null;
  protected touches: TouchPoint[] = [];
  protected lastLocation: UIPoint = { x: 0, y: 0 };

  constructor(handler?: (g: any) => void) { if (handler) this.addTarget(handler); }

  get isContinuous() { return true; }
  addTarget(handler: (g: this) => void) { this.targets.push(handler); }
  removeTarget(handler?: (g: this) => void) { this.targets = handler ? this.targets.filter(t => t !== handler) : []; }
  get numberOfTouches() { return this.touches.length; }

  /** `require(toFail:)`: this recognizer waits until `other` fails. */
  require(toFail: UIGestureRecognizer) {
    if (!this.requirements.includes(toFail)) { this.requirements.push(toFail); toFail.dependents.push(this); }
  }

  location(): UIPoint { return this.touches.length ? centroid(this.touches) : { ...this.lastLocation }; }
  location_ofTouch(i: number): UIPoint { const t = this.touches[i]; return t ? { x: t.x, y: t.y } : { ...this.lastLocation }; }

  /** Subclass hooks. `touches` already holds every active touch. */
  touchesBegan(_changed: TouchPoint[], _t: number) {}
  touchesMoved(_changed: TouchPoint[], _t: number) {}
  touchesEnded(_changed: TouchPoint[], _t: number) {}
  touchesCancelled(_changed: TouchPoint[], _t: number) { if (this.state === 'began' || this.state === 'changed') this.cancel(); else if (this.state === 'possible') this.fail(); }
  /** Subclass reset of its own data. */
  protected didReset() {}

  /** @internal */ _begin(changed: TouchPoint[], t: number) {
    if (this.state === 'possible' && this.history.length && this.history[this.history.length - 1] !== 'possible') this.history = [];
    this.touches = this.host!.touchList();
    this.touchesBegan(changed, t);
    this.remember();
  }
  /** @internal */ _move(changed: TouchPoint[], t: number) { this.touches = this.host!.touchList(); this.touchesMoved(changed, t); this.remember(); }
  /** @internal */ _end(changed: TouchPoint[], t: number) { this.remember(); this.touches = this.host!.touchList(); this.touchesEnded(changed, t); }
  /** @internal */ _cancel(changed: TouchPoint[], t: number) { this.touches = this.host!.touchList(); this.touchesCancelled(changed, t); }
  private remember() { if (this.touches.length) this.lastLocation = centroid(this.touches); }

  // ── State transitions (call from subclasses) ──────────────────────────────────────────────────────────────────────
  /** Continuous gestures: possible → began. */
  protected begin() { this.attempt('began'); }
  /** Discrete gestures: possible → ended (recognized). */
  protected recognize() { this.attempt('ended'); }
  protected update() { if (this.state === 'began' || this.state === 'changed') this.commit('changed'); }
  protected end() { if (this.state === 'began' || this.state === 'changed') this.commit('ended'); }
  protected cancel() { if (this.state === 'began' || this.state === 'changed') this.commit('cancelled'); }
  protected fail() { if (this.state === 'possible') { this.held = null; this.commit('failed'); } }

  private attempt(next: 'began' | 'ended') {
    if (this.state !== 'possible') return;
    if (this.delegate?.gestureRecognizerShouldBegin && !this.delegate.gestureRecognizerShouldBegin(this)) return this.fail();
    const active = this.requirements.filter(r => r.isEnabled);
    if (active.some(r => r.state === 'began' || r.state === 'changed' || r.state === 'ended')) return this.fail();
    if (active.some(r => r.state === 'possible')) { this.held = next; return; }
    this.held = null;
    this.commit(next);
  }

  private commit(next: UIGestureRecognizerState) {
    const prev = this.state;
    this.state = next;
    this.history.push(next);
    if ((next === 'began' || (next === 'ended' && prev === 'possible')) && !this.isHover) this.host?._recognized(this);
    for (const h of this.targets) h(this);
    if (next === 'failed' || next === 'ended' || next === 'cancelled') for (const d of this.dependents) d._requirementResolved(this);
  }
  /** @internal */ _requirementResolved(r: UIGestureRecognizer) {
    if (this.state !== 'possible') return;
    if (r.state === 'failed') { if (this.held && !this.requirements.some(q => q.isEnabled && q.state === 'possible')) { const h = this.held; this.held = null; this.attempt(h); } }
    else if (this.held || r.state !== 'cancelled') this.fail();
  }
  /** @internal host forces a state without arbitration (simultaneous-recognition failures). */
  _forceFail() { if (this.state === 'possible') { this.held = null; this.commit('failed'); } else if (this.state === 'began' || this.state === 'changed') this.commit('cancelled'); }

  /** @internal */ get _isTerminal() { return this.state === 'ended' || this.state === 'cancelled' || this.state === 'failed'; }
  /** @internal */ _reset() { this.state = 'possible'; this.held = null; this.touches = []; this.didReset(); }
}

// ── Tap ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
export class UITapGestureRecognizer extends UIGestureRecognizer {
  numberOfTapsRequired = 1;
  numberOfTouchesRequired = 1;
  /** Finger travel (pt) before a tap fails. */
  static allowableMovement = 10;
  /** Seconds allowed between taps of a multi-tap, and distance between them (approximation of UIKit's multi-tap slop). */
  static maximumInterval = 0.35;
  static maximumTapSeparation = 45;
  override get isContinuous() { return false; }
  private start = new Map<number, UIPoint>();
  private taps = 0;
  private maxTouches = 0;
  private lastTapAt: UIPoint | null = null;
  private timer: unknown = null;

  override touchesBegan(changed: TouchPoint[]) {
    this.clearTimer();
    for (const c of changed) this.start.set(c.id, { x: c.x, y: c.y });
    this.maxTouches = Math.max(this.maxTouches, this.touches.length);
    if (this.maxTouches > this.numberOfTouchesRequired) return this.fail();
    if (this.taps > 0 && this.lastTapAt && dist(this.lastTapAt, centroid(this.touches)) > UITapGestureRecognizer.maximumTapSeparation) this.fail();
  }
  override touchesMoved(changed: TouchPoint[]) {
    for (const c of changed) { const s = this.start.get(c.id); if (s && dist(s, c) > UITapGestureRecognizer.allowableMovement) return this.fail(); }
  }
  override touchesEnded() {
    if (this.touches.length) return;
    if (this.maxTouches !== this.numberOfTouchesRequired) return this.fail();
    this.taps++;
    this.lastTapAt = this.lastLocation;
    this.maxTouches = 0; this.start.clear();
    if (this.taps >= this.numberOfTapsRequired) return this.recognize();
    this.timer = UIGestureClock.setTimeout(() => { this.timer = null; this.fail(); this.host?._settle(); }, UITapGestureRecognizer.maximumInterval);
  }
  private clearTimer() { if (this.timer != null) { UIGestureClock.clearTimeout(this.timer); this.timer = null; } }
  protected override didReset() { this.clearTimer(); this.taps = 0; this.maxTouches = 0; this.start.clear(); this.lastTapAt = null; }
}

// ── Long press ────────────────────────────────────────────────────────────────────────────────────────────────────────
export class UILongPressGestureRecognizer extends UIGestureRecognizer {
  minimumPressDuration = 0.5;
  allowableMovement = 10;
  numberOfTouchesRequired = 1;
  numberOfTapsRequired = 0;
  private origin: UIPoint | null = null;
  private timer: unknown = null;
  private taps = 0;
  private armed = false;

  override touchesBegan(changed: TouchPoint[]) {
    if (this.state !== 'possible') return;
    if (this.touches.length > this.numberOfTouchesRequired) { this.clearTimer(); return this.fail(); }
    if (this.touches.length < this.numberOfTouchesRequired) return;
    if (!this.origin) this.origin = centroid(this.touches);
    if (this.numberOfTapsRequired > 0 && this.taps < this.numberOfTapsRequired) { this.armed = false; return; }
    this.armed = true;
    this.clearTimer();
    this.timer = UIGestureClock.setTimeout(() => { this.timer = null; this.begin(); this.host?._settle(); }, this.minimumPressDuration);
    void changed;
  }
  override touchesMoved() {
    if (this.state === 'possible') {
      if (this.origin && this.touches.length && dist(this.origin, centroid(this.touches)) > this.allowableMovement) { this.clearTimer(); this.fail(); }
    } else this.update();
  }
  override touchesEnded() {
    if (this.touches.length >= this.numberOfTouchesRequired) return;
    this.clearTimer();
    if (this.state === 'began' || this.state === 'changed') return this.end();
    if (this.numberOfTapsRequired > 0 && !this.armed && this.touches.length === 0) { this.taps++; this.origin = null; return; }
    this.fail();
  }
  override touchesCancelled(c: TouchPoint[], t: number) { this.clearTimer(); super.touchesCancelled(c, t); }
  private clearTimer() { if (this.timer != null) { UIGestureClock.clearTimeout(this.timer); this.timer = null; } }
  protected override didReset() { this.clearTimer(); this.origin = null; this.taps = 0; this.armed = false; }
}

// ── Pan ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
export class UIPanGestureRecognizer extends UIGestureRecognizer {
  override readonly wantsTouchActionNone: boolean = true;
  minimumNumberOfTouches = 1;
  maximumNumberOfTouches = Number.MAX_SAFE_INTEGER;
  /** Travel before a pan begins (approximation of UIKit's pan slop). */
  static slop = 10;
  protected startPoint: UIPoint | null = null;
  protected offset: UIPoint = { x: 0, y: 0 };
  protected sampler = new Sampler();
  protected current: UIPoint = { x: 0, y: 0 };

  translation(_in?: unknown): UIPoint {
    if (!this.startPoint) return { x: this.offset.x, y: this.offset.y };
    return { x: this.current.x - this.startPoint.x + this.offset.x, y: this.current.y - this.startPoint.y + this.offset.y };
  }
  setTranslation(p: UIPoint, _in?: unknown) {
    const raw = this.startPoint ? { x: this.current.x - this.startPoint.x, y: this.current.y - this.startPoint.y } : { x: 0, y: 0 };
    this.offset = { x: p.x - raw.x, y: p.y - raw.y };
  }
  /** Points per second. */
  velocity(_in?: unknown): UIPoint { const [x, y] = this.sampler.velocity(2); return { x, y }; }

  protected eligible() { return this.touches.length >= this.minimumNumberOfTouches && this.touches.length <= this.maximumNumberOfTouches; }

  override touchesBegan(_c: TouchPoint[], t: number) {
    if (this.state !== 'possible') {
      // A finger count change mid-pan re-anchors translation so it does not jump.
      this.reanchor(t);
      return;
    }
    if (this.touches.length > this.maximumNumberOfTouches) return this.fail();
    if (this.eligible()) this.anchor(t);
  }
  private anchor(t: number) {
    const c = centroid(this.touches);
    this.startPoint = c; this.current = c; this.offset = { x: 0, y: 0 };
    this.sampler.clear(); this.sampler.add(t, c.x, c.y);
  }
  private reanchor(t: number) {
    const keep = this.translation();
    this.current = centroid(this.touches);
    this.startPoint = { x: this.current.x - keep.x + this.offset.x, y: this.current.y - keep.y + this.offset.y };
    void t;
  }
  protected shouldBeginMoving(): boolean { return true; }
  override touchesMoved(_c: TouchPoint[], t: number) {
    if (!this.eligible()) return;
    if (!this.startPoint) this.anchor(t);
    this.current = centroid(this.touches);
    this.sampler.add(t, this.current.x, this.current.y);
    if (this.state === 'possible') {
      const tr = this.translation();
      if (Math.hypot(tr.x, tr.y) > UIPanGestureRecognizer.slop && this.shouldBeginMoving()) this.begin();
    } else this.update();
  }
  override touchesEnded(_c: TouchPoint[], t: number) {
    if (this.touches.length >= this.minimumNumberOfTouches && this.state !== 'possible') {
      this.reanchor(t);
      this.sampler.clear(); this.sampler.add(t, this.current.x, this.current.y);
      return this.update();
    }
    if (this.state === 'possible') { if (this.touches.length < this.minimumNumberOfTouches) this.fail(); return; }
    this.end();
  }
  protected override didReset() { this.startPoint = null; this.offset = { x: 0, y: 0 }; this.sampler.clear(); }
}

// ── Screen-edge pan ──────────────────────────────────────────────────────────────────────────────────────────────────
export type UIRectEdge = 'top' | 'left' | 'bottom' | 'right';
export class UIScreenEdgePanGestureRecognizer extends UIPanGestureRecognizer {
  /** UIKit's default is no edge (measured); set `edges` before use. */
  edges: UIRectEdge[] = [];
  override maximumNumberOfTouches = 1;
  /** Distance from the edge within which a touch may start the gesture. */
  static edgeInset = 20;
  private edgeHit: UIRectEdge | null = null;

  override touchesBegan(c: TouchPoint[], t: number) {
    if (this.state === 'possible' && !this.edgeHit && this.touches.length === 1) {
      const p = this.touches[0], b = this.view?.bounds ?? { width: Infinity, height: Infinity };
      const inset = UIScreenEdgePanGestureRecognizer.edgeInset;
      const hit = this.edges.find(e => (e === 'left' && p.x <= inset) || (e === 'right' && p.x >= b.width - inset) || (e === 'top' && p.y <= inset) || (e === 'bottom' && p.y >= b.height - inset));
      if (!hit) return this.fail();
      this.edgeHit = hit;
    }
    super.touchesBegan(c, t);
  }
  /** The pan must travel away from the edge. */
  protected override shouldBeginMoving() {
    const tr = this.translation();
    switch (this.edgeHit) {
      case 'left': return tr.x > 0 && Math.abs(tr.x) >= Math.abs(tr.y);
      case 'right': return tr.x < 0 && Math.abs(tr.x) >= Math.abs(tr.y);
      case 'top': return tr.y > 0 && Math.abs(tr.y) >= Math.abs(tr.x);
      case 'bottom': return tr.y < 0 && Math.abs(tr.y) >= Math.abs(tr.x);
      default: return false;
    }
  }
  protected override didReset() { super.didReset(); this.edgeHit = null; }
}

// ── Pinch & rotation ─────────────────────────────────────────────────────────────────────────────────────────────────
export class UIPinchGestureRecognizer extends UIGestureRecognizer {
  override readonly wantsTouchActionNone: boolean = true;
  scale = 1;
  /** Scale factor per second. */
  velocity = 0;
  /** Finger-distance change (pt) before a pinch begins (approximation). */
  static slop = 3;
  private startDist = 0;
  private sampler = new Sampler();
  private two(): [TouchPoint, TouchPoint] | null { return this.touches.length >= 2 ? [this.touches[0], this.touches[1]] : null; }
  override touchesBegan(_c: TouchPoint[], t: number) {
    const p = this.two();
    if (!p || this.startDist) return;
    this.startDist = dist(p[0], p[1]) || 1; this.sampler.clear(); this.sampler.add(t, 1);
  }
  override touchesMoved(_c: TouchPoint[], t: number) {
    const p = this.two(); if (!p || !this.startDist) return;
    const d = dist(p[0], p[1]);
    this.scale = d / this.startDist; this.sampler.add(t, this.scale); this.velocity = this.sampler.velocity()[0];
    if (this.state === 'possible') { if (Math.abs(d - this.startDist) > UIPinchGestureRecognizer.slop) this.begin(); } else this.update();
  }
  override touchesEnded() {
    if (this.touches.length >= 2) return;
    if (this.state === 'possible') return this.fail();
    this.end();
  }
  protected override didReset() { this.startDist = 0; this.sampler.clear(); this.scale = 1; this.velocity = 0; }
}

export class UIRotationGestureRecognizer extends UIGestureRecognizer {
  override readonly wantsTouchActionNone: boolean = true;
  /** Radians. */
  rotation = 0;
  /** Radians per second. */
  velocity = 0;
  /** Rotation (rad, ≈3°) before the gesture begins (approximation). */
  static slop = 0.05;
  private lastAngle: number | null = null;
  private sampler = new Sampler();
  private angle(): number | null { return this.touches.length >= 2 ? Math.atan2(this.touches[1].y - this.touches[0].y, this.touches[1].x - this.touches[0].x) : null; }
  override touchesBegan(_c: TouchPoint[], t: number) {
    const a = this.angle(); if (a === null || this.lastAngle !== null) return;
    this.lastAngle = a; this.sampler.clear(); this.sampler.add(t, 0);
  }
  override touchesMoved(_c: TouchPoint[], t: number) {
    const a = this.angle(); if (a === null || this.lastAngle === null) return;
    let d = a - this.lastAngle;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    this.rotation += d; this.lastAngle = a;
    this.sampler.add(t, this.rotation); this.velocity = this.sampler.velocity()[0];
    if (this.state === 'possible') { if (Math.abs(this.rotation) > UIRotationGestureRecognizer.slop) this.begin(); } else this.update();
  }
  override touchesEnded() {
    if (this.touches.length >= 2) return;
    if (this.state === 'possible') return this.fail();
    this.end();
  }
  protected override didReset() { this.lastAngle = null; this.sampler.clear(); this.rotation = 0; this.velocity = 0; }
}

// ── Swipe ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export type UISwipeGestureRecognizerDirection = 'right' | 'left' | 'up' | 'down';
export class UISwipeGestureRecognizer extends UIGestureRecognizer {
  override readonly wantsTouchActionNone: boolean = true;
  direction: UISwipeGestureRecognizerDirection[] = ['right'];
  numberOfTouchesRequired = 1;
  /** Travel (pt) and speed (pt/s) required (approximations of UIKit's). */
  static minimumDistance = 50;
  static minimumVelocity = 50;
  override get isContinuous() { return false; }
  private startPoint: UIPoint | null = null;
  private sampler = new Sampler();
  /** The direction that was recognized. */
  recognizedDirection: UISwipeGestureRecognizerDirection | null = null;

  override touchesBegan(_c: TouchPoint[], t: number) {
    if (this.state !== 'possible') return;
    if (this.touches.length > this.numberOfTouchesRequired) return this.fail();
    if (this.touches.length === this.numberOfTouchesRequired && !this.startPoint) {
      this.startPoint = centroid(this.touches); this.sampler.clear(); this.sampler.add(t, this.startPoint.x, this.startPoint.y);
    }
  }
  override touchesMoved(_c: TouchPoint[], t: number) {
    if (this.state !== 'possible' || !this.startPoint || this.touches.length !== this.numberOfTouchesRequired) return;
    const c = centroid(this.touches);
    this.sampler.add(t, c.x, c.y);
    const dx = c.x - this.startPoint.x, dy = c.y - this.startPoint.y;
    const [vx, vy] = this.sampler.velocity(2);
    const dir: UISwipeGestureRecognizerDirection = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'down' : 'up');
    const primary = Math.max(Math.abs(dx), Math.abs(dy)), cross = Math.min(Math.abs(dx), Math.abs(dy));
    if (primary < UISwipeGestureRecognizer.minimumDistance) return;
    const speed = Math.abs(dir === 'left' || dir === 'right' ? vx : vy);
    if (cross > primary || speed < UISwipeGestureRecognizer.minimumVelocity || !this.direction.includes(dir)) {
      // Far enough in the wrong direction (or too diagonal): this swipe is not ours.
      if (primary >= UISwipeGestureRecognizer.minimumDistance && !this.direction.includes(dir)) this.fail();
      return;
    }
    this.recognizedDirection = dir;
    this.recognize();
  }
  override touchesEnded() { if (this.touches.length === 0 && this.state === 'possible') this.fail(); }
  protected override didReset() { this.startPoint = null; this.sampler.clear(); this.recognizedDirection = null; }
}

// ── Hover ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export class UIHoverGestureRecognizer extends UIGestureRecognizer {
  override readonly isHover: boolean = true;
  private inside = false;
  /** Fed by the DOM binding on pointerenter / pointermove / pointerleave for mouse and pen pointers. */
  pointerEntered(p: UIPoint) { if (!this.isEnabled || this.inside) return; this.inside = true; this.lastLocation = p; this.touches = []; this.history = []; this.begin(); }
  pointerMoved(p: UIPoint) { if (!this.inside) return; this.lastLocation = p; this.update(); }
  pointerExited(p?: UIPoint) { if (!this.inside) return; this.inside = false; if (p) this.lastLocation = p; this.end(); this._reset(); }
  override location(): UIPoint { return { ...this.lastLocation }; }
  protected override didReset() { this.inside = false; }
}

// ── Host (arbitration for one view) ─────────────────────────────────────────────────────────────────────────────────
export class UIGestureHost {
  recognizers: UIGestureRecognizer[] = [];
  private active = new Map<number, TouchPoint>();
  /** Touches a recognizer's delegate refused (gestureRecognizer(_:shouldReceive:)), keyed `index:id`. */
  private ignored = new Set<string>();
  private skips(g: UIGestureRecognizer, changed: TouchPoint[]) { const i = this.recognizers.indexOf(g); return changed.every(c => this.ignored.has(`${i}:${c.id}`)); }
  /** Called when a recognizer with cancelsTouchesInView recognizes: the view's own touch handling should stop. */
  onCancelTouchesInView: ((g: UIGestureRecognizer) => void)[] = [];
  /** Called when a touch is accepted by a gesture; a recognizer may veto with its delegate. */
  constructor(readonly view: GestureView) {}

  add(g: UIGestureRecognizer) { if (!this.recognizers.includes(g)) { this.recognizers.push(g); g.view = this.view; g.host = this; } }
  remove(g: UIGestureRecognizer) { this.recognizers = this.recognizers.filter(r => r !== g); if (g.host === this) { g.host = null; g.view = null; } }
  touchList() { return [...this.active.values()]; }

  private receives(g: UIGestureRecognizer, changed: TouchPoint[]) {
    return g.isEnabled && !g.isHover && changed.every(t => g.delegate?.gestureRecognizer_shouldReceive?.(g, t) ?? true);
  }
  touchesBegan(changed: TouchPoint[], t = changed[0]?.timestamp ?? 0) {
    for (const c of changed) this.active.set(c.id, c);
    for (const g of [...this.recognizers]) {
      if (g._isTerminal) continue;
      if (this.receives(g, changed)) g._begin(changed, t);
      else for (const c of changed) this.ignored.add(`${this.recognizers.indexOf(g)}:${c.id}`);
    }
    this.settle();
  }
  touchesMoved(changed: TouchPoint[], t = changed[0]?.timestamp ?? 0) {
    for (const c of changed) if (this.active.has(c.id)) this.active.set(c.id, c);
    for (const g of [...this.recognizers]) if (g.isEnabled && !g.isHover && !g._isTerminal && !this.skips(g, changed)) g._move(changed, t);
    this.settle();
  }
  touchesEnded(changed: TouchPoint[], t = changed[0]?.timestamp ?? 0) {
    // Recognizers see the lifted touches already removed from `touches`.
    for (const c of changed) this.active.delete(c.id);
    for (const g of [...this.recognizers]) if (g.isEnabled && !g.isHover && !g._isTerminal && !this.skips(g, changed)) g._end(changed, t);
    this.settle();
  }
  touchesCancelled(changed: TouchPoint[], t = changed[0]?.timestamp ?? 0) {
    for (const c of changed) this.active.delete(c.id);
    for (const g of [...this.recognizers]) if (!g.isHover && !g._isTerminal && !this.skips(g, changed)) g._cancel(changed, t);
    this.settle();
  }

  /** @internal */ _settle() { this.settle(); }
  /** Reset recognizers that finished once every finger is up. */
  private settle() {
    if (this.active.size) return;
    this.ignored.clear();
    // A tap still waiting for its second tap, or a recognizer holding for a requirement, stays possible.
    for (const g of this.recognizers) if (g._isTerminal && !g.isHover) g._reset();
  }

  /** @internal a recognizer began / recognized: fail or cancel the others, and cancel the view's own touches. */
  _recognized(winner: UIGestureRecognizer) {
    for (const o of this.recognizers) {
      if (o === winner || o.isHover || !o.isEnabled || o._isTerminal) continue;
      if (this.simultaneous(winner, o)) continue;
      o._forceFail();
    }
    if (winner.cancelsTouchesInView) for (const f of this.onCancelTouchesInView) f(winner);
  }
  private simultaneous(a: UIGestureRecognizer, b: UIGestureRecognizer) {
    return (a.delegate?.gestureRecognizer_shouldRecognizeSimultaneouslyWith?.(a, b) ?? false)
      || (b.delegate?.gestureRecognizer_shouldRecognizeSimultaneouslyWith?.(b, a) ?? false);
  }

  hoverEntered(p: UIPoint) { for (const g of this.recognizers) if (g instanceof UIHoverGestureRecognizer) g.pointerEntered(p); }
  hoverMoved(p: UIPoint) { for (const g of this.recognizers) if (g instanceof UIHoverGestureRecognizer) g.pointerMoved(p); }
  hoverExited(p?: UIPoint) { for (const g of this.recognizers) if (g instanceof UIHoverGestureRecognizer) g.pointerExited(p); }
}

// ── DOM binding ───────────────────────────────────────────────────────────────────────────────────────────────────────
const hosts = new WeakMap<Element, { host: UIGestureHost; dispose: () => void }>();

/** `UIView.addGestureRecognizer`: binds the recognizer to the element's Pointer Events. */
export function addGestureRecognizer(el: HTMLElement, g: UIGestureRecognizer): UIGestureHost {
  let entry = hosts.get(el);
  if (!entry) { entry = bind(el); hosts.set(el, entry); }
  entry.host.add(g);
  if (g.wantsTouchActionNone) el.style.touchAction = 'none';
  return entry.host;
}
export function removeGestureRecognizer(el: HTMLElement, g: UIGestureRecognizer) {
  const entry = hosts.get(el); if (!entry) return;
  entry.host.remove(g);
  if (!entry.host.recognizers.length) { entry.dispose(); hosts.delete(el); }
}
export function gestureRecognizers(el: Element): UIGestureRecognizer[] { return [...(hosts.get(el)?.host.recognizers ?? [])]; }

function bind(el: HTMLElement) {
  const bounds = { get width() { return el.clientWidth || el.getBoundingClientRect().width; }, get height() { return el.clientHeight || el.getBoundingClientRect().height; } };
  const host = new UIGestureHost({ bounds });
  const pt = (e: PointerEvent): TouchPoint => {
    const r = el.getBoundingClientRect();
    return { id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top, timestamp: e.timeStamp / 1000, pointerType: e.pointerType };
  };
  let swallowClick = false;
  host.onCancelTouchesInView.push(() => {
    swallowClick = true;
    el.dispatchEvent(new CustomEvent('uikit-touches-cancelled', { bubbles: true }));
  });
  const down = (e: PointerEvent) => { swallowClick = false; try { el.setPointerCapture(e.pointerId); } catch { /* synthetic events */ } host.touchesBegan([pt(e)]); };
  const move = (e: PointerEvent) => {
    if (e.buttons || e.pointerType === 'touch') host.touchesMoved([pt(e)]);
    if (e.pointerType !== 'touch') host.hoverMoved(pt(e));
  };
  const up = (e: PointerEvent) => host.touchesEnded([pt(e)]);
  const cancel = (e: PointerEvent) => host.touchesCancelled([pt(e)]);
  const enter = (e: PointerEvent) => { if (e.pointerType !== 'touch') host.hoverEntered(pt(e)); };
  const leave = (e: PointerEvent) => { if (e.pointerType !== 'touch') host.hoverExited(pt(e)); };
  const click = (e: Event) => { if (swallowClick) { swallowClick = false; e.stopImmediatePropagation(); e.preventDefault(); } };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('pointerenter', enter);
  el.addEventListener('pointerleave', leave);
  el.addEventListener('click', click, true);
  return { host, dispose: () => {
    el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', cancel); el.removeEventListener('pointerenter', enter); el.removeEventListener('pointerleave', leave);
    el.removeEventListener('click', click, true);
  } };
}
