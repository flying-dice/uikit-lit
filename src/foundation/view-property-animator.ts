/**
 * UIViewPropertyAnimator — an interruptible, scrubbable animation with custom timing (UIViewAnimating,
 * UIViewImplicitlyAnimating, UITimingCurveProvider).
 *
 *   const animator = new UIViewPropertyAnimator(0.4, new UICubicTimingParameters('easeInOut'));
 *   animator.addAnimations((progress) => { box.style.transform = `translateX(${progress * 200}px)`; });
 *   animator.addCompletion((position) => console.log(position));
 *   animator.startAnimation();
 *   animator.pauseAnimation();            // interrupt
 *   animator.fractionComplete = 0.5;      // scrub
 *   animator.isReversed = true;           // run back to the start
 *   animator.continueAnimation();         // resume with the same timing
 *
 * UIKit animates whatever properties its animation blocks set; the web cannot observe style writes, so a block here
 * receives the eased progress (0 to 1, spring timing may overshoot) and writes the properties itself. `animate(...)`
 * is the declarative shortcut for numeric styles. The clock is injectable (`UIViewPropertyAnimator.scheduler`) so
 * the state machine runs without a DOM; the default is requestAnimationFrame.
 */
import { type Spring, type UIViewAnimationCurve } from './timing.js';

export type UIViewAnimatingState = 'inactive' | 'active' | 'stopped';
export type UIViewAnimatingPosition = 'end' | 'start' | 'current';

/** UITimingCurveProvider */
export interface UITimingCurveProvider {
  /** Eased progress at linear progress `at` (0 to 1). `duration` is the animator's, in seconds: UIKit derives a damping-ratio spring's stiffness from it. */
  value(at: number, duration?: number): number;
}

const NAMED: Record<UIViewAnimationCurve, [number, number, number, number]> = {
  linear: [0, 0, 1, 1], easeIn: [0.42, 0, 1, 1], easeOut: [0, 0, 0.58, 1], easeInOut: [0.42, 0, 0.58, 1],
};

/** Solves a unit cubic Bezier (CSS cubic-bezier) for y at progress x. */
export function cubicBezierValue(x1: number, y1: number, x2: number, y2: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  let t = x;
  for (let i = 0; i < 8; i++) {
    const e = sx(t) - x;
    if (Math.abs(e) < 1e-7) return ((ay * t + by) * t + cy) * t;
    const d = dx(t);
    if (Math.abs(d) < 1e-6) break;
    t -= e / d;
  }
  let lo = 0, hi = 1; t = x;
  while (lo < hi) {
    const e = sx(t);
    if (Math.abs(e - x) < 1e-7) break;
    if (x > e) lo = t; else hi = t;
    t = (hi - lo) / 2 + lo;
    if (hi - lo < 1e-9) break;
  }
  return ((ay * t + by) * t + cy) * t;
}

/** UICubicTimingParameters(animationCurve:) / (controlPoint1:controlPoint2:) */
export class UICubicTimingParameters implements UITimingCurveProvider {
  readonly controlPoint1: { x: number; y: number };
  readonly controlPoint2: { x: number; y: number };
  constructor(curve: UIViewAnimationCurve | { controlPoint1: { x: number; y: number }; controlPoint2: { x: number; y: number } } = 'easeInOut') {
    if (typeof curve === 'string') {
      const [a, b, c, d] = NAMED[curve];
      this.controlPoint1 = { x: a, y: b }; this.controlPoint2 = { x: c, y: d };
    } else { this.controlPoint1 = curve.controlPoint1; this.controlPoint2 = curve.controlPoint2; }
  }
  value(at: number) { return cubicBezierValue(this.controlPoint1.x, this.controlPoint1.y, this.controlPoint2.x, this.controlPoint2.y, at); }
}

