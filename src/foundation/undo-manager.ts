/**
 * UndoManager (Foundation NSUndoManager): records inverse operations so ⌘Z / ⇧⌘Z (and shake) can reverse them.
 * Each window owns one; views and view controllers reach it as `undoManager` (UIResponder.undoManager).
 *
 *   undoManager.registerUndo(store, (s) => s.restore(issue));
 *   undoManager.setActionName('Delete Issue');
 *
 * Registrations made in the same event (until the next microtask) form one undoable group (groupsByEvent).
 * Registrations made while undoing go to the redo stack, and vice versa, as in Foundation.
 */
interface UndoGroup { actions: (() => void)[]; name: string }

export class UndoManager extends EventTarget {
  /** levelsOfUndo: 0 = unlimited. */
  levelsOfUndo = 0;
  groupsByEvent = true;
  #undo: UndoGroup[] = [];
  #redo: UndoGroup[] = [];
  #open: UndoGroup | null = null;
  #explicitDepth = 0;
  #undoing = false;
  #redoing = false;

  get canUndo() { return this.#undo.length > 0 || !!this.#open?.actions.length; }
  get canRedo() { return this.#redo.length > 0; }
  get isUndoing() { return this.#undoing; }
  get isRedoing() { return this.#redoing; }
  get undoActionName() { return this.#undo.at(-1)?.name ?? ''; }
  get redoActionName() { return this.#redo.at(-1)?.name ?? ''; }
  /** "Undo Delete Issue" */
  get undoMenuItemTitle() { return this.undoActionName ? `Undo ${this.undoActionName}` : 'Undo'; }
  get redoMenuItemTitle() { return this.redoActionName ? `Redo ${this.redoActionName}` : 'Redo'; }

  beginUndoGrouping() {
    if (this.#explicitDepth++ === 0) { this.closeImplicit(); this.#open = { actions: [], name: '' }; }
  }
  endUndoGrouping() {
    if (this.#explicitDepth === 0) throw new Error('endUndoGrouping without beginUndoGrouping');
    if (--this.#explicitDepth === 0) this.commit();
  }

  /** registerUndo(withTarget:handler:) */
  registerUndo<T>(target: T, handler: (target: T) => void) {
    const action = () => handler(target);
    if (this.#undoing) { this.stackFor('redo').actions.push(action); return; }
    if (this.#redoing) { this.stackFor('undo').actions.push(action); return; }
    if (!this.#open) {
      this.#open = { actions: [], name: '' };
      if (this.groupsByEvent && this.#explicitDepth === 0) queueMicrotask(() => this.closeImplicit());
    }
    this.#open.actions.push(action);
    this.#redo = [];
  }

  /** setActionName(_:): names the group being recorded (or, while undoing / redoing, the inverse group). */
  setActionName(name: string) {
    if (this.#undoing) { const g = this.#redo.at(-1); if (g) g.name = name; return; }
    if (this.#redoing) { const g = this.#undo.at(-1); if (g) g.name = name; return; }
    if (this.#open) this.#open.name = name;
    else { const g = this.#undo.at(-1); if (g) g.name = name; }
  }

  undo() {
    this.closeImplicit();
    const g = this.#undo.pop();
    if (!g) return;
    this.#undoing = true;
    this.#redo.push({ actions: [], name: g.name });
    try { for (const a of [...g.actions].reverse()) a(); }
    finally { this.#undoing = false; this.dropIfEmpty(this.#redo); this.changed(); }
  }

  redo() {
    const g = this.#redo.pop();
    if (!g) return;
    this.#redoing = true;
    this.#undo.push({ actions: [], name: g.name });
    try { for (const a of [...g.actions].reverse()) a(); }
    finally { this.#redoing = false; this.dropIfEmpty(this.#undo); this.changed(); }
  }

  removeAllActions() { this.#undo = []; this.#redo = []; this.#open = null; this.changed(); }

  private stackFor(which: 'undo' | 'redo') {
    const stack = which === 'undo' ? this.#undo : this.#redo;
    if (!stack.length) stack.push({ actions: [], name: '' });
    return stack.at(-1)!;
  }
  private dropIfEmpty(stack: UndoGroup[]) { if (stack.length && !stack.at(-1)!.actions.length) stack.pop(); }
  private closeImplicit() { if (this.#open && this.#explicitDepth === 0) this.commit(); }
  private commit() {
    const g = this.#open;
    this.#open = null;
    if (!g?.actions.length) return;
    this.#undo.push(g);
    if (this.levelsOfUndo > 0 && this.#undo.length > this.levelsOfUndo) this.#undo.shift();
    this.changed();
  }
  private changed() { this.dispatchEvent(new Event('change')); }
}
