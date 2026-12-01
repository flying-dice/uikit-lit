/**
 * Auto Layout (NSLayoutConstraint.h, NSLayoutAnchor.h, UILayoutGuide.h): constraint-based layout with UIKit's API.
 *
 *   textField.translatesAutoresizingMaskIntoConstraints = false;
 *   contentView.addSubview(textField);
 *   const margins = contentView.layoutMarginsGuide;
 *   NSLayoutConstraint.activate([
 *     textField.leadingAnchor.constraint({ equalTo: margins.leadingAnchor }),
 *     textField.trailingAnchor.constraint({ equalTo: margins.trailingAnchor }),
 *     textField.topAnchor.constraint({ equalTo: margins.topAnchor }),
 *     textField.bottomAnchor.constraint({ equalTo: margins.bottomAnchor }),
 *     textField.heightAnchor.constraint({ greaterThanOrEqualToConstant: 28 }),
 *   ]);
 *
 * Each constraint lives in the nearest common ancestor of its views (the layout host). On a layout pass the host
 * solves its constraints together with its views' intrinsic content sizes (measured; hugging 250 / 251 for labels and
 * images, compression resistance 750), then places the views absolutely. Cells size themselves to fit (their height
 * is at least what CSS gives them, and otherwise the smallest the constraints allow), like self-sizing cells.
 * Constraints that only give a view a constant width or height, inside a container that lays out its own children
 * (a UIStackView), size that view in place.
 */
import { LinearSolver, type LinearRelation } from './layout-solver.js';
import type { NSDirectionalEdgeInsets } from './geometry.js';

export type NSLayoutAttribute = 'leading' | 'trailing' | 'left' | 'right' | 'top' | 'bottom' | 'centerX' | 'centerY' | 'width' | 'height' | 'firstBaseline' | 'lastBaseline';
export type NSLayoutRelation = 'equal' | 'lessThanOrEqual' | 'greaterThanOrEqual';
export type UILayoutConstraintAxis = 'horizontal' | 'vertical';

/** UILayoutPriority */
export const UILayoutPriority = {
  required: 1000,
  defaultHigh: 750,
  dragThatCanResizeScene: 510,
  sceneSizeStayPut: 500,
  dragThatCannotResizeScene: 490,
  defaultLow: 250,
  fittingSizeLevel: 50,
} as const;

/** A view (any element) or a layout guide. */
export type LayoutItem = HTMLElement | UILayoutGuide;

/** What a host view may provide for its guides (UIView implements these). */
interface LayoutHost extends HTMLElement {
  autoLayoutMargins?(): NSDirectionalEdgeInsets;
  autoLayoutSafeArea?(): NSDirectionalEdgeInsets;
}

export interface NSLayoutAnchorConstraintOptions {
  equalTo?: NSLayoutAnchor;
  greaterThanOrEqualTo?: NSLayoutAnchor;
  lessThanOrEqualTo?: NSLayoutAnchor;
  equalToConstant?: number;
  greaterThanOrEqualToConstant?: number;
  lessThanOrEqualToConstant?: number;
  constant?: number;
  /** Dimension anchors: equalTo: other.widthAnchor, multiplier: 0.5 */
  multiplier?: number;
}

