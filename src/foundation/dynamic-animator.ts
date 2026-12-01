/**
 * UIDynamicAnimator — physics for views: gravity, push, collisions, attachments (springs), snapping and item
 * properties, simulated at a fixed step.
 *
 *   const animator = new UIDynamicAnimator({ width: 320, height: 480 });   // the reference bounds
 *   const item = new UIDynamicElement({ x: 160, y: 40, width: 40, height: 40 }, (it) => { el.style.transform = `translate(${it.center.x}px, ${it.center.y}px)`; });
 *   const gravity = new UIGravityBehavior([item]);
 *   const collision = new UICollisionBehavior([item]); collision.translatesReferenceBoundsIntoBoundary = true;
 *   animator.addBehavior(gravity); animator.addBehavior(collision);
 *
 * Units follow UIKit: points, with gravity in 1000 points/s^2 per magnitude 1 and angle 0 pointing right (y down).
 * `step(dt)` advances the world deterministically (tests, or your own loop); `start()` runs it on
 * requestAnimationFrame. Items are anything with `center`, `bounds` and `transform` (UIDynamicItem); an item
 * reports each change through its `didMove` callback.
 */
import type { CGPoint, CGSize } from './geometry.js';

/** UIDynamicItem: a body the animator moves (a view's center, bounds and transform). */
export interface UIDynamicItem {
  center: CGPoint;
  readonly bounds: { width: number; height: number };
  transform: { rotation: number };
}

/** A UIDynamicItem that is not a view: a rect that reports its motion to `didMove`. */
export class UIDynamicElement implements UIDynamicItem {
  center: CGPoint;
  readonly bounds: { width: number; height: number };
  transform = { rotation: 0 };
  constructor(frame: { x: number; y: number; width: number; height: number }, readonly didMove: ((item: UIDynamicElement) => void) | null = null) {
    this.center = { x: frame.x + frame.width / 2, y: frame.y + frame.height / 2 };
    this.bounds = { width: frame.width, height: frame.height };
  }
}

/** UIDynamicBehavior */
export abstract class UIDynamicBehavior {
  animator: UIDynamicAnimator | null = null;
  /** UIDynamicBehavior.action: runs every step the behavior is active. */
  action: (() => void) | null = null;
  readonly childBehaviors: UIDynamicBehavior[] = [];
  addChildBehavior(b: UIDynamicBehavior) { this.childBehaviors.push(b); }
  removeChildBehavior(b: UIDynamicBehavior) { const i = this.childBehaviors.indexOf(b); if (i >= 0) this.childBehaviors.splice(i, 1); }
  /** @internal applies forces / constraints for one step */
  abstract apply(world: UIDynamicAnimator, dt: number): void;
  /** @internal */ post(world: UIDynamicAnimator, dt: number) { void world; void dt; }
}

/** UIDynamicItemBehavior: density, elasticity, friction, resistance, angular resistance, allowsRotation. */
export class UIDynamicItemBehavior extends UIDynamicBehavior {
  elasticity = 0;
  friction = 0;
  density = 1;
  resistance = 0;
  angularResistance = 0;
  allowsRotation = true;
  readonly items: UIDynamicItem[];
  constructor(items: UIDynamicItem[] = []) { super(); this.items = [...items]; }
  addItem(i: UIDynamicItem) { if (!this.items.includes(i)) this.items.push(i); }
  removeItem(i: UIDynamicItem) { const k = this.items.indexOf(i); if (k >= 0) this.items.splice(k, 1); }
  addLinearVelocity(v: CGPoint, item: UIDynamicItem) { const b = this.animator?.body(item); if (b) { b.vx += v.x; b.vy += v.y; } }
  linearVelocity(item: UIDynamicItem): CGPoint { const b = this.animator?.body(item); return b ? { x: b.vx, y: b.vy } : { x: 0, y: 0 }; }
  addAngularVelocity(w: number, item: UIDynamicItem) { const b = this.animator?.body(item); if (b) b.omega += w; }
  apply(world: UIDynamicAnimator, dt: number) {
    for (const it of this.items) {
      const b = world.body(it);
      b.elasticity = this.elasticity; b.friction = this.friction; b.density = this.density;
      b.allowsRotation = this.allowsRotation;
      b.resistance = this.resistance; b.hasItemBehavior = true;
      b.omega *= Math.max(0, 1 - this.angularResistance * dt);
    }
  }
}

