/**
 * UITimingCurveProvider ports: UICubicTimingParameters / UISpringTimingParameters → CSS easing.
 *
 * Springs are solved analytically (same damped-harmonic-oscillator model CASpringAnimation
 * uses) and sampled into a CSS `linear()` easing; the duration is CASpringAnimation's
 * settlingDuration equivalent (time until displacement stays < 0.001).
 */

/** UIView.AnimationCurve */
export type UIViewAnimationCurve = 'easeInOut' | 'easeIn' | 'easeOut' | 'linear';

/** CAMediaTimingFunction named curves (control points from QuartzCore). */
export const mediaTimingFunctions = {
  linear: 'cubic-bezier(0, 0, 1, 1)',
  easeIn: 'cubic-bezier(0.42, 0, 1, 1)',
  easeOut: 'cubic-bezier(0, 0, 0.58, 1)',
  easeInOut: 'cubic-bezier(0.42, 0, 0.58, 1)',
  default: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
} as const;

export interface Spring { mass: number; stiffness: number; damping: number; initialVelocity: number }

/** UISpringTimingParameters(mass:stiffness:damping:initialVelocity:) */
export const springParameters = (mass: number, stiffness: number, damping: number, initialVelocity = 0): Spring =>
  ({ mass, stiffness, damping, initialVelocity });

/**
 * UISpringTimingParameters(duration:bounce:) (iOS 17) — "perceptual duration" spring.
 * stiffness = (2π / duration)², damping = 4π(1 − bounce)/duration for bounce ≥ 0.
 */
export function springWithDuration(duration: number, bounce = 0, initialVelocity = 0): Spring {
  const stiffness = (2 * Math.PI / duration) ** 2;
  const damping = bounce >= 0 ? (4 * Math.PI * (1 - bounce)) / duration : (4 * Math.PI) / (duration * (1 + bounce));
  return { mass: 1, stiffness, damping, initialVelocity };
}

/** UISpringTimingParameters(dampingRatio:initialVelocity:) with UIKit's implicit response. */
export function springWithDampingRatio(dampingRatio: number, response = 0.5, initialVelocity = 0): Spring {
  const stiffness = (2 * Math.PI / response) ** 2;
  return { mass: 1, stiffness, damping: 2 * dampingRatio * Math.sqrt(stiffness), initialVelocity };
}

function position(s: Spring, t: number): number {
  const w0 = Math.sqrt(s.stiffness / s.mass);
  const zeta = s.damping / (2 * Math.sqrt(s.stiffness * s.mass));
  const v0 = -s.initialVelocity;
  const x0 = 1; // displacement from target
  let x: number;
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    x = Math.exp(-zeta * w0 * t) * (x0 * Math.cos(wd * t) + ((zeta * w0 * x0 + v0) / wd) * Math.sin(wd * t));
  } else if (zeta === 1) {
    x = Math.exp(-w0 * t) * (x0 + (v0 + w0 * x0) * t);
  } else {
    // Overdamped: the sum of two decaying exponentials. (The cosh/sinh form multiplies an underflowing exp by an
    // overflowing cosh for stiff, heavily damped springs and yields NaN / ±Infinity.)
    const root = w0 * Math.sqrt(zeta * zeta - 1);
    const r1 = -zeta * w0 + root, r2 = -zeta * w0 - root;
    const c2 = (r1 * x0 + v0) / (r1 - r2);
    x = (x0 - c2) * Math.exp(r1 * t) + c2 * Math.exp(r2 * t);
  }
  return 1 - x;
}

export function settlingDuration(s: Spring, epsilon = 0.001): number {
  let last = 0;
  for (let t = 0; t < 10; t += 1 / 120) {
    if (Math.abs(1 - position(s, t)) > epsilon) last = t;
  }
  return Math.max(1 / 60, last + 1 / 120);
}

/** CSS `linear()` easing + duration (ms) for a spring. */
export function springEasing(s: Spring, samples = 60): { easing: string; duration: number } {
  const d = settlingDuration(s);
  const pts: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = (i / samples) * d;
    pts.push((Math.round(position(s, t) * 10000) / 10000).toString());
  }
  pts[pts.length - 1] = '1';
  return { easing: `linear(${pts.join(', ')})`, duration: Math.round(d * 1000) };
}

/**
 * System transition timings. EST until the probe records CAAnimation parameters from
 * real transitions (it inspects layer.animationKeys() mid-transition).
 */
export const systemTransitions = {
  /** UINavigationController push/pop: critically damped, 0.35 s response (EST; settles in ≈ 0.5 s). */
  navigationPush: springWithDampingRatio(1, 0.35),
  /** UISheetPresentationController present/detent change. */
  sheet: springWithDuration(0.5, 0),
  /** UIAlertController present (scale 1.2 → 1 + fade). */
  alert: springWithDuration(0.4, 0),
  /** UIContextMenuInteraction preview/menu. */
  menu: springWithDuration(0.42, 0.18),
  /** UISwitch thumb. */
  switchToggle: springWithDuration(0.35, 0.1),
  /** UISegmentedControl selection. */
  segmentSelection: springWithDuration(0.3, 0),
} as const;

export function transitionCSS(name: keyof typeof systemTransitions, properties = 'transform, opacity'): string {
  const { easing, duration } = springEasing(systemTransitions[name]);
  return properties.split(',').map((p) => `${p.trim()} ${duration}ms ${easing}`).join(', ');
}