/** NSLayoutAnchor (NSLayoutXAxisAnchor / YAxisAnchor / NSLayoutDimension) */
export class NSLayoutAnchor {
  constructor(readonly item: LayoutItem, readonly attribute: NSLayoutAttribute) {}
  get axis(): 'x' | 'y' | 'dimension' {
    switch (this.attribute) {
      case 'width': case 'height': return 'dimension';
      case 'top': case 'bottom': case 'centerY': case 'firstBaseline': case 'lastBaseline': return 'y';
      default: return 'x';
    }
  }
  /** constraint(equalTo:constant:), constraint(greaterThanOrEqualToConstant:), … */
  constraint(o: NSLayoutAnchorConstraintOptions): NSLayoutConstraint {
    const other = o.equalTo ?? o.greaterThanOrEqualTo ?? o.lessThanOrEqualTo ?? null;
    const relation: NSLayoutRelation = o.greaterThanOrEqualTo || o.greaterThanOrEqualToConstant !== undefined ? 'greaterThanOrEqual'
      : o.lessThanOrEqualTo || o.lessThanOrEqualToConstant !== undefined ? 'lessThanOrEqual' : 'equal';
    if (other) {
      if (other.axis !== this.axis) throw new Error(`NSLayoutAnchor: can't constrain ${this.attribute} to ${other.attribute} (different axes)`);
      return new NSLayoutConstraint(this, relation, other, o.multiplier ?? 1, o.constant ?? 0);
    }
    if (this.axis !== 'dimension') throw new Error(`NSLayoutAnchor: ${this.attribute} needs another anchor`);
    const constant = o.equalToConstant ?? o.greaterThanOrEqualToConstant ?? o.lessThanOrEqualToConstant ?? o.constant ?? 0;
    return new NSLayoutConstraint(this, relation, null, 1, constant);
  }
}

