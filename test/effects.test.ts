/**
 * Behaviour tests for UIViewPropertyAnimator, UIDynamicAnimator, UIBlurEffect and the drag / drop interaction state
 * machine. Everything runs on a manual clock; no DOM.
 */
import assert from 'node:assert/strict';
import { UIViewPropertyAnimator, UICubicTimingParameters, UISpringTimingParameters, cubicBezierValue, type UIAnimationScheduler } from '../src/foundation/view-property-animator.js';
import { UIRefreshControlModel, refreshMetrics } from '../src/foundation/refresh-model.js';
import { UIDynamicAnimator, UIDynamicElement, UIGravityBehavior, UICollisionBehavior, UIDynamicItemBehavior, UIAttachmentBehavior, UIPushBehavior, UISnapBehavior } from '../src/foundation/dynamic-animator.js';
import { UIBlurEffect, UIVibrancyEffect } from '../src/foundation/blur-effect.js';
import { blurEffectStyles } from '../src/tokens/materials.js';
import { UIDragInteraction, UIDropInteraction, UIDropProposal, setDropHitTest } from '../src/components/organisms/drag-drop-interaction.js';
import { UIContextMenuInteraction } from '../src/components/organisms/context-menu-interaction.js';
import { UIContextMenuConfiguration } from '../src/foundation/menu.js';
import { UIEditMenuInteraction, UIEditMenuConfiguration, usesEditMenuBar } from '../src/foundation/edit-menu-interaction.js';
import { editMenuBarActions, editMenuBarPages } from '../src/components/organisms/edit-menu-bar.js';
import { UIMenu, UIMenuAction } from '../src/foundation/menu.js';

let n = 0;
const test = async (name: string, fn: () => void | Promise<void>) => { await fn(); n++; console.log(`ok  ${name}`); };

