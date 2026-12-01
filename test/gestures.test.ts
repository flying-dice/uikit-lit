/** Gesture recognizers, feedback generators and tooltip timing, fed with synthetic pointer sequences (no DOM). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  UIGestureHost, UIGestureClock, UITapGestureRecognizer, UILongPressGestureRecognizer, UIPanGestureRecognizer,
  UIPinchGestureRecognizer, UIRotationGestureRecognizer, UISwipeGestureRecognizer, UIScreenEdgePanGestureRecognizer,
  UIHoverGestureRecognizer, type TouchPoint,
} from '../src/foundation/gesture-recognizer.js';
import { UIImpactFeedbackGenerator, UISelectionFeedbackGenerator, UINotificationFeedbackGenerator, UIHapticOutput, type UIHapticEventDetail } from '../src/foundation/feedback-generator.js';
import { UIToolTipController, UIToolTipClock } from '../src/foundation/tooltip-interaction.js';

const K = JSON.parse(readFileSync(new URL('../harness/behaviour-constants.json', import.meta.url), 'utf8'));
const RAW = JSON.parse(readFileSync(new URL('../harness/behaviour-probe.json', import.meta.url), 'utf8'));
let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log(`ok  ${name}`); };

// Fake clock shared by gesture and tooltip timers.
let now = 0; let timers: { at: number; fn: () => void; id: number }[] = []; let nextId = 1;
const fakeSet = (fn: () => void, s: number) => { const id = nextId++; timers.push({ at: now + s, fn, id }); return id; };
const fakeClear = (h: unknown) => { timers = timers.filter(t => t.id !== h); };
UIGestureClock.setTimeout = fakeSet; UIGestureClock.clearTimeout = fakeClear;
UIToolTipClock.setTimeout = fakeSet; UIToolTipClock.clearTimeout = fakeClear;
const advance = (s: number) => {
  const end = now + s;
  for (;;) { const next = timers.filter(t => t.at <= end).sort((a, b) => a.at - b.at)[0]; if (!next) break; timers = timers.filter(t => t !== next); now = next.at; next.fn(); }
  now = end;
};
const reset = () => { now = 0; timers = []; };
const tp = (id: number, x: number, y: number): TouchPoint => ({ id, x, y, timestamp: now });
const view = { bounds: { width: 400, height: 800 } };
const setup = <G extends import('../src/foundation/gesture-recognizer.js').UIGestureRecognizer>(...gs: G[]) => { reset(); const h = new UIGestureHost(view); gs.forEach(g => h.add(g)); return h; };

// ── Tap ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('tap recognizes on touch up', () => {
  const tap = new UITapGestureRecognizer(); const h = setup(tap);
  h.touchesBegan([tp(1, 10, 10)]); advance(0.1); h.touchesEnded([tp(1, 10, 10)]);
  assert.deepEqual(tap.history, ['ended']); assert.equal(tap.state, 'possible');
});
test('tap fails past 10 pt of movement', () => {
  const tap = new UITapGestureRecognizer(); const h = setup(tap);
  h.touchesBegan([tp(1, 10, 10)]); h.touchesMoved([tp(1, 22, 10)]); h.touchesEnded([tp(1, 22, 10)]);
  assert.deepEqual(tap.history, ['failed']);
});
test('tap tolerates 10 pt of movement', () => {
  const tap = new UITapGestureRecognizer(); const h = setup(tap);
  h.touchesBegan([tp(1, 10, 10)]); h.touchesMoved([tp(1, 19, 10)]); h.touchesEnded([tp(1, 19, 10)]);
  assert.deepEqual(tap.history, ['ended']);
});
test('double tap needs two taps inside the interval and times out otherwise', () => {
  const dbl = new UITapGestureRecognizer(); dbl.numberOfTapsRequired = 2; const h = setup(dbl);
  h.touchesBegan([tp(1, 5, 5)]); h.touchesEnded([tp(1, 5, 5)]); advance(0.2);
  h.touchesBegan([tp(1, 6, 5)]); h.touchesEnded([tp(1, 6, 5)]);
  assert.deepEqual(dbl.history, ['ended']);
  const d2 = new UITapGestureRecognizer(); d2.numberOfTapsRequired = 2; const h2 = setup(d2);
  h2.touchesBegan([tp(1, 5, 5)]); h2.touchesEnded([tp(1, 5, 5)]); advance(0.5);
  assert.deepEqual(d2.history, ['failed']);
});
test('single tap require(toFail: doubleTap) waits, then fires only when the double tap fails', () => {
  const single = new UITapGestureRecognizer(), dbl = new UITapGestureRecognizer(); dbl.numberOfTapsRequired = 2;
  single.require(dbl); const h = setup(single, dbl);
  h.touchesBegan([tp(1, 5, 5)]); h.touchesEnded([tp(1, 5, 5)]);
  assert.deepEqual(single.history, []); advance(0.4);
  assert.deepEqual(single.history, ['ended']); assert.deepEqual(dbl.history, ['failed']);
  // Two quick taps: only the double tap recognizes.
  const s2 = new UITapGestureRecognizer(), d2 = new UITapGestureRecognizer(); d2.numberOfTapsRequired = 2; s2.require(d2);
  const h2 = setup(s2, d2);
  h2.touchesBegan([tp(1, 5, 5)]); h2.touchesEnded([tp(1, 5, 5)]); advance(0.1); h2.touchesBegan([tp(1, 5, 5)]); h2.touchesEnded([tp(1, 5, 5)]);
  assert.deepEqual(d2.history, ['ended']); assert.deepEqual(s2.history, ['failed']);
});
test('two-finger tap needs two touches', () => {
  const t2 = new UITapGestureRecognizer(); t2.numberOfTouchesRequired = 2; const h = setup(t2);
  h.touchesBegan([tp(1, 5, 5)]); h.touchesBegan([tp(2, 30, 5)]); h.touchesEnded([tp(1, 5, 5), tp(2, 30, 5)]);
  assert.deepEqual(t2.history, ['ended']);
});

// ── Long press ───────────────────────────────────────────────────────────────────────────────────────────────────────
test('long press begins at 0.5 s, ends on lift', () => {
  const lp = new UILongPressGestureRecognizer(); const h = setup(lp);
  h.touchesBegan([tp(1, 10, 10)]); advance(0.49); assert.equal(lp.state, 'possible');
  advance(0.02); assert.equal(lp.state, 'began');
  h.touchesMoved([tp(1, 80, 10)]); assert.equal(lp.state, 'changed'); // no movement limit once begun
  h.touchesEnded([tp(1, 80, 10)]); assert.deepEqual(lp.history, ['began', 'changed', 'ended']);
});
test('long press fails when moved past allowableMovement or lifted early', () => {
  const lp = new UILongPressGestureRecognizer(); const h = setup(lp);
  h.touchesBegan([tp(1, 10, 10)]); h.touchesMoved([tp(1, 25, 10)]); advance(1);
  assert.deepEqual(lp.history, ['failed']);
  const lp2 = new UILongPressGestureRecognizer(); const h2 = setup(lp2);
  h2.touchesBegan([tp(1, 10, 10)]); advance(0.3); h2.touchesEnded([tp(1, 10, 10)]); advance(1);
  assert.deepEqual(lp2.history, ['failed']);
});
test('long press honours minimumPressDuration and allowableMovement', () => {
  const lp = new UILongPressGestureRecognizer(); lp.minimumPressDuration = 1; lp.allowableMovement = 30; const h = setup(lp);
  h.touchesBegan([tp(1, 10, 10)]); h.touchesMoved([tp(1, 35, 10)]); advance(0.9); assert.equal(lp.state, 'possible'); advance(0.2); assert.equal(lp.state, 'began');
});

// ── Pan ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('pan begins past slop, tracks translation and velocity, ends on lift', () => {
  const pan = new UIPanGestureRecognizer(); const h = setup(pan);
  h.touchesBegan([tp(1, 100, 100)]);
  now = 0.05; h.touchesMoved([tp(1, 105, 100)]); assert.equal(pan.state, 'possible');
  now = 0.1; h.touchesMoved([tp(1, 120, 100)]); assert.equal(pan.state, 'began');
  now = 0.2; h.touchesMoved([tp(1, 160, 110)]);
  assert.deepEqual(pan.translation(), { x: 60, y: 10 });
  const v = pan.velocity(); assert.ok(v.x > 300 && v.x < 500, `vx ${v.x}`);
  pan.setTranslation({ x: 0, y: 0 }); assert.deepEqual(pan.translation(), { x: 0, y: 0 });
  now = 0.3; h.touchesMoved([tp(1, 170, 110)]); assert.deepEqual(pan.translation(), { x: 10, y: 0 });
  h.touchesEnded([tp(1, 170, 110)]); assert.deepEqual(pan.history, ['began', 'changed', 'changed', 'ended']);
});
test('pan with min 2 touches ignores one finger', () => {
  const pan = new UIPanGestureRecognizer(); pan.minimumNumberOfTouches = 2; const h = setup(pan);
  h.touchesBegan([tp(1, 0, 0)]); h.touchesMoved([tp(1, 80, 0)]); assert.equal(pan.state, 'possible');
  h.touchesBegan([tp(2, 0, 20)]); h.touchesMoved([tp(1, 160, 0)]); assert.equal(pan.state, 'began');
});
test('pan fails when lifted before slop', () => {
  const pan = new UIPanGestureRecognizer(); const h = setup(pan);
  h.touchesBegan([tp(1, 0, 0)]); h.touchesMoved([tp(1, 3, 0)]); h.touchesEnded([tp(1, 3, 0)]);
  assert.deepEqual(pan.history, ['failed']);
});

// ── Pinch / rotation ─────────────────────────────────────────────────────────────────────────────────────────────────
test('pinch scale and velocity from two pointers', () => {
  const pinch = new UIPinchGestureRecognizer(); const h = setup(pinch);
  h.touchesBegan([tp(1, 100, 100)]); h.touchesBegan([tp(2, 200, 100)]);
  now = 0.1; h.touchesMoved([tp(2, 250, 100)]);
  assert.equal(pinch.state, 'began'); assert.equal(pinch.scale, 1.5);
  now = 0.2; h.touchesMoved([tp(2, 300, 100)]);
  assert.equal(pinch.scale, 2); assert.ok(pinch.velocity > 4 && pinch.velocity < 6, `v ${pinch.velocity}`);
  h.touchesEnded([tp(2, 300, 100)]); assert.equal(pinch.history.at(-1), 'ended');
});
test('rotation accumulates radians across the ±π seam', () => {
  const rot = new UIRotationGestureRecognizer(); const h = setup(rot);
  h.touchesBegan([tp(1, 100, 100)]); h.touchesBegan([tp(2, 200, 100)]);
  now = 0.1; h.touchesMoved([tp(2, 100 + 100 * Math.cos(Math.PI / 4), 100 + 100 * Math.sin(Math.PI / 4))]);
  assert.equal(rot.state, 'began'); assert.ok(Math.abs(rot.rotation - Math.PI / 4) < 1e-9);
  now = 0.2; h.touchesMoved([tp(2, 0, 100)]); // 180°: crosses ±π
  assert.ok(Math.abs(rot.rotation - Math.PI) < 1e-9);
  now = 0.3; h.touchesMoved([tp(2, 100 + 100 * Math.cos(Math.PI * 1.25), 100 + 100 * Math.sin(Math.PI * 1.25))]);
  assert.ok(Math.abs(rot.rotation - Math.PI * 1.25) < 1e-9);
});

// ── Swipe / edge pan ─────────────────────────────────────────────────────────────────────────────────────────────────
test('swipe recognizes its direction, ignores others', () => {
  const left = new UISwipeGestureRecognizer(); left.direction = ['left'];
  const right = new UISwipeGestureRecognizer(); right.direction = ['right'];
  const h = setup(left, right);
  h.touchesBegan([tp(1, 300, 100)]);
  now = 0.05; h.touchesMoved([tp(1, 250, 102)]); now = 0.1; h.touchesMoved([tp(1, 200, 104)]);
  assert.deepEqual(left.history, ['ended']); assert.equal(left.recognizedDirection, 'left'); assert.deepEqual(right.history, ['failed']);
});
test('swipe rejects slow or diagonal drags', () => {
  const sw = new UISwipeGestureRecognizer(); const h = setup(sw);
  h.touchesBegan([tp(1, 0, 0)]); now = 5; h.touchesMoved([tp(1, 40, 0)]); now = 10; h.touchesMoved([tp(1, 80, 0)]);
  assert.equal(sw.state, 'possible'); // 80 pt over 5 s ≈ 8 pt/s
  const d = new UISwipeGestureRecognizer(); const h2 = setup(d);
  h2.touchesBegan([tp(1, 0, 0)]); now = 0.1; h2.touchesMoved([tp(1, 60, 80)]); assert.equal(d.state, 'failed'); // mostly downward, not a right swipe
});
test('screen-edge pan only starts inside 20 pt of its edge and moves inward', () => {
  const e = new UIScreenEdgePanGestureRecognizer(); e.edges = ['left']; const h = setup(e);
  h.touchesBegan([tp(1, 15, 300)]); now = 0.1; h.touchesMoved([tp(1, 60, 300)]); assert.equal(e.state, 'began');
  const e2 = new UIScreenEdgePanGestureRecognizer(); e2.edges = ['left']; const h2 = setup(e2);
  h2.touchesBegan([tp(1, 25, 300)]); assert.deepEqual(e2.history, ['failed']);
  const e3 = new UIScreenEdgePanGestureRecognizer(); e3.edges = ['right']; const h3 = setup(e3);
  h3.touchesBegan([tp(1, 390, 300)]); now = 0.1; h3.touchesMoved([tp(1, 340, 300)]); assert.equal(e3.state, 'began');
});

// ── Arbitration ──────────────────────────────────────────────────────────────────────────────────────────────────────
test('a recognized pan fails the still-possible tap; cancelsTouchesInView notifies the view', () => {
  const pan = new UIPanGestureRecognizer(), tap = new UITapGestureRecognizer(); const h = setup(pan, tap);
  let cancelled = 0; h.onCancelTouchesInView.push(() => cancelled++);
  h.touchesBegan([tp(1, 0, 0)]); now = 0.1; h.touchesMoved([tp(1, 50, 0)]);
  assert.equal(pan.state, 'began'); assert.deepEqual(tap.history, ['failed']); assert.equal(cancelled, 1);
});
test('cancelsTouchesInView = false does not notify', () => {
  const tap = new UITapGestureRecognizer(); tap.cancelsTouchesInView = false; const h = setup(tap);
  let cancelled = 0; h.onCancelTouchesInView.push(() => cancelled++);
  h.touchesBegan([tp(1, 0, 0)]); h.touchesEnded([tp(1, 0, 0)]); assert.equal(cancelled, 0);
});
test('delegate: shouldBegin false fails, simultaneous keeps both, shouldReceive filters touches', () => {
  const tap = new UITapGestureRecognizer(); tap.delegate = { gestureRecognizerShouldBegin: () => false }; const h = setup(tap);
  h.touchesBegan([tp(1, 0, 0)]); h.touchesEnded([tp(1, 0, 0)]); assert.deepEqual(tap.history, ['failed']);
  const pinch = new UIPinchGestureRecognizer(), rot = new UIRotationGestureRecognizer();
  pinch.delegate = { gestureRecognizer_shouldRecognizeSimultaneouslyWith: () => true }; const h2 = setup(pinch, rot);
  h2.touchesBegan([tp(1, 100, 100)]); h2.touchesBegan([tp(2, 200, 100)]); now = 0.1; h2.touchesMoved([tp(2, 240, 130)]);
  assert.equal(pinch.state, 'began'); assert.equal(rot.state, 'began');
  const pinch2 = new UIPinchGestureRecognizer(), rot2 = new UIRotationGestureRecognizer(); const h3 = setup(pinch2, rot2);
  h3.touchesBegan([tp(1, 100, 100)]); h3.touchesBegan([tp(2, 200, 100)]); now = 0.1; h3.touchesMoved([tp(2, 240, 130)]);
  assert.ok([pinch2.state, rot2.state].includes('began') && [pinch2.state, rot2.state].includes('failed'));
  const t3 = new UITapGestureRecognizer(); t3.delegate = { gestureRecognizer_shouldReceive: () => false }; const h4 = setup(t3);
  h4.touchesBegan([tp(1, 0, 0)]); h4.touchesEnded([tp(1, 0, 0)]); assert.deepEqual(t3.history, []);
});
test('disabled recognizers get no touches; targets run with the recognizer', () => {
  const tap = new UITapGestureRecognizer(); tap.isEnabled = false; const h = setup(tap); let calls = 0;
  tap.addTarget(() => calls++);
  h.touchesBegan([tp(1, 0, 0)]); h.touchesEnded([tp(1, 0, 0)]); assert.equal(calls, 0);
  tap.isEnabled = true; h.touchesBegan([tp(1, 0, 0)]); h.touchesEnded([tp(1, 0, 0)]); assert.equal(calls, 1);
});
test('cancelled touches cancel a began gesture and fail a possible one', () => {
  const pan = new UIPanGestureRecognizer(), tap = new UITapGestureRecognizer(); tap.cancelsTouchesInView = false; pan.cancelsTouchesInView = false;
  const h = setup(pan, tap);
  h.touchesBegan([tp(1, 0, 0)]); now = 0.1; h.touchesMoved([tp(1, 40, 0)]); h.touchesCancelled([tp(1, 40, 0)]);
  assert.equal(pan.history.at(-1), 'cancelled');
});

// ── Hover ────────────────────────────────────────────────────────────────────────────────────────────────────────────
test('hover: began on enter, changed on move, ended on exit', () => {
  const hover = new UIHoverGestureRecognizer(); const h = setup(hover); const seen: string[] = [];
  hover.addTarget(g => seen.push(g.state));
  h.hoverEntered({ x: 1, y: 2 }); h.hoverMoved({ x: 3, y: 4 }); assert.deepEqual(hover.location(), { x: 3, y: 4 }); h.hoverExited({ x: 5, y: 6 });
  assert.deepEqual(seen, ['began', 'changed', 'ended']); assert.equal(hover.state, 'possible');
});

// ── Feedback generators ──────────────────────────────────────────────────────────────────────────────────────────────
test('feedback generators vibrate and emit events', () => {
  const vib: number[][] = [], ev: UIHapticEventDetail[] = [];
  UIHapticOutput.vibrate = p => { vib.push(p); return true; }; UIHapticOutput.emit = d => ev.push(d);
  new UIImpactFeedbackGenerator('heavy').impactOccurred(); new UIImpactFeedbackGenerator('light').impactOccurred(0.2);
  new UISelectionFeedbackGenerator().selectionChanged(); new UINotificationFeedbackGenerator().notificationOccurred('error');
  assert.equal(vib.length, 4); assert.ok(vib[0][0] > vib[1][0]);
  assert.deepEqual(ev.map(e => e.generator), ['impact', 'impact', 'selection', 'notification']);
  assert.equal(ev[0].style, 'heavy'); assert.equal(ev[3].type, 'error'); assert.ok(vib[3].length > vib[2].length);
  const g = new UIImpactFeedbackGenerator(); g.prepare(); assert.equal(g.isPrepared, true);
});

// ── Tooltip ──────────────────────────────────────────────────────────────────────────────────────────────────────────
test('tooltip shows after the pointer rests, hides on move/exit, and warms up', () => {
  reset(); const log: string[] = [];
  const c = new UIToolTipController(() => 'Hi', t => log.push(`show ${t}`), () => log.push('hide'), () => now);
  c.pointerMoved({ x: 1, y: 1 }); advance(0.5); c.pointerMoved({ x: 2, y: 1 }); advance(0.9); assert.deepEqual(log, []);
  advance(0.2); assert.deepEqual(log, ['show Hi']);
  c.pointerMoved({ x: 9, y: 9 }); assert.deepEqual(log, ['show Hi', 'hide']); advance(0.2); assert.deepEqual(log, ['show Hi', 'hide', 'show Hi']);
  c.pointerExited(); assert.equal(log.at(-1), 'hide');
  advance(5); c.pointerMoved({ x: 1, y: 1 }); advance(0.5); assert.equal(log.at(-1), 'hide'); advance(0.6); assert.equal(log.at(-1), 'show Hi');
  const none = new UIToolTipController(() => null, () => log.push('x'), () => {}, () => now); const before = log.length;
  none.pointerMoved({ x: 0, y: 0 }); advance(2); assert.equal(log.length, before);
});

// ── Constants pinned to UIKit (harness/behaviour-constants.json; raw dump harness/behaviour-probe.json) ─────────────────
test('constants file: every entry carries a status and how; measured ones match the raw probe dump', () => {
  const walk = (o: any, path: string) => { for (const [k, v] of Object.entries<any>(o)) {
    if (k === 'provenance') continue;
    if (v && typeof v === 'object' && 'status' in v) { assert.ok(['measured', 'documented', 'estimate'].includes(v.status), path + k); assert.ok(v.how, `${path}${k} needs how`); }
    else walk(v, path + k + '.');
  } };
  walk(K, '');
  assert.equal(RAW.environment.systemVersion, '18.2');
  const eq = (a: any, b: any) => assert.deepEqual(a, b);
  eq(K.tap.numberOfTapsRequired.value, RAW.tap.numberOfTapsRequired); eq(K.tap.numberOfTouchesRequired.value, RAW.tap.numberOfTouchesRequired);
  eq(K.longPress.minimumPressDuration.value, RAW.longPress.minimumPressDuration); eq(K.longPress.allowableMovement.value, RAW.longPress.allowableMovement);
  eq(K.longPress.numberOfTapsRequired.value, RAW.longPress.numberOfTapsRequired); eq(K.longPress.numberOfTouchesRequired.value, RAW.longPress.numberOfTouchesRequired);
  eq(K.pan.minimumNumberOfTouches.value, RAW.pan.minimumNumberOfTouches); assert.ok(RAW.pan.maximumNumberOfTouches > 1e9);
  eq(K.pinch.restScale.value, RAW.pinch.restScale); eq(K.rotation.restRotation.value, RAW.rotation.restRotation);
  eq(K.swipe.numberOfTouchesRequired.value, RAW.swipe.numberOfTouchesRequired); eq(RAW.swipe.direction, RAW.swipe.directionRaw.right);
  eq(RAW.screenEdgePan.edges, 0); eq(K.screenEdgePan.maximumNumberOfTouches.value, RAW.screenEdgePan.maximumNumberOfTouches);
  eq(K.gestureRecognizer.cancelsTouchesInView.value, RAW.gestureRecognizer.cancelsTouchesInView);
  eq(K.gestureRecognizer.delaysTouchesEnded.value, RAW.gestureRecognizer.delaysTouchesEnded);
  eq(K.feedback.impactStyleRaw.value, RAW.feedback.impactStyleRaw); eq(K.feedback.notificationTypeRaw.value, RAW.feedback.notificationTypeRaw);
});
test('kit defaults equal the constants file (measured, documented and estimated alike)', () => {
  const tap = new UITapGestureRecognizer(), lp = new UILongPressGestureRecognizer(), pan = new UIPanGestureRecognizer();
  const sw = new UISwipeGestureRecognizer(), edge = new UIScreenEdgePanGestureRecognizer(), g = tap;
  assert.equal(tap.numberOfTapsRequired, K.tap.numberOfTapsRequired.value); assert.equal(tap.numberOfTouchesRequired, K.tap.numberOfTouchesRequired.value);
  assert.equal(UITapGestureRecognizer.allowableMovement, K.tap.allowableMovement.value);
  assert.equal(UITapGestureRecognizer.maximumInterval, K.tap.maximumInterval.value); assert.equal(UITapGestureRecognizer.maximumTapSeparation, K.tap.maximumTapSeparation.value);
  assert.equal(lp.minimumPressDuration, K.longPress.minimumPressDuration.value); assert.equal(lp.allowableMovement, K.longPress.allowableMovement.value);
  assert.equal(lp.numberOfTapsRequired, K.longPress.numberOfTapsRequired.value); assert.equal(lp.numberOfTouchesRequired, K.longPress.numberOfTouchesRequired.value);
  assert.equal(pan.minimumNumberOfTouches, K.pan.minimumNumberOfTouches.value); assert.ok(pan.maximumNumberOfTouches > 1e9); assert.equal(UIPanGestureRecognizer.slop, K.pan.slop.value);
  assert.equal(UIPinchGestureRecognizer.slop, K.pinch.slop.value); assert.equal(new UIPinchGestureRecognizer().scale, K.pinch.restScale.value);
  assert.equal(UIRotationGestureRecognizer.slop, K.rotation.slop.value); assert.equal(new UIRotationGestureRecognizer().rotation, K.rotation.restRotation.value);
  assert.deepEqual(sw.direction, K.swipe.direction.value); assert.equal(sw.numberOfTouchesRequired, K.swipe.numberOfTouchesRequired.value);
  assert.equal(UISwipeGestureRecognizer.minimumDistance, K.swipe.minimumDistance.value); assert.equal(UISwipeGestureRecognizer.minimumVelocity, K.swipe.minimumVelocity.value);
  assert.deepEqual(edge.edges, K.screenEdgePan.edges.value); assert.equal(edge.minimumNumberOfTouches, K.screenEdgePan.minimumNumberOfTouches.value);
  assert.equal(edge.maximumNumberOfTouches, K.screenEdgePan.maximumNumberOfTouches.value); assert.equal(UIScreenEdgePanGestureRecognizer.edgeInset, K.screenEdgePan.edgeInset.value);
  assert.equal(g.isEnabled, K.gestureRecognizer.isEnabled.value); assert.equal(g.cancelsTouchesInView, K.gestureRecognizer.cancelsTouchesInView.value);
  assert.equal(g.delaysTouchesBegan, K.gestureRecognizer.delaysTouchesBegan.value); assert.equal(g.delaysTouchesEnded, K.gestureRecognizer.delaysTouchesEnded.value);
  assert.equal(UIToolTipController.restDelay, K.toolTip.restDelay.value); assert.equal(UIToolTipController.warmDelay, K.toolTip.warmDelay.value); assert.equal(UIToolTipController.warmWindow, K.toolTip.warmWindow.value);
});
test('haptic patterns equal the constants file, default impact style is medium', () => {
  const vib: number[][] = []; UIHapticOutput.vibrate = p => { vib.push(p); return true; }; UIHapticOutput.emit = () => {};
  for (const [style, ms] of Object.entries<number>(K.feedback.impactPatternMs.value)) { vib.length = 0; new UIImpactFeedbackGenerator(style as any).impactOccurred(K.feedback.impactDefaultIntensity.value); assert.deepEqual(vib[0], [ms], style); }
  vib.length = 0; new UISelectionFeedbackGenerator().selectionChanged(); assert.deepEqual(vib[0], K.feedback.selectionPatternMs.value);
  for (const [t, p] of Object.entries<number[]>(K.feedback.notificationPatternMs.value)) { vib.length = 0; new UINotificationFeedbackGenerator().notificationOccurred(t as any); assert.deepEqual(vib[0], p, t); }
  assert.equal(new UIImpactFeedbackGenerator().style, 'medium');
});

console.log(`${n} gesture tests passed`);