/** NSLayoutConstraint: firstAnchor (relation) multiplier × secondAnchor + constant, at a priority. */
export class NSLayoutConstraint {
  identifier = '';
  #constant: number;
  #priority: number = UILayoutPriority.required;
  #active = false;
  constructor(readonly firstAnchor: NSLayoutAnchor, readonly relation: NSLayoutRelation, readonly secondAnchor: NSLayoutAnchor | null,
    readonly multiplier: number, constant: number) { this.#constant = constant; }

  get firstItem() { return this.firstAnchor.item; }
  get secondItem() { return this.secondAnchor?.item ?? null; }
  /** constant (changing it re-lays out the host, as in UIKit) */
  get constant() { return this.#constant; }
  set constant(v: number) { this.#constant = v; if (this.#active) invalidate(this); }
  get priority() { return this.#priority; }
  set priority(v: number) { this.#priority = Math.max(1, Math.min(1000, v)); if (this.#active) invalidate(this); }
  get isActive() { return this.#active; }
  set isActive(v: boolean) {
    if (v === this.#active) return;
    this.#active = v;
    if (v) active.add(this); else active.delete(this);
    invalidate(this);
  }
  static activate(constraints: NSLayoutConstraint[]) { for (const c of constraints) c.isActive = true; }
  static deactivate(constraints: NSLayoutConstraint[]) { for (const c of constraints) c.isActive = false; }
}

/** UILayoutGuide: a rectangle in a view's layout (layoutMarginsGuide, safeAreaLayoutGuide, keyboardLayoutGuide, or addLayoutGuide). */
export class UILayoutGuide {
  identifier = '';
  /** @internal */ kind: 'margins' | 'safeArea' | 'keyboard' | 'readable' | 'custom' = 'custom';
  owningView: HTMLElement | null = null;
  get leadingAnchor() { return anchorFor(this, 'leading'); }
  get trailingAnchor() { return anchorFor(this, 'trailing'); }
  get leftAnchor() { return anchorFor(this, 'left'); }
  get rightAnchor() { return anchorFor(this, 'right'); }
  get topAnchor() { return anchorFor(this, 'top'); }
  get bottomAnchor() { return anchorFor(this, 'bottom'); }
  get centerXAnchor() { return anchorFor(this, 'centerX'); }
  get centerYAnchor() { return anchorFor(this, 'centerY'); }
  get widthAnchor() { return anchorFor(this, 'width'); }
  get heightAnchor() { return anchorFor(this, 'height'); }
}

const anchors = new WeakMap<LayoutItem, Map<NSLayoutAttribute, NSLayoutAnchor>>();
/** The (cached) anchor for an item's attribute. */
export function anchorFor(item: LayoutItem, attribute: NSLayoutAttribute): NSLayoutAnchor {
  let m = anchors.get(item);
  if (!m) { m = new Map(); anchors.set(item, m); }
  let a = m.get(attribute);
  if (!a) { a = new NSLayoutAnchor(item, attribute); m.set(attribute, a); }
  return a;
}

const systemGuides = new WeakMap<HTMLElement, Map<UILayoutGuide['kind'], UILayoutGuide>>();
/** A view's layoutMarginsGuide / safeAreaLayoutGuide / keyboardLayoutGuide. */
export function systemGuide(view: HTMLElement, kind: 'margins' | 'safeArea' | 'keyboard' | 'readable'): UILayoutGuide {
  let m = systemGuides.get(view);
  if (!m) { m = new Map(); systemGuides.set(view, m); }
  let g = m.get(kind);
  if (!g) { g = new UILayoutGuide(); g.kind = kind; g.owningView = view; m.set(kind, g); }
  return g;
}

// Content hugging / compression resistance (UIView.setContentHuggingPriority(_:for:)).
const hugging = new WeakMap<HTMLElement, { horizontal?: number; vertical?: number }>();
const compression = new WeakMap<HTMLElement, { horizontal?: number; vertical?: number }>();
export function setContentHuggingPriority(view: HTMLElement, priority: number, axis: UILayoutConstraintAxis) {
  hugging.set(view, { ...hugging.get(view), [axis]: priority }); invalidateView(view);
}
export function setContentCompressionResistancePriority(view: HTMLElement, priority: number, axis: UILayoutConstraintAxis) {
  compression.set(view, { ...compression.get(view), [axis]: priority }); invalidateView(view);
}
export function contentHuggingPriority(view: HTMLElement, axis: UILayoutConstraintAxis): number {
  return hugging.get(view)?.[axis] ?? (view.localName === 'ui-label' || view.localName === 'ui-image-view' ? 251 : 250);
}
export function contentCompressionResistancePriority(view: HTMLElement, axis: UILayoutConstraintAxis): number {
  return compression.get(view)?.[axis] ?? 750;
}

// MARK: - Layout passes

const active = new Set<NSLayoutConstraint>();
const dirtyHosts = new Set<HTMLElement>();
const pendingConstraints = new Set<NSLayoutConstraint>();
const hostOf = new WeakMap<NSLayoutConstraint, HTMLElement | null>();
const observed = new WeakSet<HTMLElement>();
/** Each host's size after its last layout (a change from outside — a stretch, a resize — lays it out again). */
const hostSizes = new WeakMap<HTMLElement, { w: number; h: number }>();
let scheduled = false;

const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver((entries) => {
  for (const e of entries) {
    const host = e.target as HTMLElement;
    const last = hostSizes.get(host);
    if (!last || Math.abs(last.w - host.offsetWidth) > 0.5 || Math.abs(last.h - host.offsetHeight) > 0.5) { dirtyHosts.add(host); schedule(); }
  }
}) : null;

function invalidate(c: NSLayoutConstraint) {
  const previous = hostOf.get(c);
  if (previous) dirtyHosts.add(previous);
  pendingConstraints.add(c);
  schedule();
}
/** A view's content changed (UIView.updated / invalidateIntrinsicContentSize): re-lay out its host. */
export function invalidateView(view: HTMLElement) {
  const host = participantHost.get(view);
  if (host) { dirtyHosts.add(host); schedule(); }
}
/** setNeedsLayout() on a host. */
export function setNeedsLayout(view: HTMLElement) {
  if (hostConstraints(view).length) { dirtyHosts.add(view); schedule(); }
  invalidateView(view);
}
/** The keyboard frame changed: lay out every host that pins to a keyboardLayoutGuide. */
export function invalidateKeyboardGuides() {
  for (const c of active) {
    const guides = [c.firstItem, c.secondItem].filter((i) => i instanceof UILayoutGuide && i.kind === 'keyboard');
    const host = hostOf.get(c);
    if (guides.length && host) dirtyHosts.add(host);
  }
  if (dirtyHosts.size) schedule();
}
/** layoutIfNeeded(): run pending layout now. */
export function layoutIfNeeded() { flush(); }

// Layout runs before the next frame, after the views' own (microtask) renders, so measurements see their content.
function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => flush());
}

const participantHost = new WeakMap<HTMLElement, HTMLElement>();

function elementOf(item: LayoutItem): HTMLElement | null { return item instanceof UILayoutGuide ? item.owningView : item; }

/** The nearest common ancestor of a constraint's views; a constraint on one view lives in its superview. */
function computeHost(c: NSLayoutConstraint): HTMLElement | null {
  const a = c.firstItem, b = c.secondItem;
  const ea = elementOf(a), eb = b ? elementOf(b) : null;
  if (!ea) return null;
  if (!eb) return a instanceof UILayoutGuide ? ea : ea.parentElement;
  const ancestors = new Set<HTMLElement>();
  for (let n: HTMLElement | null = ea; n; n = n.parentElement) ancestors.add(n);
  for (let n: HTMLElement | null = eb; n; n = n.parentElement) if (ancestors.has(n)) return n;
  return null;
}

function hostConstraints(host: HTMLElement): NSLayoutConstraint[] {
  return [...active].filter((c) => hostOf.get(c) === host);
}

function flush() {
  if (!scheduled && !dirtyHosts.size && !pendingConstraints.size) return;
  scheduled = false;
  for (const c of pendingConstraints) {
    const host = c.isActive ? computeHost(c) : null;
    const prev = hostOf.get(c);
    if (prev && prev !== host) dirtyHosts.add(prev);
    hostOf.set(c, host);
    if (host) dirtyHosts.add(host);
  }
  pendingConstraints.clear();
  const hosts = [...dirtyHosts].filter((h) => h.isConnected && h.offsetWidth > 0);
  // A host that isn't on screen yet lays out when it gets a size.
  for (const h of dirtyHosts) if (!hosts.includes(h) && resizeObserver) { hostSizes.delete(h); resizeObserver.observe(h); observed.add(h); }
  dirtyHosts.clear();
  // Outer hosts first, so inner hosts lay out at their final width.
  const depth = (el: HTMLElement) => { let d = 0; for (let n: Node | null = el; n; n = n.parentNode ?? (n as ShadowRoot).host ?? null) d++; return d; };
  hosts.sort((x, y) => depth(x) - depth(y));
  // Hosts with only constant sizes (a text field's height ≥ 32 inside a stack) size their views in place and need no
  // width: do them first, so an outer host measures those views at their constrained size.
  const inPlace = (h: HTMLElement) => hostConstraints(h).every((c) => c.firstAnchor.axis === 'dimension' && !c.secondAnchor);
  for (const host of hosts) if (inPlace(host)) layoutHost(host);
  for (const host of hosts) if (!inPlace(host)) layoutHost(host);
}

interface Expr { terms: Map<number, number>; constant: number }
interface Frame { x: Expr; y: Expr; w: Expr; h: Expr }
const v = (i: number): Expr => ({ terms: new Map([[i, 1]]), constant: 0 });
const k = (n: number): Expr => ({ terms: new Map(), constant: n });
function add(a: Expr, b: Expr, sb = 1): Expr {
  const terms = new Map(a.terms);
  for (const [i, c] of b.terms) terms.set(i, (terms.get(i) ?? 0) + c * sb);
  return { terms, constant: a.constant + b.constant * sb };
}
const scale = (a: Expr, s: number): Expr => ({ terms: new Map([...a.terms].map(([i, c]) => [i, c * s])), constant: a.constant * s });

/** Intrinsic size measured in the DOM (points); width undefined measures the natural (max-content) width. */
function measure(el: HTMLElement, width?: number): { w: number; h: number } {
  const declared = (el as HTMLElement & { intrinsicContentSize?: { width: number; height: number } | null }).intrinsicContentSize;
  if (declared) {
    // A declared metric wins on its axis; the other axis (-1) is measured only for height-for-width.
    const h = declared.height >= 0 ? declared.height : 0;
    return { w: declared.width >= 0 ? declared.width : 0, h };
  }
  const st = el.style;
  const saved = [st.position, st.left, st.top, st.width, st.height, st.maxWidth, st.minWidth];
  st.position = 'absolute'; st.left = '0px'; st.top = '0px'; st.height = 'auto'; st.maxWidth = 'none'; st.minWidth = '0px';
  st.width = width !== undefined ? `${width}px` : 'max-content';
  // offsetHeight rounds to a whole pixel (84.5 → 85); the fractional height is what UIKit's fitting size reports.
  const box = el.getBoundingClientRect(), k = box.width > 0 && el.offsetWidth > 0 ? box.width / el.offsetWidth : 1;
  const r = { w: el.offsetWidth, h: Math.abs(k - 1) < 0.02 ? box.height : el.offsetHeight };
  [st.position, st.left, st.top, st.width, st.height, st.maxWidth, st.minWidth] = saved;
  return r;
}

/** UIView.alignmentRectInsets: the frame extends past the rect Auto Layout aligns (a segmented control's 1 pt below). */
function alignInsets(el: HTMLElement): NSDirectionalEdgeInsets {
  return (el as HTMLElement & { alignmentRectInsets?: NSDirectionalEdgeInsets }).alignmentRectInsets ?? zero;
}
/** Intrinsic size of the alignment rect. */
function measureAligned(el: HTMLElement, width?: number): { w: number; h: number } {
  const m = measure(el, width), i = alignInsets(el);
  return { w: m.w > 0 ? m.w - i.leading - i.trailing : m.w, h: m.h > 0 ? m.h - i.top - i.bottom : m.h };
}

const zero: NSDirectionalEdgeInsets = { top: 0, leading: 0, bottom: 0, trailing: 0 };

function layoutHost(host: LayoutHost) {
  const constraints = hostConstraints(host);
  if (!constraints.length) return;
  if (!observed.has(host) && resizeObserver) { resizeObserver.observe(host); observed.add(host); }
  const items = new Set<LayoutItem>();
  for (const c of constraints) { items.add(c.firstItem); if (c.secondItem) items.add(c.secondItem); }
  items.delete(host);
  const participants = [...items].filter((i): i is HTMLElement => !(i instanceof UILayoutGuide) && i !== host);
  // Constant sizes inside a container that arranges its own children (a stack view): size in place.
  const positions = constraints.some((c) => c.firstAnchor.axis !== 'dimension' || c.secondAnchor);
  if (!positions) {
    for (const c of constraints) {
      const el = elementOf(c.firstItem);
      if (!el || c.firstItem instanceof UILayoutGuide) continue;
      const prop = c.firstAnchor.attribute === 'width' ? 'Width' : 'Height';
      const px = `${c.constant}px`;
      if (c.relation === 'equal') { el.style[prop === 'Width' ? 'width' : 'height'] = px; el.style.flex = 'none'; }
      else if (c.relation === 'greaterThanOrEqual') el.style[`min${prop}`] = px;
      else el.style[`max${prop}`] = px;
    }
    return;
  }
  for (const p of participants) participantHost.set(p, host);
  host.setAttribute('auto-layout', '');

  // The host's size: width from CSS; height at least what CSS gives it, otherwise as small as the constraints allow.
  if (host.dataset.autoLayoutHeight) { host.style.minHeight = ''; delete host.dataset.autoLayoutHeight; }
  for (const p of participants) { p.style.position = 'absolute'; }
  const W = host.offsetWidth;
  const minH = host.offsetHeight;

  const rtl = getComputedStyle(host).direction === 'rtl';
  const margins = host.autoLayoutMargins?.() ?? { top: 8, leading: 8, bottom: 8, trailing: 8 };
  const safe = host.autoLayoutSafeArea?.() ?? zero;

  let intrinsic = new Map<HTMLElement, { w: number; h: number }>();
  for (const p of participants) intrinsic.set(p, measureAligned(p));

  const solveOnce = () => {
    const s = new LinearSolver();
    const H = s.addVariable();
    const frames = new Map<LayoutItem, Frame>();
    const hostFrame: Frame = { x: k(0), y: k(0), w: k(W), h: v(H) };
    frames.set(host, hostFrame);
    const guideFrame = (g: UILayoutGuide): Frame => {
      const base = g.owningView === host ? hostFrame : frames.get(g.owningView!) ?? hostFrame;
      const inset = (i: NSDirectionalEdgeInsets): Frame => ({
        x: add(base.x, k(i.leading)), y: add(base.y, k(i.top)),
        w: add(base.w, k(-(i.leading + i.trailing))), h: add(base.h, k(-(i.top + i.bottom))),
      });
      if (g.kind === 'margins') return inset(g.owningView === host ? margins : (g.owningView as LayoutHost).autoLayoutMargins?.() ?? margins);
      if (g.kind === 'safeArea') return inset(g.owningView === host ? safe : zero);
      if (g.kind === 'readable') {
        // readableContentGuide: the layout margins, narrowed to a centred readable-width column on wide views.
        const m = g.owningView === host ? margins : (g.owningView as LayoutHost).autoLayoutMargins?.() ?? margins;
        const readable = parseFloat(getComputedStyle(host).getPropertyValue('--ui-readable-width')) || 672;
        const side = Math.max(0, (W - readable) / 2);
        return inset({ top: m.top, bottom: m.bottom, leading: Math.max(m.leading, side), trailing: Math.max(m.trailing, side) });
      }
      if (g.kind === 'keyboard') {
        // The window's keyboard frame (reserved, never drawn) while a text input is active; the safe area's bottom edge otherwise.
        const kb = parseFloat(getComputedStyle(host).getPropertyValue('--ui-keyboard-height')) || 0;
        const h = Math.max(kb, safe.bottom);
        return { x: base.x, y: add(base.y, add(base.h, k(-h))), w: base.w, h: k(h) };
      }
      const f: Frame = { x: v(s.addVariable()), y: v(s.addVariable()), w: v(s.addVariable()), h: v(s.addVariable()) };
      return f;
    };
    for (const p of participants) {
      const f: Frame = { x: v(s.addVariable()), y: v(s.addVariable()), w: v(s.addVariable()), h: v(s.addVariable()) };
      frames.set(p, f);
    }
    for (const item of items) if (item instanceof UILayoutGuide && !frames.has(item)) frames.set(item, guideFrame(item));

    const req = (e: Expr, relation: LinearRelation, priority: number) => s.add({ terms: e.terms, constant: e.constant, relation, priority });
    req(v(H), 'ge', 1000);
    req(add(v(H), k(-minH)), 'ge', 1000);
    req(v(H), 'eq', 1); // as small as possible
    for (const p of participants) {
      const f = frames.get(p)!;
      req(f.w, 'ge', 1000); req(f.h, 'ge', 1000);
      req(f.x, 'eq', 0.5); req(f.y, 'eq', 0.5); // ambiguous layouts settle at the origin
      const size = intrinsic.get(p)!;
      if (size.w > 0) {
        req(add(f.w, k(-size.w)), 'ge', contentCompressionResistancePriority(p, 'horizontal'));
        req(add(f.w, k(-size.w)), 'le', contentHuggingPriority(p, 'horizontal'));
      }
      // A scroll view has no intrinsic height: a short container (a keyboard frame) shrinks it and it scrolls.
      const scrolls = ['auto', 'scroll'].includes(getComputedStyle(p).overflowY);
      if (size.h > 0 && !scrolls) {
        req(add(f.h, k(-size.h)), 'ge', contentCompressionResistancePriority(p, 'vertical'));
        req(add(f.h, k(-size.h)), 'le', contentHuggingPriority(p, 'vertical'));
      }
    }
    const attr = (a: NSLayoutAnchor): Expr => {
      const f = frames.get(a.item) ?? hostFrame;
      const el = a.item instanceof UILayoutGuide ? null : a.item;
      switch (a.attribute) {
        case 'leading': case 'left': return f.x;
        case 'trailing': case 'right': return add(f.x, f.w);
        case 'centerX': return add(f.x, scale(f.w, 0.5));
        case 'top': return f.y;
        case 'bottom': return add(f.y, f.h);
        case 'centerY': return add(f.y, scale(f.h, 0.5));
        case 'width': return f.w;
        case 'height': return f.h;
        // Baselines: one line of the view's text (its single-line intrinsic height) from the top / bottom.
        case 'firstBaseline': return add(f.y, k((el && intrinsic.get(el)?.h ? Math.min(intrinsic.get(el)!.h, 22) : 17) * 0.78));
        case 'lastBaseline': return add(add(f.y, f.h), k(-(el && intrinsic.get(el)?.h ? Math.min(intrinsic.get(el)!.h, 22) : 17) * 0.22));
      }
    };
    for (const c of constraints) {
      const lhs = attr(c.firstAnchor);
      const rhs = c.secondAnchor ? add(scale(attr(c.secondAnchor), c.multiplier), k(c.constant)) : k(c.constant);
      const e = add(lhs, rhs, -1);
      req(e, c.relation === 'equal' ? 'eq' : c.relation === 'greaterThanOrEqual' ? 'ge' : 'le', c.priority);
    }
    const values = s.solve();
    const val = (e: Expr) => { let r = e.constant; for (const [i, c] of e.terms) r += c * values[i]; return r; };
    return { H: values[H], frames: new Map(participants.map((p) => { const f = frames.get(p)!; return [p, { x: val(f.x), y: val(f.y), w: val(f.w), h: val(f.h) }]; })) };
  };

  let result = solveOnce();
  // Height for width: text wraps at the solved width, so measure again there and re-solve.
  let changed = false;
  const next = new Map(intrinsic);
  for (const p of participants) {
    const size = intrinsic.get(p)!;
    if (!size.h) continue;
    const at = measureAligned(p, Math.max(0, result.frames.get(p)!.w + alignInsets(p).leading + alignInsets(p).trailing));
    if (Math.abs(at.h - size.h) > 0.5) { next.set(p, { w: size.w, h: at.h }); changed = true; }
  }
  if (changed) { intrinsic = next; result = solveOnce(); }

  // Apply: frames are in the host's leading-edge space; place them in each view's containing block.
  // UIKit snaps frames to the screen's device pixels (1/3 pt on a 3x phone), not to half points.
  const devScale = (host as HTMLElement & { traitCollection?: { displayScale?: number } }).traitCollection?.displayScale || 2;
  // A third of a point is not a multiple of WebKit's 1/64 pt layout unit and would be floored a pixel short, so take the next unit up.
  const round = (n: number) => Math.ceil(Math.round(n * devScale + 1e-6) / devScale * 64 - 1e-6) / 64;
  // UIKit's self-sizing height is ceiled to a device pixel (76.672 pt on a 3x phone becomes 77, not 76.667); a hair of tolerance keeps whole-point rows from stepping up.
  const H = Math.ceil(Math.ceil(result.H * devScale - 2e-3) / devScale * 64 - 1e-6) / 64;
  // Self-sizing as a minimum height, so CSS can still stretch the host (a full-height board column).
  if (H - minH > 0.25) { host.style.minHeight = `${H}px`; host.dataset.autoLayoutHeight = '1'; }
  hostSizes.set(host, { w: W, h: Math.max(H, minH) });
  const hostRect = host.getBoundingClientRect();
  const s = hostRect.width && host.offsetWidth ? hostRect.width / host.offsetWidth : 1;
  for (const p of participants) {
    const f = result.frames.get(p)!;
    const st = p.style;
    st.position = 'absolute'; st.margin = '0px'; st.boxSizing = 'border-box';
    st.left = '0px'; st.top = '0px'; st.right = 'auto'; st.bottom = 'auto';
    const r = p.getBoundingClientRect();
    const dx = (r.left - hostRect.left) / s, dy = (r.top - hostRect.top) / s;
    const ai = alignInsets(p);
    const fw = f.w + ai.leading + ai.trailing, fh = f.h + ai.top + ai.bottom;
    const x = rtl ? W - (f.x - ai.trailing) - fw : f.x - ai.leading;
    st.left = `${round(x - dx)}px`; st.top = `${round(f.y - ai.top - dy)}px`;
    st.width = `${round(fw)}px`; st.height = `${round(fh)}px`;
    // A scroll view under the host's safe area (its controller's bars) adjusts its content inset, as UIKit's do.
    const adjusting = p as HTMLElement & { adjustContentInsetForSafeArea?: (o: { top: number; bottom: number }) => void };
    adjusting.adjustContentInsetForSafeArea?.({ top: Math.max(0, safe.top - f.y), bottom: Math.max(0, f.y + f.h - (H - safe.bottom)) });
  }
}
