/**
 * Spring loading (UISpringLoadedInteraction) and the multiple-selection pan (UICollectionViewDelegate
 * shouldBeginMultipleSelectionInteractionAt / didBeginMultipleSelectionInteractionAt).
 *
 * UISpringLoadedInteraction: hovering a drag over a target for `delay` activates it; `behavior.shouldAllow` can veto and
 * `effect` (highlight pulse) is told the phase. Timers are injectable so the state machine tests without a clock.
 * The multiple-selection pan: a two-finger pan (or Shift-drag) across cells selects every index between the start and the
 * current cell.
 */
export type UISpringLoadedInteractionState = 'inactive' | 'pending' | 'activated';

export interface UISpringLoadedInteractionContext {
  state: UISpringLoadedInteractionState;
  /** The target that was hovered (the cell or button). */
  target: unknown;
}

export interface UISpringLoadedInteractionBehavior {
  /** shouldAllow(_:with:) */
  shouldAllow?(context: UISpringLoadedInteractionContext): boolean;
  /** interactionDidFinish(_:) */
  interactionDidFinish?(): void;
}

export interface UISpringLoadedInteractionEffect {
  /** interaction(_:didChangeWith:): drive the highlight (pending: pulse, activated: flash). */
  didChange?(context: UISpringLoadedInteractionContext): void;
}

export type SpringTimer = { set(fn: () => void, ms: number): unknown; clear(handle: unknown): void };
const realTimer: SpringTimer = { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) };

export class UISpringLoadedInteraction {
  /** The system's springLoading delay is about 0.5 s before the pulse, 0.65 s to activate. */
  static readonly activationDelay = 650;
  behavior: UISpringLoadedInteractionBehavior | null;
  effect: UISpringLoadedInteractionEffect | null;
  readonly handler: (interaction: UISpringLoadedInteraction, context: UISpringLoadedInteractionContext) => void;
  state: UISpringLoadedInteractionState = 'inactive';
  #target: unknown = null;
  #handle: unknown = null;
  #timer: SpringTimer;

  constructor(init: { handler: UISpringLoadedInteraction['handler']; behavior?: UISpringLoadedInteractionBehavior; effect?: UISpringLoadedInteractionEffect; timer?: SpringTimer }) {
    this.handler = init.handler; this.behavior = init.behavior ?? null; this.effect = init.effect ?? null; this.#timer = init.timer ?? realTimer;
  }

