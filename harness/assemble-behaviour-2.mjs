// Assembles harness/behaviour-constants-2.json from the raw output of probe/Sources/Behaviour2.swift.
//   SIMCTL_CHILD_PROBE_BEHAVIOUR2=1 SIMCTL_CHILD_PROBE_OUT=<dir> xcrun simctl launch --console-pty <udid> dev.flyingdice.UIKitProbe
//   node harness/assemble-behaviour-2.mjs <dir>/behaviour2-raw.json
import { readFileSync, writeFileSync } from 'node:fs';
const raw = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const r2 = (n) => Math.round(n * 100) / 100, r4 = (n) => Math.round(n * 10000) / 10000;
const strip = (a) => ({ ...a, subviews: undefined });
const out = {
  provenance: {
    source: 'UIKit on the iOS simulator, public API only (probe/Sources/Behaviour2.swift, PROBE_BEHAVIOUR2=1)',
    runtime: `iOS ${raw.runtime}`,
    device: 'probe-phone (iPhone 16 Pro, 402 x 874 pt, 3x)',
    note: 'Samples are taken on a CADisplayLink (about 60 Hz) from the presentation layer (095) or view.center in UIDynamicBehavior.action (096); positions are quantised to 1/3 pt. UIDynamicAnimator samples lag the reported elapsedTime by about half a step.',
    status: {
      '076': { springLoadedDelay: 'estimate (private to the drag session; no public property)', multipleSelection: 'measured on UIKit: the selection pan is a built-in two-finger UIPanGestureRecognizer (min 2, max 2 touches) plus _UIMultiSelectOneFingerPan; UIMultipleSelectionInteraction is not public API' },
      '087': { restingHeight: 'measured on UIKit', titleExtraHeight: 'measured on UIKit', titleAlpha: 'measured on UIKit', threshold: 'estimate (not observable without touches)', resistance: 'estimate' },
      '088': { swipeCompletionThreshold: 'estimate (decided inside UIKit paging deceleration, not observable without touches)', structure: 'measured on UIKit: a paging _UIQueuingScrollView, 3 pages wide, interPageSpacing as frame gap' },
      '095': { cubicTiming: 'measured on UIKit', springDampingRatio: 'measured on UIKit', springNegativeInitialVelocity: 'estimate (UIKit raises stiffness slightly: 86.3 vs 80.9 at 0.8)' },
      '096': { gravity: 'measured on UIKit', resistance: 'measured on UIKit', implicitResistance: 'measured on UIKit', elasticity: 'measured on UIKit (0.5 within 8 pt over 3 s; 0.9 within 35 pt over the first 1.7 s)', attachment: 'measured on UIKit (frequency, damping within 1 Hz / 0.1 fit)', snap: 'fitted to UIKit (about 4% of travel)', friction: 'estimate' },
    },
  },
  '095': {
    cubic: Object.fromEntries(raw.animator.filter((c) => c.animation.class === 'CABasicAnimation').map((c) => [c.name, c.animation.controlPoints.slice(1, 3).map((p) => p.map(r4))])),
    springFormula: 'stiffness = (omega0 d / d)^2, omega0 d = ln(1000 z / sqrt(1 - z^2)) / z for z < 1, 9.2335 for z >= 1 (critical, damping ratio clamped to 1); damping = 2 min(z, 1) sqrt(stiffness); mass 1; played in real time over the animator duration',
    springTable: raw.springTable.map((c) => ({ dampingRatio: c.dampingRatio, duration: c.animatorDuration, mass: c.mass, stiffness: r4(c.stiffness), damping: r4(c.damping), settlingDuration: r4(c.settlingDuration) })),
    springDurationBounce: raw.animator.filter((c) => c.name.startsWith('springDurationBounce')).map((c) => ({ name: c.name, ...c.animation })),
    samples: Object.fromEntries(raw.animator.map((c) => [c.name, { duration: c.duration, animation: c.animation, samples: c.samples.map((s) => [r4(s[0]), r4(s[1])]) }])),
  },
  '096': {
    gravityPtPerSecondSquaredPerMagnitude: 1000,
    implicitResistance: 0.1,
    stepSeconds: 1 / 60,
    scenarios: Object.fromEntries(raw.dynamics.map((d) => [d.name, { start: d.start, samples: d.samples.map((s) => s.map(r2)) }])),
  },
  '087': {
    restingHeight: 60, titleRestingHeight: raw.refresh.withTitle.rest.rcFrame[3],
    refreshingInsetDelta: raw.refresh.scrollView['beginRefreshing+1.1s'].adjustedInsetTop - raw.refresh.scrollView.rest.adjustedInsetTop,
    titleAlphaPerPoint: raw.refresh.withTitle['offset-60'].subviews.find((x) => x.class === 'UILabel').alpha / 60,
    thresholdNote: 'programmatic setContentOffset past -120 pt never starts a refresh (needs a drag end); trigger distance is not observable',
    snapshots: Object.fromEntries(Object.entries(raw.refresh).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([s, x]) => [s, { rcFrame: x.rcFrame.map(r2), adjustedInsetTop: r2(x.adjustedInsetTop), contentOffsetY: r2(x.contentOffsetY), isRefreshing: x.isRefreshing, subviews: s === 'rest' || s === 'offset-60' ? x.subviews.map((y) => ({ class: y.class, frame: y.frame.map(r2), alpha: r2(y.alpha) })) : undefined }]))])),
  },
  '076': raw.interactions,
  '088': raw.pageViewController,
  notMeasurable: {
    '070': 'UIWindowScene state restoration / NSUserActivity: no visual or numeric behaviour to measure',
    '071': 'multiple scenes: scene lifecycle only',
    '072-092, 113, 114, 116': 'system UI rendered out of process (share sheets, pickers, document pickers, etc.): not measurable unless a value is readable',
  },
};
writeFileSync(new URL('./behaviour-constants-2.json', import.meta.url), JSON.stringify(out, (k, v) => (v === undefined ? undefined : v)) + '\n');
console.log('wrote harness/behaviour-constants-2.json');