/** Damped-harmonic-oscillator displacement from rest, 1 at t = 0 to 0 at rest; position = 1 - x. */
function springPosition(s: Spring, t: number): number {
  const w0 = Math.sqrt(s.stiffness / s.mass);
  const zeta = s.damping / (2 * Math.sqrt(s.stiffness * s.mass));
  const v0 = -s.initialVelocity;
  let x: number;
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    x = Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0 + v0) / wd) * Math.sin(wd * t));
  } else if (zeta === 1) x = Math.exp(-w0 * t) * (1 + (v0 + w0) * t);
  else {
    const root = w0 * Math.sqrt(zeta * zeta - 1);
    const r1 = -zeta * w0 + root, r2 = -zeta * w0 - root;
    const c2 = (r1 + v0) / (r1 - r2);
    x = (1 - c2) * Math.exp(r1 * t) + c2 * Math.exp(r2 * t);
  }
  return 1 - x;
}

/**
 * Dimensionless natural frequency (omega0 x duration) UIKit gives UISpringTimingParameters(dampingRatio:) so the spring
 * has settled to 0.001 at the animator's duration. Measured on UIKit (iOS 18.2, CASpringAnimation mass 1, stiffness K/d^2,
 * damping 2 zeta sqrt(stiffness)) and reproduced exactly by: zeta < 1: zeta*omega0*d = ln(1000 zeta / sqrt(1 - zeta^2));
 * zeta >= 1 is clamped to critical damping, where (1 + omega0 d) e^(-omega0 d) = 0.001. See harness/behaviour-constants-2.json.
 */
export function springOmegaDuration(dampingRatio: number): number {
  const z = Math.max(1e-3, dampingRatio);
  if (z < 1) return Math.log((1000 * z) / Math.sqrt(1 - z * z)) / z;
  let w = 9;
  for (let i = 0; i < 40; i++) { const f = (1 + w) * Math.exp(-w) - 0.001; w += f / (w * Math.exp(-w)); }
  return w;
}

/**
 * UISpringTimingParameters(dampingRatio:initialVelocity:) / (mass:stiffness:damping:initialVelocity:). With a damping ratio the
 * spring is derived from the animator's duration as UIKit does (stiffness = (omega0 d)^2 / d^2, mass 1, played in real time over
 * `duration`, the residual under 0.001 snapping to the end); the explicit-spring form stretches its settling time over the duration.
 */
export class UISpringTimingParameters implements UITimingCurveProvider {
  /** The spring for duration 1 s (damping-ratio form) or the explicit spring. */
  readonly spring: Spring;
  /** Seconds of oscillator time the animator's whole duration spans (explicit-spring form). */
  readonly settlingTime: number;
  readonly dampingRatio: number | null;
  readonly #velocity: number;
  constructor(spring: Spring | { dampingRatio: number; initialVelocity?: number }, settlingTime?: number) {
    if ('mass' in spring) {
      this.spring = spring; this.dampingRatio = null; this.#velocity = spring.initialVelocity;
    } else {
      this.dampingRatio = spring.dampingRatio; this.#velocity = spring.initialVelocity ?? 0;
      this.spring = UISpringTimingParameters.#forDuration(spring.dampingRatio, this.#velocity, 1);
    }
    if (settlingTime !== undefined) this.settlingTime = settlingTime;
    else {
      let last = 0;
      for (let t = 0; t < 10; t += 1 / 120) if (Math.abs(1 - springPosition(this.spring, t)) > 0.001) last = t;
      this.settlingTime = Math.max(1 / 60, last + 1 / 120);
    }
  }
  static #forDuration(ratio: number, velocity: number, duration: number): Spring {
    const w = springOmegaDuration(ratio) / duration;
    return { mass: 1, stiffness: w * w, damping: 2 * Math.min(1, Math.max(1e-3, ratio)) * w, initialVelocity: velocity };
  }
  /** The CASpringAnimation parameters UIKit uses for an animator of `duration`. */
  springFor(duration: number): Spring {
    return this.dampingRatio === null ? this.spring : UISpringTimingParameters.#forDuration(this.dampingRatio, this.#velocity, duration);
  }
  value(at: number, duration?: number) {
    if (at >= 1) return 1;
    if (this.dampingRatio !== null && duration !== undefined) return springPosition(this.springFor(duration), at * duration);
    return springPosition(this.spring, at * this.settlingTime);
  }
}

/** The clock the animators run on. */
export interface UIAnimationScheduler {
  /** Calls back with a monotonic time in seconds; returns a cancel handle. */
  request(callback: (now: number) => void): unknown;
  cancel(handle: unknown): void;
}