  get context(): UISpringLoadedInteractionContext { return { state: this.state, target: this.#target }; }
  #set(state: UISpringLoadedInteractionState) { this.state = state; this.effect?.didChange?.(this.context); }

  /** A drag entered or moved over `target`. Re-entering the same target keeps the countdown; a new target restarts it. */
  dragHover(target: unknown) {
    if (this.state !== 'inactive' && this.#target === target) return;
    this.dragExit();
    this.#target = target;
    if (this.behavior?.shouldAllow && !this.behavior.shouldAllow({ state: 'pending', target })) return;
    this.#set('pending');
    this.#handle = this.#timer.set(() => {
      this.#handle = null; this.#set('activated'); this.handler(this, this.context);
      this.behavior?.interactionDidFinish?.();
      this.#set('inactive'); this.#target = null;
    }, UISpringLoadedInteraction.activationDelay);
  }

  /** The drag left the target or ended. */
  dragExit() {
    if (this.#handle !== null) { this.#timer.clear(this.#handle); this.#handle = null; }
    if (this.state !== 'inactive') this.#set('inactive');
    this.#target = null;
  }
}

/** Multiple-selection pan: indices selected as the pan runs from `anchor` to the current index (inclusive, either direction). */
export class UIMultipleSelectionInteraction {
  /** collectionView(_:shouldBeginMultipleSelectionInteractionAt:) */
  shouldBegin: ((index: number) => boolean) | null = null;
  /** collectionView(_:didBeginMultipleSelectionInteractionAt:): the view enters editing. */
  didBegin: ((index: number) => void) | null = null;
  /** collectionViewDidEndMultipleSelectionInteraction */
  didEnd: (() => void) | null = null;
  #anchor: number | null = null;
  selection = new Set<number>();

  get isActive() { return this.#anchor !== null; }

  begin(index: number): boolean {
    if (this.shouldBegin && !this.shouldBegin(index)) return false;
    this.#anchor = index; this.selection = new Set([index]); this.didBegin?.(index); return true;
  }
  move(index: number, count = Infinity) {
    if (this.#anchor === null) return;
    const lo = Math.max(0, Math.min(this.#anchor, index)), hi = Math.min(count - 1, Math.max(this.#anchor, index));
    this.selection = new Set(Array.from({ length: hi - lo + 1 }, (_, k) => lo + k));
  }
  end(): number[] { const out = [...this.selection].sort((a, b) => a - b); this.#anchor = null; this.didEnd?.(); return out; }
}

/** What a collection view gives the interaction controller (kept DOM-free so the wiring tests without a browser). */
export interface UICollectionViewInteractionHost<C extends { isSelected: boolean }> {
  /** The cells in layout order. */
  cells(): C[];
  /** collectionView(_:shouldBeginMultipleSelectionInteractionAt:): UIKit defaults to false when the delegate doesn't answer. */
  shouldBeginMultipleSelection(cell: C): boolean;
  /** collectionView(_:didBeginMultipleSelectionInteractionAt:) */
  didBeginMultipleSelection(cell: C): void;
  /** collectionViewDidEndMultipleSelectionInteraction(_:) */
  didEndMultipleSelection(): void;
  /** collectionView(_:didSelectItemAt:) / didDeselectItemAt for cells the pan changed. */
  didSelect(cell: C): void;
  didDeselect(cell: C): void;
}

/**
 * Connects UISpringLoadedInteraction and UIMultipleSelectionInteraction to a collection view: the view reports the cell under
 * a drag (`springHover`) or a selection pan (`panBegin` / `panMove` / `panEnd`), and this applies cell selection and the delegate calls.
 */
export class UICollectionViewInteractionController<C extends { isSelected: boolean }> {
  /** collectionView.addInteraction(UISpringLoadedInteraction): activates a hovered cell after the delay. */
  springLoaded: UISpringLoadedInteraction | null = null;
  readonly selectionPan = new UIMultipleSelectionInteraction();
  #panned = new Set<C>();
  constructor(readonly host: UICollectionViewInteractionHost<C>) {
    this.selectionPan.shouldBegin = (i) => { const c = this.host.cells()[i]; return !!c && this.host.shouldBeginMultipleSelection(c); };
    this.selectionPan.didBegin = (i) => { const c = this.host.cells()[i]; if (c) this.host.didBeginMultipleSelection(c); };
    this.selectionPan.didEnd = () => { this.#panned.clear(); this.host.didEndMultipleSelection(); };
  }

  /** A drag is over `cell` (or left the collection view with null). */
  springHover(cell: C | null) {
    if (!this.springLoaded) return;
    if (cell) this.springLoaded.dragHover(cell); else this.springLoaded.dragExit();
  }

  /** The pan started on `cell`. Returns false when the delegate declines. */
  panBegin(cell: C): boolean {
    const i = this.host.cells().indexOf(cell);
    if (i < 0 || !this.selectionPan.begin(i)) return false;
    this.#apply();
    return true;
  }
  /** The pan reached `cell`: everything between the start and it is selected, cells the pan left behind are deselected. */
  panMove(cell: C) {
    const i = this.host.cells().indexOf(cell);
    if (i < 0 || !this.selectionPan.isActive) return;
    this.selectionPan.move(i, this.host.cells().length);
    this.#apply();
  }
  panEnd(): number[] { return this.selectionPan.isActive ? this.selectionPan.end() : []; }

  #apply() {
    const cells = this.host.cells();
    const inRange = new Set([...this.selectionPan.selection].map((i) => cells[i]).filter(Boolean));
    for (const c of this.#panned) if (!inRange.has(c)) { c.isSelected = false; this.host.didDeselect(c); }
    for (const c of inRange) if (!c.isSelected) { c.isSelected = true; this.host.didSelect(c); }
    this.#panned = inRange;
  }
}