/** A manual clock: tick(seconds) runs one frame that many seconds later. */
class ManualClock implements UIAnimationScheduler {
  now = 0; #cb: ((t: number) => void) | null = null;
  request(cb: (t: number) => void) { this.#cb = cb; return 1; }
  cancel() { this.#cb = null; }
  tick(dt: number) { this.now += dt; const cb = this.#cb; this.#cb = null; cb?.(this.now); }
  run(seconds: number, frame = 1 / 60) { for (let t = 0; t < seconds - 1e-9; t += frame) this.tick(frame); }
  get pending() { return this.#cb !== null; }
}
const clock = new ManualClock();
UIViewPropertyAnimator.scheduler = clock;
const near = (a: number, b: number, eps = 1e-3) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);

// ── UIViewPropertyAnimator ──────────────────────────────────────────────────
await test('cubic bezier matches CSS ease-in-out at known points', () => {
  near(cubicBezierValue(0.42, 0, 0.58, 1, 0.5), 0.5, 1e-4);
  near(cubicBezierValue(0, 0, 1, 1, 0.3), 0.3, 1e-5);
  assert.equal(new UICubicTimingParameters('easeIn').value(0), 0);
  assert.equal(new UICubicTimingParameters('easeIn').value(1), 1);
  assert.ok(new UICubicTimingParameters('easeIn').value(0.5) < 0.5);
  assert.ok(new UICubicTimingParameters('easeOut').value(0.5) > 0.5);
});
await test('animator runs to the end, calls completions with .end and goes inactive', () => {
  const seen: number[] = []; const done: string[] = [];
  const a = new UIViewPropertyAnimator(1, 'linear', (p) => seen.push(p));
  a.addCompletion((pos) => done.push(pos));
  assert.equal(a.state, 'inactive');
  a.startAnimation();
  assert.equal(a.state, 'active'); assert.ok(a.isRunning);
  clock.run(2);
  assert.deepEqual(done, ['end']);
  assert.equal(a.state, 'inactive'); assert.ok(!a.isRunning);
  assert.equal(seen[seen.length - 1], 1);
  assert.ok(seen.every((v, i) => i === 0 || v >= seen[i - 1]));
});
await test('pause holds progress; fractionComplete scrubs; continue finishes', () => {
  let p = -1; const done: string[] = [];
  const a = new UIViewPropertyAnimator(1, 'linear', (v) => { p = v; });
  a.addCompletion((pos) => done.push(pos));
  a.startAnimation(); clock.run(0.5);
  a.pauseAnimation();
  const held = a.fractionComplete; near(held, 0.5, 0.03);
  clock.run(1); near(a.fractionComplete, held, 1e-9);
  assert.equal(a.state, 'active'); assert.ok(!a.isRunning);
  a.fractionComplete = 0.25; near(p, 0.25, 1e-9);
  a.continueAnimation(); clock.run(1);
  assert.deepEqual(done, ['end']); assert.equal(p, 1);
});
await test('reversing runs back to the start and completes at .start', () => {
  let p = -1; const done: string[] = [];
  const a = new UIViewPropertyAnimator(1, 'linear', (v) => { p = v; });
  a.addCompletion((pos) => done.push(pos));
  a.startAnimation(); clock.run(0.6); a.pauseAnimation();
  a.isReversed = true;
  near(a.fractionComplete, 1 - 0.6, 0.03);
  a.continueAnimation(); clock.run(2);
  assert.deepEqual(done, ['start']); assert.equal(p, 0);
});
await test('stopAnimation(false) is stopped until finishAnimation(at:); stopAnimation(true) is inactive without completions', () => {
  const done: string[] = [];
  const a = new UIViewPropertyAnimator(1, 'linear', () => {});
  a.addCompletion((pos) => done.push(pos));
  a.startAnimation(); clock.run(0.3);
  a.stopAnimation(false);
  assert.equal(a.state, 'stopped'); assert.deepEqual(done, []);
  a.finishAnimation('current');
  assert.deepEqual(done, ['current']); assert.equal(a.state, 'inactive');
  const b = new UIViewPropertyAnimator(1, 'linear', () => {});
  b.addCompletion((pos) => done.push(pos));
  b.startAnimation(); clock.run(0.3); b.stopAnimation(true);
  assert.equal(b.state, 'inactive'); assert.deepEqual(done, ['current']);
});
await test('finishAnimation(at: .end) jumps to the end values', () => {
  let p = 0;
  const a = new UIViewPropertyAnimator(1, 'easeInOut', (v) => { p = v; });
  a.startAnimation(); clock.run(0.2); a.stopAnimation(false); a.finishAnimation('end');
  assert.equal(p, 1);
});
await test('delay holds the start; durationFactor shortens the continued run; animate() interpolates styles', () => {
  const el = { style: { opacity: '1', left: '0px' } as Record<string, string> };
  const a = new UIViewPropertyAnimator(1, 'linear');
  a.animate(el, { opacity: 0, left: '100px' });
  a.startAnimation(0.5); clock.run(0.4);
  assert.equal(el.style.left, '0px');
  clock.run(0.6); near(parseFloat(el.style.left), 50, 8); near(parseFloat(el.style.opacity), 0.5, 0.08);
  a.pauseAnimation(); a.continueAnimation(null, 0.25); clock.run(0.3);
  assert.equal(el.style.left, '100px'); assert.equal(a.state, 'inactive');
});
await test('spring timing overshoots when underdamped and settles to 1', () => {
  const s = new UISpringTimingParameters({ dampingRatio: 0.4 });
  let max = 0; for (let t = 0; t <= 1; t += 0.01) max = Math.max(max, s.value(t));
  assert.ok(max > 1.05); near(s.value(1), 1, 1e-9);
  const critical = new UISpringTimingParameters({ dampingRatio: 1 });
  let over = 0; for (let t = 0; t <= 1; t += 0.01) over = Math.max(over, critical.value(t));
  assert.ok(over < 1.01);
});

// ── UIDynamicAnimator ──────────────────────────────────────────────────────
await test('gravity falls 0.5 g t^2 (g = 1000 pt/s^2)', () => {
  const item = new UIDynamicElement({ x: 0, y: 0, width: 10, height: 10 });
  const animator = new UIDynamicAnimator({ width: 400, height: 10000 });
  animator.addBehavior(new UIGravityBehavior([item]));
  animator.stop(); animator.step(0.5);
  near(item.center.y - 5, 0.5 * 1000 * 0.25, 5);
  near(item.center.x, 5, 1e-9);
});
await test('gravity angle and magnitude steer the fall', () => {
  const item = new UIDynamicElement({ x: 0, y: 0, width: 10, height: 10 });
  const animator = new UIDynamicAnimator(null); const g = new UIGravityBehavior([item]); g.angle = 0; g.magnitude = 2;
  animator.addBehavior(g); animator.stop(); animator.step(0.25);
  near(item.center.x - 5, 0.5 * 2000 * 0.0625, 5); near(item.center.y, 5, 1e-9);
});
await test('collision with the reference bounds stops a falling item on the floor (elasticity 0)', () => {
  const item = new UIDynamicElement({ x: 50, y: 0, width: 20, height: 20 });
  const animator = new UIDynamicAnimator({ width: 200, height: 300 });
  const c = new UICollisionBehavior([item]); c.translatesReferenceBoundsIntoBoundary = true;
  animator.addBehavior(new UIGravityBehavior([item])); animator.addBehavior(c); animator.stop();
  const began: (string | null)[] = []; c.collisionDelegate = { beganContactWithItemBoundary: (_b, _i, id) => began.push(id) };
  animator.step(2);
  near(item.center.y, 290, 0.5); assert.ok(began.length >= 1);
  assert.ok(animator.step(0.1));       // at rest
  animator.step(1); near(item.center.y, 290, 0.5);
});
await test('elasticity bounces and decays', () => {
  const item = new UIDynamicElement({ x: 50, y: 0, width: 20, height: 20 });
  const animator = new UIDynamicAnimator({ width: 200, height: 300 });
  const c = new UICollisionBehavior([item]); c.translatesReferenceBoundsIntoBoundary = true;
  const props = new UIDynamicItemBehavior([item]); props.elasticity = 0.7;
  animator.addBehavior(new UIGravityBehavior([item])); animator.addBehavior(c); animator.addBehavior(props); animator.stop();
  let minAfterHit = 290, hit = false;
  for (let i = 0; i < 400; i++) { animator.step(1 / 60); if (item.center.y >= 289.5) hit = true; else if (hit) minAfterHit = Math.min(minAfterHit, item.center.y); }
  assert.ok(hit); assert.ok(minAfterHit < 280, `bounced to ${minAfterHit}`);
});
await test('custom boundary segment catches an item; two items collide and exchange momentum', () => {
  const item = new UIDynamicElement({ x: 40, y: 0, width: 20, height: 20 });
  const animator = new UIDynamicAnimator(null);
  const c = new UICollisionBehavior([item]); c.addBoundary('shelf', { x: 0, y: 100 }, { x: 100, y: 100 });
  animator.addBehavior(new UIGravityBehavior([item])); animator.addBehavior(c); animator.stop(); animator.step(1.5);
  near(item.center.y, 90, 0.5);
  const a = new UIDynamicElement({ x: 0, y: 0, width: 10, height: 10 }), b = new UIDynamicElement({ x: 30, y: 0, width: 10, height: 10 });
  const w = new UIDynamicAnimator(null); const col = new UICollisionBehavior([a, b]);
  const ib = new UIDynamicItemBehavior([a, b]); ib.elasticity = 1;
  w.addBehavior(col); w.addBehavior(ib); w.stop();
  ib.addLinearVelocity({ x: 100, y: 0 }, a);
  w.step(0.6);
  assert.ok(w.velocity(a).x < 5 && w.velocity(b).x > 80, `${w.velocity(a).x} ${w.velocity(b).x}`);
});
await test('attachment spring pulls an item to its anchor; rigid rod keeps the length', () => {
  const item = new UIDynamicElement({ x: 90, y: -5, width: 10, height: 10 });
  const w = new UIDynamicAnimator(null);
  const att = new UIAttachmentBehavior(item, { x: 0, y: 0 }); att.length = 0; att.frequency = 2; att.damping = 1;
  w.addBehavior(att); w.stop(); w.step(3);
  assert.ok(Math.hypot(item.center.x, item.center.y) < 1);
  const bob = new UIDynamicElement({ x: 100, y: 0, width: 10, height: 10 });
  const w2 = new UIDynamicAnimator(null); const rod = new UIAttachmentBehavior(bob, { x: 0, y: 0 });
  const len = rod.length; w2.addBehavior(rod); w2.addBehavior(new UIGravityBehavior([bob])); w2.stop(); w2.step(1);
  near(Math.hypot(bob.center.x, bob.center.y), len, 1);
});
await test('push impulse changes velocity once; snap settles at its point', () => {
  const item = new UIDynamicElement({ x: 0, y: 0, width: 100, height: 100 });
  const w = new UIDynamicAnimator(null); const push = new UIPushBehavior('instantaneous', [item]); push.pushDirection = { x: 1, y: 0 };
  w.addBehavior(push); w.stop(); w.step(1 / 60);
  near(w.velocity(item).x, 100 / 1, 1); assert.equal(push.active, false);
  w.step(0.1); near(w.velocity(item).x, 100 * Math.exp(-UIDynamicAnimator.implicitResistance * 0.1), 0.5);   // only UIKit's implicit damping acts
  const s = new UIDynamicElement({ x: 0, y: 0, width: 10, height: 10 });
  const w2 = new UIDynamicAnimator(null); w2.addBehavior(new UISnapBehavior(s, { x: 200, y: 120 })); w2.stop(); w2.step(4);
  near(s.center.x, 200, 1); near(s.center.y, 120, 1);
});
await test('behaviors report their action each step and removeBehavior stops them', () => {
  const item = new UIDynamicElement({ x: 0, y: 0, width: 10, height: 10 });
  const w = new UIDynamicAnimator(null); const g = new UIGravityBehavior([item]); let calls = 0; g.action = () => { calls++; };
  w.addBehavior(g); w.stop(); w.step(0.1); assert.ok(calls >= 12);
  w.removeBehavior(g); const y = item.center.y; w.step(0.5);
  // the item keeps its velocity (no behavior changes it) but gravity no longer accelerates it
  assert.equal(calls >= 12, true); assert.ok(item.center.y - y < 0.5 * 1000 * 0.1 * 0.5 + 40);
});

// ── UIBlurEffect ───────────────────────────────────────────────────────────
await test('every UIBlurEffect.Style resolves a recipe in both appearances and splits into blur + tint', () => {
  for (const s of blurEffectStyles) {
    const e = new UIBlurEffect(s);
    for (const dark of [false, true]) {
      const r = e.recipe(dark); assert.ok(r.blurRadius > 0, s);
      const l = e.layers(dark); assert.match(l.blur, /blur\(/); assert.ok(l.tint.length > 0);
    }
  }
  assert.throws(() => new UIBlurEffect('nope' as never));
});
await test('fixed-appearance styles ignore the trait collection; system materials follow it', () => {
  assert.equal(new UIBlurEffect('systemMaterialDark').forcedAppearance, 'dark');
  assert.equal(new UIBlurEffect('extraLight').forcedAppearance, 'light');
  assert.equal(new UIBlurEffect('systemMaterial').forcedAppearance, null);
  const dk = new UIBlurEffect('systemMaterialDark');
  assert.equal(dk.css(false).background, dk.css(true).background);
  const m = new UIBlurEffect('systemMaterial');
  assert.ok(m.css(false).backdrop !== m.css(true).backdrop || m.css(false).background !== m.css(true).background);
  assert.ok(new UIBlurEffect('systemUltraThinMaterial').recipe(false).blurRadius > 0);
  assert.equal(UIVibrancyEffect.effect(m, 'secondaryLabel').blurEffect, m);
});

// ── UIDragInteraction / UIDropInteraction ──────────────────────────────────
const item = (s: string) => ({ itemProvider: { object: s }, localObject: s }) as never;
const rect = (l: number, t: number, w: number, h: number) => ({ left: l, top: t, right: l + w, bottom: t + h, width: w, height: h, getBoundingClientRect() { return this; } });
const makeDrop = (log: string[], proposal: () => UIDropProposal, box: ReturnType<typeof rect>) => {
  const d = new UIDropInteraction({
    canHandle: () => true,
    sessionDidEnter: () => log.push('enter'),
    sessionDidUpdate: () => proposal(),
    sessionDidExit: () => log.push('exit'),
    performDrop: (_i, s) => log.push('drop:' + s.items.map((x) => x.localObject).join(',')),
    concludeDrop: () => log.push('conclude'),
    sessionDidEnd: () => log.push('end'),
  });
  (d as unknown as { view: unknown }).view = box;
  return d;
};
await test('drag over a drop target: enter, update, drop with the items, end; source learns the operation', () => {
  const log: string[] = [];
  const box = rect(100, 100, 100, 100);
  const drop = makeDrop(log, () => new UIDropProposal('copy'), box);
  setDropHitTest((p) => (p.x >= 100 && p.x < 200 && p.y >= 100 && p.y < 200 ? [drop] : []));
  let ended: string | null = null;
  const drag = new UIDragInteraction({ itemsForBeginning: () => [item('a'), item('b')], sessionWillBegin: () => log.push('will'), sessionDidEnd: (_i, _s, op) => { ended = op; } });
  const c = drag.begin({ x: 10, y: 10 })!;
  assert.ok(c); assert.equal(drag.coordinator, c);
  c.move({ x: 50, y: 50 }); assert.deepEqual(log, ['will']);
  c.move({ x: 150, y: 150 }); c.move({ x: 160, y: 160 });
  assert.equal(c.operation, 'copy');
  assert.equal(c.drop({ x: 160, y: 160 }), 'copy');
  assert.deepEqual(log, ['will', 'enter', 'drop:a,b', 'conclude', 'end']);
  assert.equal(ended, 'copy'); assert.equal(drag.coordinator, null);
});
await test('no items cancels the drag; a cancel proposal or a miss drops nowhere; leaving exits', () => {
  const log: string[] = [];
  const drop = makeDrop(log, () => new UIDropProposal('cancel'), rect(0, 0, 50, 50));
  setDropHitTest((p) => (p.x < 50 && p.y < 50 ? [drop] : []));
  const none = new UIDragInteraction({ itemsForBeginning: () => [] });
  assert.equal(none.begin({ x: 0, y: 0 }), null);
  let op = ''; const drag = new UIDragInteraction({ itemsForBeginning: () => [item('x')], sessionDidEnd: (_i, _s, o) => { op = o; } });
  const c = drag.begin({ x: 0, y: 0 })!;
  c.move({ x: 10, y: 10 }); c.move({ x: 90, y: 90 });
  assert.deepEqual(log, ['enter', 'exit']);
  c.move({ x: 10, y: 10 });
  assert.equal(c.drop({ x: 10, y: 10 }), 'cancel'); assert.equal(op, 'cancel');
  assert.ok(!log.includes('drop:x'));
});
await test('delegate canHandle, a disabled interaction and move restrictions are honoured; escape cancels', () => {
  const log: string[] = [];
  const refuse = new UIDropInteraction({ canHandle: () => false, performDrop: () => log.push('refused-drop') });
  const mover = new UIDropInteraction({ sessionDidUpdate: () => new UIDropProposal('move'), performDrop: () => log.push('moved') });
  setDropHitTest(() => [refuse, mover]);
  let ended = '';
  const noMove = new UIDragInteraction({ itemsForBeginning: () => [item('x')], sessionAllowsMoveOperation: () => false, sessionDidEnd: (_i, _s, o) => { ended = o; } });
  const c = noMove.begin({ x: 0, y: 0 })!;
  c.move({ x: 1, y: 1 }); assert.equal(c.target, mover); assert.equal(c.operation, 'cancel');
  c.cancel(); assert.equal(ended, 'cancel'); assert.deepEqual(log, []);
  const off = new UIDragInteraction({ itemsForBeginning: () => [item('x')] }); off.isEnabled = false;
  assert.equal(off.begin({ x: 0, y: 0 }), null);
  setDropHitTest(() => []);
});

// ── UIContextMenuInteraction / UIEditMenuInteraction ───────────────────────
await test('context menu interaction asks the delegate for a configuration at the view-relative location', () => {
  let seen: { x: number; y: number } | null = null;
  const cfg = new UIContextMenuConfiguration({ identifier: 'k' });
  const i = new UIContextMenuInteraction({ configurationForMenuAtLocation: (_i, loc) => { seen = loc; return cfg; } });
  (i as unknown as { view: unknown }).view = { getBoundingClientRect: () => ({ left: 10, top: 20 }) };
  assert.equal(i.configuration({ x: 25, y: 60 }), cfg);
  assert.deepEqual(seen, { x: 15, y: 40 });
  const none = new UIContextMenuInteraction({ configurationForMenuAtLocation: () => null });
  assert.equal(none.configuration({ x: 0, y: 0 }), null);
});
await test('edit menu interaction: configuration carries identifier and source point; presenting without a view is a no-op', () => {
  const c = UIEditMenuConfiguration.configuration('id', { x: 3, y: 4 });
  assert.equal(c.identifier, 'id'); assert.deepEqual(c.sourcePoint, { x: 3, y: 4 });
  const i = new UIEditMenuInteraction(null); i.presentEditMenu(c); assert.equal(i.view, null);
  const fake = {} as HTMLElement; i.didMove(fake); assert.equal(i.view, fake); i.didMove(null); assert.equal(i.view, null);
});

await test('edit menu: touch and pen present the horizontal bar, the mouse the vertical menu; the bar pages when too wide', () => {
  const c = UIEditMenuConfiguration.configuration(null, { x: 0, y: 0 });
  assert.equal(usesEditMenuBar(c, 'touch'), true); assert.equal(usesEditMenuBar(c, 'pen'), true); assert.equal(usesEditMenuBar(c, 'mouse'), false);
  c.preferredPresentation = 'menu'; assert.equal(usesEditMenuBar(c, 'touch'), false);
  c.preferredPresentation = 'bar'; assert.equal(usesEditMenuBar(c, 'mouse'), true);
  const menu = new UIMenu({ children: [new UIMenuAction({ title: 'Cut' }), new UIMenu({ displaysInline: true, children: [new UIMenuAction({ title: 'Copy' }), new UIMenuAction({ title: 'Paste', attributes: ['hidden'] })] })] } as never);
  assert.deepEqual(editMenuBarActions(menu).map((a) => a.title), ['Cut', 'Copy']);
  assert.deepEqual(editMenuBarPages([60, 60, 60], 300), [[0, 1, 2]]);
  assert.deepEqual(editMenuBarPages([100, 100, 100, 100], 250), [[0, 1], [2, 3]]);
});

// ── Measured on UIKit (harness/behaviour-constants-2.json; probe/Sources/Behaviour2.swift, iOS 18.2) ─────────────
const measured = JSON.parse((await import('node:fs')).readFileSync(new URL('../harness/behaviour-constants-2.json', import.meta.url), 'utf8'));

await test('UIViewPropertyAnimator: cubic timing curves match the UIKit presentation-layer samples (095, measured)', () => {
  const cubic: Record<string, UICubicTimingParameters> = {
    linear: new UICubicTimingParameters('linear'), easeIn: new UICubicTimingParameters('easeIn'), easeOut: new UICubicTimingParameters('easeOut'),
    easeInOut: new UICubicTimingParameters('easeInOut'), 'easeInOut-0.5s': new UICubicTimingParameters('easeInOut'),
    'custom-0.2-0.8-0.2-1': new UICubicTimingParameters({ controlPoint1: { x: 0.2, y: 0.8 }, controlPoint2: { x: 0.2, y: 1 } }),
  };
  for (const [name, p] of Object.entries(cubic)) {
    const m = measured['095'].samples[name];
    let worst = 0;
    for (const [t, v] of m.samples as number[][]) if (t >= 0 && t <= m.duration) worst = Math.max(worst, Math.abs(p.value(t / m.duration, m.duration) - v));
    assert.ok(worst < 0.006, `${name} worst ${worst}`);
    // the control points UIKit hands CAMediaTimingFunction are the kit's
    const cp = measured['095'].cubic[name] as number[][];
    near(p.controlPoint1.x, cp[0][0], 1e-3); near(p.controlPoint1.y, cp[0][1], 1e-3); near(p.controlPoint2.x, cp[1][0], 1e-3); near(p.controlPoint2.y, cp[1][1], 1e-3);
  }
});
await test('UIViewPropertyAnimator: damping-ratio springs derive stiffness from the duration and match UIKit samples (095, measured)', () => {
  const spring: Record<string, UISpringTimingParameters> = {
    'spring-0.5': new UISpringTimingParameters({ dampingRatio: 0.5 }), 'spring-0.8': new UISpringTimingParameters({ dampingRatio: 0.8 }),
    'spring-1.0': new UISpringTimingParameters({ dampingRatio: 1 }), 'spring-0.5-0.5s': new UISpringTimingParameters({ dampingRatio: 0.5 }),
    'spring-0.5-v2': new UISpringTimingParameters({ dampingRatio: 0.5, initialVelocity: 2 }),
  };
  for (const [name, p] of Object.entries(spring)) {
    const m = measured['095'].samples[name];
    let worst = 0;
    for (const [t, v] of m.samples as number[][]) if (t >= 0 && t <= m.duration) worst = Math.max(worst, Math.abs(p.value(t / m.duration, m.duration) - v));
    assert.ok(worst < 0.01, `${name} worst ${worst}`);
  }
  // negative initial velocity: UIKit raises the stiffness a little (86.3 vs 80.9); the kit keeps the ratio's, so the curve is within 0.03.
  const m = measured['095'].samples['spring-0.8-v-2'];
  let worst = 0;
  for (const [t, v] of m.samples as number[][]) if (t >= 0 && t <= m.duration) worst = Math.max(worst, Math.abs(new UISpringTimingParameters({ dampingRatio: 0.8, initialVelocity: -2 }).value(t / m.duration, m.duration) - v));
  assert.ok(worst < 0.03, `negative velocity worst ${worst}`);
  // the CASpringAnimation parameters for every measured ratio and duration
  for (const row of measured['095'].springTable as { dampingRatio: number; duration: number; mass: number; stiffness: number; damping: number }[]) {
    const s = new UISpringTimingParameters({ dampingRatio: row.dampingRatio }).springFor(row.duration);
    assert.equal(s.mass, row.mass);
    near(s.stiffness / row.stiffness, 1, 2e-4); near(s.damping / row.damping, 1, 2e-4);
  }
});

const dynamicsScenario = (name: string) => {
  const it = new UIDynamicElement({ x: 40, y: 40, width: 40, height: 40 });
  const a = new UIDynamicAnimator({ width: 320, height: 480 }); a.stop();
  const add = (b: never) => { a.addBehavior(b); a.stop(); };
  const grav = (magnitude = 1, angle?: number) => { const g = new UIGravityBehavior([it]); g.magnitude = magnitude; if (angle !== undefined) g.angle = angle; add(g as never); };
  const collide = () => { const c = new UICollisionBehavior([it]); c.translatesReferenceBoundsIntoBoundary = true; add(c as never); };
  const item = (f: (b: UIDynamicItemBehavior) => void) => { const i = new UIDynamicItemBehavior([it]); f(i); add(i as never); };
  if (name === 'gravity-1') grav();
  else if (name === 'gravity-2') grav(2);
  else if (name === 'gravity-1-sideways-angle0') grav(1, 0);
  else if (name.startsWith('gravity-collision-e')) { grav(); collide(); item((i) => { i.elasticity = parseFloat(name.slice(19)); }); }
  else if (name.startsWith('gravity-resistance-')) { grav(); item((i) => { i.resistance = parseFloat(name.slice(19)); }); }
  else if (name === 'gravity-itembehavior-resistance-0') { grav(); item(() => {}); }
  else if (name === 'push-instant-0.5') { const p = new UIPushBehavior('instantaneous', [it]); p.pushDirection = { x: 0.5, y: 0 }; add(p as never); }
  else if (name === 'push-continuous-0.5') { const p = new UIPushBehavior('continuous', [it]); p.pushDirection = { x: 0.5, y: 0 }; add(p as never); }
  else if (name.startsWith('snap-damping-')) { const sn = new UISnapBehavior(it, { x: 260, y: 40 }); sn.damping = parseFloat(name.slice(13)); add(sn as never); }
  else if (name.startsWith('attachment-f') && !name.includes('pendulum')) { const m = /f(\d+)-d([\d.]+)/.exec(name)!; const t = new UIAttachmentBehavior(it, { x: 160, y: 60 }); t.length = 0; t.frequency = +m[1]; t.damping = +m[2]; add(t as never); }
  return { it, a };
};
/** Worst distance (pt) between UIKit's samples and the kit's path, allowing the kit to be `lag` seconds early or late (UIKit's samples lag elapsedTime by about half a step). */
const dynamicsError = (name: string, tmax = 99, lag = 1 / 120) => {
  const d = measured['096'].scenarios[name].samples as number[][];
  const { it, a } = dynamicsScenario(name);
  const path: number[][] = [];
  for (let t = 0; t <= d.at(-1)![0] + lag + 0.05; t += 1 / 240) { a.step(1 / 240); path.push([t + 1 / 240, it.center.x, it.center.y]); }
  let worst = 0;
  for (const [t, x, y] of d) {
    if (t > tmax) break;
    let best = 1e9;
    for (const [kt, kx, ky] of path) if (Math.abs(kt - t) <= lag) best = Math.min(best, Math.hypot(kx - x, ky - y));
    worst = Math.max(worst, best);
  }
  return worst;
};
await test('UIDynamicAnimator: gravity (1000 pt/s^2 per magnitude) with UIKit\'s implicit 0.1 damping matches the UIKit fall (096, measured)', () => {
  assert.equal(measured['096'].gravityPtPerSecondSquaredPerMagnitude, 1000); assert.equal(UIDynamicAnimator.implicitResistance, measured['096'].implicitResistance);
  // travel in 3.2 s is 4556 pt: within 0.7 % (about 30 pt)
  assert.ok(dynamicsError('gravity-1') < 32, `gravity-1 ${dynamicsError('gravity-1')}`);
  assert.ok(dynamicsError('gravity-2') < 60);
  assert.ok(dynamicsError('gravity-1-sideways-angle0') < 32);
  // an explicit UIDynamicItemBehavior replaces the implicit damping (resistance 0 falls farther than the default)
  assert.ok(dynamicsError('gravity-itembehavior-resistance-0') < 40);
});
await test('UIDynamicAnimator: resistance is linear damping, as measured on UIKit (096)', () => {
  for (const r of ['0.05', '0.25', '0.5', '1', '2', '5']) assert.ok(dynamicsError(`gravity-resistance-${r}`) < 30, `resistance ${r}: ${dynamicsError(`gravity-resistance-${r}`)}`);
  assert.ok(dynamicsError('push-instant-0.5') < 6); assert.ok(dynamicsError('push-continuous-0.5') < 12);
});
await test('UIDynamicAnimator: bouncing off the reference bounds follows UIKit within a few points (096, measured)', () => {
  assert.ok(dynamicsError('gravity-collision-e0.5', 99, 0.05) < 10, `e0.5 ${dynamicsError('gravity-collision-e0.5', 99, 0.05)}`);
  // UIKit's Box2D contact is softer than the kit's (an e = 0 item still hops about 13 pt) and loses more energy at e = 0.9
  assert.ok(dynamicsError('gravity-collision-e0', 99, 0.05) < 16);
  assert.ok(dynamicsError('gravity-collision-e0.9', 1.7, 0.05) < 40);   // the first 1.7 s; later bounces drift out of phase
});
await test('UIDynamicAnimator: attachment springs and snaps follow UIKit (096; attachment measured, snap fitted)', () => {
  assert.ok(dynamicsError('attachment-f1-d0.1', 99, 0.03) < 12); assert.ok(dynamicsError('attachment-f1-d0.5', 99, 0.03) < 8); assert.ok(dynamicsError('attachment-f3-d0.2', 99, 0.03) < 24);
  assert.ok(dynamicsError('snap-damping-0.2', 99, 0.03) < 45); assert.ok(dynamicsError('snap-damping-0.8', 99, 0.03) < 20);
});

await test('UIRefreshControl: resting height and title extra match UIKit; the pull threshold stays an estimate (087)', () => {
  const m = measured['087'];
  assert.equal(refreshMetrics.restingInset, m.restingHeight); assert.equal(m.refreshingInsetDelta, refreshMetrics.restingInset);
  near(refreshMetrics.restingInset + refreshMetrics.titleExtra, m.titleRestingHeight, 0.01);
  near(refreshMetrics.titleAlphaPerPoint, m.titleAlphaPerPoint, 1e-4);
  const model = new UIRefreshControlModel(); model.restingInset = refreshMetrics.restingInset + refreshMetrics.titleExtra;
  model.drag(200); model.release(); near(model.pull, m.titleRestingHeight, 0.01);   // a titled control rests 81.333 pt down
});

await test('UIMultipleSelectionInteraction / UISpringLoadedInteraction: measured structure only (076)', () => {
  const ms = measured['076'].multipleSelection;
  // UIKit adds a two-finger pan (min 2, max 2) and a one-finger multi-select pan to a table in editing mode with multiple selection
  const pans = (ms.tableViewEditingMulti as { class: string; minTouches?: number; maxTouches?: number }[]).filter((g) => g.class === 'UIPanGestureRecognizer');
  assert.equal(pans.length, 1); assert.equal(pans[0].minTouches, 2); assert.equal(pans[0].maxTouches, 2);
  assert.equal(measured['076'].springLoaded.recognizers.length, 0);   // no public delay: the activation delay stays an estimate
});

console.log(`${n} passed`);