const rafScheduler: UIAnimationScheduler = {
  request: (cb) => requestAnimationFrame((t) => cb(t / 1000)),
  cancel: (h) => cancelAnimationFrame(h as number),
};

export class UIViewPropertyAnimator {
  /** The clock; tests replace it with a manual one. */
  static scheduler: UIAnimationScheduler = rafScheduler;

  duration: number;
  readonly timingParameters: UITimingCurveProvider;
  delay = 0;
  /** UIViewAnimating.state */
  get state(): UIViewAnimatingState { return this.#state; }
  /** UIViewAnimating.isRunning */
  get isRunning() { return this.#running; }
  /** UIViewPropertyAnimator.isInterruptible (default true) */
  isInterruptible = true;
  /** UIViewPropertyAnimator.isUserInteractionEnabled (default true) */
  isUserInteractionEnabled = true;
  /** UIViewPropertyAnimator.scrubsLinearly: while paused, scrub by progress rather than the timing curve (default true). */
  scrubsLinearly = true;
  /** UIViewPropertyAnimator.pausesOnCompletion */
  pausesOnCompletion = false;

  #state: UIViewAnimatingState = 'inactive';
  #running = false;
  #reversed = false;
  /** Linear progress along the animation's own direction, 0 (start) to 1 (end of the forward run). */
  #fraction = 0;
  #animations: ((progress: number) => void)[] = [];
  #completions: ((position: UIViewAnimatingPosition) => void)[] = [];
  #handle: unknown = null;
  #last = 0;
  #elapsedDelay = 0;
  /** The timing the running leg uses (continueAnimation(withTimingParameters:) replaces it). */
  #timing: UITimingCurveProvider;
  #durationFactor = 1;

  /** UIViewPropertyAnimator(duration:curve:animations:) / (duration:timingParameters:) */
  constructor(duration: number, timing: UITimingCurveProvider | UIViewAnimationCurve = 'easeInOut', animations?: (progress: number) => void) {
    this.duration = duration;
    this.timingParameters = typeof timing === 'string' ? new UICubicTimingParameters(timing) : timing;
    this.#timing = this.timingParameters;
    if (animations) this.#animations.push(animations);
  }

  /** runningPropertyAnimator(withDuration:delay:options:animations:completion:) */
  static runningPropertyAnimator(duration: number, delay: number, curve: UIViewAnimationCurve | UITimingCurveProvider, animations: (progress: number) => void, completion?: (position: UIViewAnimatingPosition) => void) {
    const a = new UIViewPropertyAnimator(duration, curve, animations);
    a.delay = delay;
    if (completion) a.addCompletion(completion);
    a.startAnimation();
    return a;
  }

  /** UIViewImplicitlyAnimating.addAnimations(_:); when already running the block applies at the current progress. */
  addAnimations(block: (progress: number) => void, delayFactor = 0) {
    void delayFactor;
    this.#animations.push(block);
    if (this.#state !== 'inactive') block(this.#eased());
  }
  /**
   * Declarative animations: interpolates numeric style values of `element` (inline styles; `px` kept) from the
   * current value to `to`. `animate(el, { opacity: 0, left: '100px' })`.
   */
  animate(element: { style: Record<string, string> }, to: Record<string, number | string>) {
    const parse = (v: string | number) => { const m = /^(-?[\d.]+)(.*)$/.exec(String(v)); return m ? { n: parseFloat(m[1]), u: m[2] } : { n: 0, u: '' }; };
    const from: Record<string, number> = {};
    for (const k of Object.keys(to)) from[k] = parse(element.style[k] ?? (k === 'opacity' ? '1' : '0')).n;
    this.addAnimations((p) => { for (const [k, v] of Object.entries(to)) { const t = parse(v); element.style[k] = `${from[k] + (t.n - from[k]) * p}${t.u}`; } });
  }
  /** addCompletion(_:) */
  addCompletion(block: (position: UIViewAnimatingPosition) => void) { this.#completions.push(block); }

  /** The eased progress at the current fraction. */
  #eased() { return this.#timing.value(this.#fraction, this.duration); }

  /** UIViewAnimating.fractionComplete: how far along the run (counted in the animator's direction). */
  get fractionComplete() { return this.#reversed ? 1 - this.#fraction : this.#fraction; }
  set fractionComplete(v: number) {
    const f = Math.min(1, Math.max(0, v));
    this.#fraction = this.#reversed ? 1 - f : f;
    if (this.#state === 'inactive') this.#state = 'active';
    if (this.#state === 'active') this.#apply(this.scrubsLinearly && !this.#running ? this.#fraction : this.#eased());
  }
  /** UIViewAnimating.isReversed: running back toward the start. Flipping it keeps the current progress. */
  get isReversed() { return this.#reversed; }
  set isReversed(v: boolean) { this.#reversed = v; }

  #apply(progress: number) { for (const b of this.#animations) b(progress); }

  /** startAnimation() / startAnimation(afterDelay:) */
  startAnimation(afterDelay = this.delay) {
    if (this.#state === 'stopped') return;
    if (this.#state === 'inactive') this.#state = 'active';
    this.#elapsedDelay = -afterDelay;
    this.#run();
  }
  /** pauseAnimation(): holds at the current progress; the animator stays active. */
  pauseAnimation() {
    if (this.#state !== 'active') return;
    this.#stopClock();
    this.#running = false;
  }
  /**
   * continueAnimation(withTimingParameters:durationFactor:) — resumes a paused animation; a new timing curve and a
   * duration factor (the remaining time as a fraction of the original duration; 0 keeps it) apply to the rest.
   */
  continueAnimation(timing: UITimingCurveProvider | null = null, durationFactor = 0) {
    if (this.#state !== 'active') return;
    if (timing) this.#timing = timing;
    this.#durationFactor = durationFactor > 0 ? durationFactor : 1;
    this.#run();
  }
  /**
   * stopAnimation(_ withoutFinishing:): true goes straight to inactive, leaving the current values and running no
   * completion; false goes to stopped, and finishAnimation(at:) must follow to run the completions.
   */
  stopAnimation(withoutFinishing: boolean) {
    if (this.#state === 'inactive') return;
    this.#stopClock();
    this.#running = false;
    this.#state = withoutFinishing ? 'inactive' : 'stopped';
    if (withoutFinishing) this.#completions.length = 0;
  }
  /** finishAnimation(at:): from stopped, completes at end/start/current; the completions run and the state is inactive. */
  finishAnimation(at: UIViewAnimatingPosition) {
    if (this.#state === 'inactive') return;
    this.#stopClock();
    this.#running = false;
    if (at === 'end') this.#fraction = this.#reversed ? 0 : 1;
    else if (at === 'start') this.#fraction = this.#reversed ? 1 : 0;
    this.#apply(this.#eased());
    this.#finish(at);
  }

  #stopClock() {
    if (this.#handle !== null) UIViewPropertyAnimator.scheduler.cancel(this.#handle);
    this.#handle = null;
  }

  #run() {
    this.#stopClock();
    this.#running = true;
    this.#last = -1;
    const target = () => (this.#reversed ? 0 : 1);
    const tick = (now: number) => {
      if (!this.#running) return;
      if (this.#last < 0) this.#last = now;
      let dt = now - this.#last;
      this.#last = now;
      if (this.#elapsedDelay < 0) {
        this.#elapsedDelay += dt;
        if (this.#elapsedDelay < 0) { this.#handle = UIViewPropertyAnimator.scheduler.request(tick); return; }
        dt = this.#elapsedDelay; this.#elapsedDelay = 0;
      }
      const total = Math.max(1e-6, this.duration * this.#durationFactor);
      this.#fraction += (this.#reversed ? -1 : 1) * dt / total;
      const done = this.#reversed ? this.#fraction <= 0 : this.#fraction >= 1;
      if (done) this.#fraction = target();
      this.#apply(this.#eased());
      if (done) {
        this.#running = false; this.#handle = null;
        if (this.pausesOnCompletion) return;
        this.#finish(this.#reversed ? 'start' : 'end');
        return;
      }
      this.#handle = UIViewPropertyAnimator.scheduler.request(tick);
    };
    this.#handle = UIViewPropertyAnimator.scheduler.request(tick);
  }

  #finish(position: UIViewAnimatingPosition) {
    this.#state = 'inactive';
    this.#running = false;
    for (const c of this.#completions.splice(0)) c(position);
  }
}