/** UIGravityBehavior: acceleration of `magnitude` x 1000 pt/s^2 along `angle` (radians; 0 is +x, pi/2 is down). */
export class UIGravityBehavior extends UIDynamicBehavior {
  magnitude = 1;
  angle = Math.PI / 2;
  readonly items: UIDynamicItem[];
  constructor(items: UIDynamicItem[] = []) { super(); this.items = [...items]; }
  addItem(i: UIDynamicItem) { if (!this.items.includes(i)) this.items.push(i); }
  removeItem(i: UIDynamicItem) { const k = this.items.indexOf(i); if (k >= 0) this.items.splice(k, 1); }
  /** gravityDirection as a vector (x, y); setting it sets angle and, when not unit length, magnitude. */
  get gravityDirection(): CGPoint { return { x: Math.cos(this.angle) * this.magnitude, y: Math.sin(this.angle) * this.magnitude }; }
  set gravityDirection(v: CGPoint) { this.angle = Math.atan2(v.y, v.x); this.magnitude = Math.hypot(v.x, v.y); }
  setAngle(angle: number, magnitude: number) { this.angle = angle; this.magnitude = magnitude; }
  apply(world: UIDynamicAnimator, dt: number) {
    const g = this.gravityDirection;
    for (const it of this.items) { const b = world.body(it); b.vx += g.x * 1000 * dt; b.vy += g.y * 1000 * dt; }
  }
}

/** UIPushBehavior: a continuous force or an instantaneous impulse. */
export class UIPushBehavior extends UIDynamicBehavior {
  mode: 'continuous' | 'instantaneous';
  /** Force vector; 1 unit pushes a 100 x 100 pt item at 100 pt/s^2 (UIKit's definition). */
  pushDirection: CGPoint = { x: 0, y: 0 };
  active = true;
  readonly items: UIDynamicItem[];
  constructor(mode: 'continuous' | 'instantaneous', items: UIDynamicItem[] = []) { super(); this.mode = mode; this.items = [...items]; }
  get magnitude() { return Math.hypot(this.pushDirection.x, this.pushDirection.y); }
  set magnitude(m: number) { const a = this.angle; this.pushDirection = { x: Math.cos(a) * m, y: Math.sin(a) * m }; }
  get angle() { return Math.atan2(this.pushDirection.y, this.pushDirection.x); }
  set angle(a: number) { const m = this.magnitude; this.pushDirection = { x: Math.cos(a) * m, y: Math.sin(a) * m }; }
  apply(world: UIDynamicAnimator, dt: number) {
    if (!this.active) return;
    for (const it of this.items) {
      const b = world.body(it);
      const mass = b.mass;
      if (this.mode === 'instantaneous') { b.vx += (this.pushDirection.x * 100) / mass * 1; b.vy += (this.pushDirection.y * 100) / mass * 1; }
      else { b.vx += (this.pushDirection.x * 100) / mass * dt; b.vy += (this.pushDirection.y * 100) / mass * dt; }
    }
    if (this.mode === 'instantaneous') this.active = false;
  }
}

/** UIAttachmentBehavior: a spring (or rigid rod) between an item and an anchor point or another item. */
export class UIAttachmentBehavior extends UIDynamicBehavior {
  length: number;
  /** 0 is a rigid rod; > 0 is the spring's frequency (Hz). */
  frequency = 0;
  damping = 0;
  anchorPoint: CGPoint | null;
  readonly item: UIDynamicItem;
  readonly attachedItem: UIDynamicItem | null;
  constructor(item: UIDynamicItem, attachedTo: UIDynamicItem | CGPoint) {
    super();
    this.item = item;
    if ('center' in attachedTo) { this.attachedItem = attachedTo; this.anchorPoint = null; } else { this.attachedItem = null; this.anchorPoint = attachedTo; }
    const a = this.attachedItem ? this.attachedItem.center : this.anchorPoint!;
    this.length = Math.hypot(item.center.x - a.x, item.center.y - a.y);
  }
  apply(world: UIDynamicAnimator, dt: number) {
    const a = world.body(this.item);
    const t = this.attachedItem ? world.body(this.attachedItem) : null;
    const ax = t ? t.item.center.x : this.anchorPoint!.x, ay = t ? t.item.center.y : this.anchorPoint!.y;
    const dx = a.item.center.x - ax, dy = a.item.center.y - ay;
    const dist = Math.hypot(dx, dy) || 1e-9;
    const nx = dx / dist, ny = dy / dist;
    const stretch = dist - this.length;
    if (this.frequency > 0) {
      const w = 2 * Math.PI * this.frequency;
      const k = w * w, c = 2 * this.damping * w;
      const rvx = a.vx - (t?.vx ?? 0), rvy = a.vy - (t?.vy ?? 0);
      const rel = rvx * nx + rvy * ny;
      const acc = -k * stretch - c * rel;
      a.vx += nx * acc * dt; a.vy += ny * acc * dt;
      if (t) { t.vx -= nx * acc * dt * (a.mass / t.mass); t.vy -= ny * acc * dt * (a.mass / t.mass); }
    } else {
      // Rigid: project the item onto the circle of radius `length` and remove the radial velocity.
      a.item.center = { x: ax + nx * this.length, y: ay + ny * this.length };
      const rv = a.vx * nx + a.vy * ny;
      a.vx -= nx * rv; a.vy -= ny * rv;
    }
  }
}

/** UISnapBehavior: the item springs to a point and settles (damping 0.5 by default). */
export class UISnapBehavior extends UIDynamicBehavior {
  /** Damping in 0...1: the larger, the fewer oscillations (default 0.5). */
  damping = 0.5;
  snapPoint: CGPoint;
  constructor(readonly item: UIDynamicItem, snapPoint: CGPoint) { super(); this.snapPoint = snapPoint; }
  apply(world: UIDynamicAnimator, dt: number) {
    const b = world.body(this.item);
    // Fitted to UIKit's snap (x travel, damping 0.2 / 0.5 / 0.8): omega 20 / 18.3 / 14.3 rad/s, zeta 0.22 / 0.36 / 0.46.
    const d = Math.min(1, Math.max(0, this.damping));
    const w = 22.5 - 10.6 * d;
    const zeta = 0.12 + 0.42 * d;
    b.vx += (-w * w * (b.item.center.x - this.snapPoint.x) - 2 * zeta * w * b.vx) * dt;
    b.vy += (-w * w * (b.item.center.y - this.snapPoint.y) - 2 * zeta * w * b.vy) * dt;
  }
}

export type UICollisionBehaviorMode = 'items' | 'boundaries' | 'everything';

export interface UICollisionBehaviorDelegate {
  beganContactWithItemBoundary?(behavior: UICollisionBehavior, item: UIDynamicItem, identifier: string | null, p: CGPoint): void;
  endedContactWithItemBoundary?(behavior: UICollisionBehavior, item: UIDynamicItem, identifier: string | null): void;
  beganContactBetweenItems?(behavior: UICollisionBehavior, a: UIDynamicItem, b: UIDynamicItem, p: CGPoint): void;
  endedContactBetweenItems?(behavior: UICollisionBehavior, a: UIDynamicItem, b: UIDynamicItem): void;
}

/** UICollisionBehavior: collisions with boundaries (line segments or the reference bounds) and other items. */
export class UICollisionBehavior extends UIDynamicBehavior {
  collisionMode: UICollisionBehaviorMode = 'everything';
  translatesReferenceBoundsIntoBoundary = false;
  collisionDelegate: UICollisionBehaviorDelegate | null = null;
  readonly items: UIDynamicItem[];
  readonly #boundaries = new Map<string, { from: CGPoint; to: CGPoint }>();
  #touching = new Map<UIDynamicItem, Set<string>>();
  #pairs = new Set<string>();
  constructor(items: UIDynamicItem[] = []) { super(); this.items = [...items]; }
  addItem(i: UIDynamicItem) { if (!this.items.includes(i)) this.items.push(i); }
  removeItem(i: UIDynamicItem) { const k = this.items.indexOf(i); if (k >= 0) this.items.splice(k, 1); }
  /** addBoundary(withIdentifier:from:to:) */
  addBoundary(identifier: string, from: CGPoint, to: CGPoint) { this.#boundaries.set(identifier, { from, to }); }
  removeBoundary(identifier: string) { this.#boundaries.delete(identifier); }
  get boundaryIdentifiers() { return [...this.#boundaries.keys()]; }
  boundary(identifier: string) { return this.#boundaries.get(identifier) ?? null; }

  apply() {}
  override post(world: UIDynamicAnimator) {
    const boundaries = new Map(this.#boundaries);
    if (this.translatesReferenceBoundsIntoBoundary && world.referenceBounds) {
      const { width: w, height: h } = world.referenceBounds;
      boundaries.set('__top', { from: { x: 0, y: 0 }, to: { x: w, y: 0 } });
      boundaries.set('__bottom', { from: { x: 0, y: h }, to: { x: w, y: h } });
      boundaries.set('__left', { from: { x: 0, y: 0 }, to: { x: 0, y: h } });
      boundaries.set('__right', { from: { x: w, y: 0 }, to: { x: w, y: h } });
    }
    if (this.collisionMode !== 'items') {
      for (const it of this.items) {
        const b = world.body(it);
        const hw = it.bounds.width / 2, hh = it.bounds.height / 2;
        const now = new Set<string>();
        for (const [id, seg] of boundaries) {
          const hit = collideSegment(b, seg, hw, hh);
          if (!hit) continue;
          now.add(id);
          const before = this.#touching.get(it);
          if (!before?.has(id)) this.collisionDelegate?.beganContactWithItemBoundary?.(this, it, id.startsWith('__') ? null : id, hit);
        }
        const before = this.#touching.get(it) ?? new Set<string>();
        for (const id of before) if (!now.has(id)) this.collisionDelegate?.endedContactWithItemBoundary?.(this, it, id.startsWith('__') ? null : id);
        this.#touching.set(it, now);
      }
    }
    if (this.collisionMode !== 'boundaries') {
      const live = new Set<string>();
      for (let i = 0; i < this.items.length; i++) for (let j = i + 1; j < this.items.length; j++) {
        const a = this.items[i], c = this.items[j];
        const key = `${i}:${j}`;
        const p = collideItems(world, a, c);
        if (p) { live.add(key); if (!this.#pairs.has(key)) this.collisionDelegate?.beganContactBetweenItems?.(this, a, c, p); }
        else if (this.#pairs.has(key)) this.collisionDelegate?.endedContactBetweenItems?.(this, a, c);
      }
      this.#pairs = live;
    }
  }
}

/** Collide an axis-aligned item with a boundary segment; axis-aligned segments (the common case) resolve exactly. */
function collideSegment(b: Body, seg: { from: CGPoint; to: CGPoint }, hw: number, hh: number): CGPoint | null {
  const c = b.item.center;
  const dx = seg.to.x - seg.from.x, dy = seg.to.y - seg.from.y;
  const len = Math.hypot(dx, dy) || 1e-9;
  // Segment normal pointing to the item's side.
  let nx = -dy / len, ny = dx / len;
  const side = (c.x - seg.from.x) * nx + (c.y - seg.from.y) * ny;
  if (side < 0) { nx = -nx; ny = -ny; }
  const dist = Math.abs(side);
  const reach = Math.abs(nx) * hw + Math.abs(ny) * hh;      // support radius of the box along the normal
  // Only count the contact when the box overlaps the segment's extent along its direction.
  const along = ((c.x - seg.from.x) * dx + (c.y - seg.from.y) * dy) / len;
  const span = Math.abs(dx / len) * hw + Math.abs(dy / len) * hh;
  if (along < -span || along > len + span) return null;
  if (dist >= reach - 1e-6) return null;
  const pen = reach - dist;
  b.item.center = { x: c.x + nx * pen, y: c.y + ny * pen };
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    const e = b.elasticity;
    b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
    // Coulomb friction along the surface, scaled by the impact.
    const tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty;
    const dv = Math.min(Math.abs(vt), b.friction * Math.abs(vn) * (1 + e));
    b.vx -= Math.sign(vt) * dv * tx; b.vy -= Math.sign(vt) * dv * ty;
  }
  return { x: c.x - nx * (dist), y: c.y - ny * dist };
}

/** Axis-aligned item vs item, resolved with an impulse along the shallowest axis (mass from density x area). */
function collideItems(world: UIDynamicAnimator, ia: UIDynamicItem, ib: UIDynamicItem): CGPoint | null {
  const a = world.body(ia), b = world.body(ib);
  const dx = b.item.center.x - a.item.center.x, dy = b.item.center.y - a.item.center.y;
  const ox = (ia.bounds.width + ib.bounds.width) / 2 - Math.abs(dx);
  const oy = (ia.bounds.height + ib.bounds.height) / 2 - Math.abs(dy);
  if (ox <= 0 || oy <= 0) return null;
  const horizontal = ox < oy;
  const nx = horizontal ? Math.sign(dx) || 1 : 0, ny = horizontal ? 0 : Math.sign(dy) || 1;
  const pen = horizontal ? ox : oy;
  const ma = a.mass, mb = b.mass, total = ma + mb;
  a.item.center = { x: a.item.center.x - nx * pen * (mb / total), y: a.item.center.y - ny * pen * (mb / total) };
  b.item.center = { x: b.item.center.x + nx * pen * (ma / total), y: b.item.center.y + ny * pen * (ma / total) };
  const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rv < 0) {
    const e = Math.min(a.elasticity, b.elasticity) || Math.max(a.elasticity, b.elasticity);
    const j = (-(1 + e) * rv) / (1 / ma + 1 / mb);
    a.vx -= (j * nx) / ma; a.vy -= (j * ny) / ma;
    b.vx += (j * nx) / mb; b.vy += (j * ny) / mb;
  }
  return { x: (a.item.center.x + b.item.center.x) / 2, y: (a.item.center.y + b.item.center.y) / 2 };
}

/** @internal per-item simulation state */
export interface Body {
  item: UIDynamicItem;
  vx: number; vy: number; omega: number;
  elasticity: number; friction: number; density: number; allowsRotation: boolean;
  resistance: number; hasItemBehavior: boolean;
  readonly mass: number;
}

export interface UIDynamicAnimatorDelegate {
  dynamicAnimatorWillResume?(animator: UIDynamicAnimator): void;
  dynamicAnimatorDidPause?(animator: UIDynamicAnimator): void;
}

export class UIDynamicAnimator {
  /** The collision boundary for `translatesReferenceBoundsIntoBoundary`: the reference view's bounds. */
  referenceBounds: CGSize | null;
  delegate: UIDynamicAnimatorDelegate | null = null;
  readonly behaviors: UIDynamicBehavior[] = [];
  #bodies = new Map<UIDynamicItem, Body>();
  #running = false;
  #handle: number | null = null;
  #last = 0;
  /** The step: 120 Hz keeps a 1000 pt/s^2 gravity fall accurate to a fraction of a point. */
  static readonly stepSeconds = 1 / 120;
  /** Damping UIKit applies to an item no UIDynamicItemBehavior covers (measured: see harness/behaviour-constants-2.json). */
  static readonly implicitResistance = 0.1;

  constructor(referenceBounds: CGSize | null = null) { this.referenceBounds = referenceBounds; }

  /** isRunning: true until every item has come to rest (or stop() is called). */
  get isRunning() { return this.#running; }
  /** elapsedTime in seconds. */
  elapsedTime = 0;

  addBehavior(b: UIDynamicBehavior) {
    if (this.behaviors.includes(b)) return;
    this.behaviors.push(b);
    this.#attach(b);
    this.start();
  }
  removeBehavior(b: UIDynamicBehavior) { const i = this.behaviors.indexOf(b); if (i >= 0) this.behaviors.splice(i, 1); b.animator = null; }
  removeAllBehaviors() { for (const b of this.behaviors.splice(0)) b.animator = null; }
  #attach(b: UIDynamicBehavior) { b.animator = this; for (const c of b.childBehaviors) this.#attach(c); }
  #flat(): UIDynamicBehavior[] { const out: UIDynamicBehavior[] = []; const walk = (b: UIDynamicBehavior) => { out.push(b); b.childBehaviors.forEach(walk); }; this.behaviors.forEach(walk); return out; }

  /** @internal */
  body(item: UIDynamicItem): Body {
    let b = this.#bodies.get(item);
    if (!b) {
      b = { item, vx: 0, vy: 0, omega: 0, elasticity: 0, friction: 0, density: 1, allowsRotation: true, resistance: 0, hasItemBehavior: false,
        get mass() { return Math.max(1e-6, (this.item.bounds.width * this.item.bounds.height * this.density) / 10000); } };
      this.#bodies.set(item, b);
    }
    return b;
  }
  /** updateItem(usingCurrentState:): the item's center changed outside the simulation. */
  updateItem(_item: UIDynamicItem) { this.start(); }
  itemsInRect(rect: { x: number; y: number; width: number; height: number }): UIDynamicItem[] {
    return [...this.#bodies.keys()].filter((it) => Math.abs(it.center.x - (rect.x + rect.width / 2)) * 2 < rect.width + it.bounds.width && Math.abs(it.center.y - (rect.y + rect.height / 2)) * 2 < rect.height + it.bounds.height);
  }
  velocity(item: UIDynamicItem): CGPoint { const b = this.#bodies.get(item); return b ? { x: b.vx, y: b.vy } : { x: 0, y: 0 }; }

  /**
   * Advances the world by `seconds` in fixed steps. Order per step as UIKit's solver does: behaviors accumulate
   * forces into velocities, positions integrate, then collisions resolve.
   */
  step(seconds: number) {
    const h = UIDynamicAnimator.stepSeconds;
    let remaining = seconds;
    const flat = this.#flat();
    while (remaining > 1e-9) {
      const dt = Math.min(h, remaining);
      remaining -= dt;
      for (const b of flat) b.apply(this, dt);
      for (const body of this.#bodies.values()) {
        // Linear damping, v / (1 + k dt): `resistance` when a UIDynamicItemBehavior covers the item, else UIKit's implicit 0.1.
        const k = 1 / (1 + (body.hasItemBehavior ? body.resistance : UIDynamicAnimator.implicitResistance) * dt);
        body.vx *= k; body.vy *= k;
        body.item.center = { x: body.item.center.x + body.vx * dt, y: body.item.center.y + body.vy * dt };
        if (body.allowsRotation) body.item.transform.rotation += body.omega * dt;
      }
      for (const b of flat) b.post(this, dt);
      this.elapsedTime += dt;
      for (const b of flat) b.action?.();
    }
    for (const body of this.#bodies.values()) (body.item as UIDynamicElement).didMove?.(body.item as UIDynamicElement);
    const resting = [...this.#bodies.values()].every((b) => Math.hypot(b.vx, b.vy) < 0.5 && Math.abs(b.omega) < 0.01);
    return resting;
  }

  /** Runs the simulation on requestAnimationFrame until stopped. */
  start() {
    if (this.#running || typeof requestAnimationFrame === 'undefined') return;
    this.#running = true;
    this.delegate?.dynamicAnimatorWillResume?.(this);
    this.#last = 0;
    const tick = (now: number) => {
      if (!this.#running) return;
      const dt = this.#last ? Math.min(0.05, (now - this.#last) / 1000) : 0;
      this.#last = now;
      if (dt && this.step(dt)) { this.stop(); return; }
      this.#handle = requestAnimationFrame(tick);
    };
    this.#handle = requestAnimationFrame(tick);
  }
  stop() {
    if (!this.#running) return;
    this.#running = false;
    if (this.#handle !== null && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(this.#handle);
    this.#handle = null;
    this.delegate?.dynamicAnimatorDidPause?.(this);
  }
}
