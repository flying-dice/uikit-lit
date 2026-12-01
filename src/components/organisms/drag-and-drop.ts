/**
 * Drag and drop for collection views (UICollectionViewDragDelegate / UICollectionViewDropDelegate, UIDragItem,
 * NSItemProvider, UICollectionViewDropProposal, UICollectionViewDropCoordinator), in-app only.
 *
 *   collectionView.dragInteractionEnabled = true;
 *   collectionView.dragDelegate = {
 *     itemsForBeginning: (cv, session, indexPath) => { const item = new UIDragItem(new NSItemProvider(issue.key)); item.localObject = id; return [item]; },
 *   };
 *   collectionView.dropDelegate = {
 *     dropSessionDidUpdate: (cv, session, destination) => new UICollectionViewDropProposal('move', 'insertAtDestinationIndexPath'),
 *     performDrop: (cv, coordinator) => { store.move(coordinator.items[0].dragItem.localObject, to: coordinator.destinationIndexPath); },
 *   };
 *
 * Touch: a long press lifts the item and moving starts the drag (releasing without moving shows the context menu);
 * with a mouse, dragging starts on movement (iPad pointer behaviour). The preview follows the pointer above the window;
 * the source cell collapses and a gap opens where the item will land. A diffable data source's reorderingHandlers
 * reorder within one collection view without a drop delegate.
 */
import { closestComposed, closestKind } from '../../foundation/view.js';
import type { UICollectionView } from './collection-view.js';
import { cssColor } from '../../foundation/color.js';
import { IndexPath, NSDiffableDataSourceSectionSnapshot, NSDiffableDataSourceSnapshot, type ItemIdentifier } from './diffable-data-source.js';

/** NSItemProvider (string payloads, for in-app drags). */
export class NSItemProvider {
  constructor(readonly object: string = '') {}
}

/** UIDragItem(itemProvider:) */
export class UIDragItem {
  /** UIDragItem.localObject: in-app payload (an identifier). */
  localObject: unknown = null;
  constructor(readonly itemProvider: NSItemProvider) {}
}

/** UIDragSession / UIDropSession (one object: drags are in-app, so the drop session is the local drag session). */
export class UIDragSession {
  items: UIDragItem[] = [];
  /** UIDragSession.localContext */
  localContext: unknown = null;
  /** @internal */ point = { x: 0, y: 0 };
  constructor(readonly sourceCollectionView: UICollectionView, readonly sourceIndexPath: IndexPath) {}
  /**
   * location(in:) — the pointer in the view's coordinate space: points from its top-left, plus its scroll offset (a
   * scroll view's bounds origin is its content offset), so it matches layoutAttributesForItem(at:) frames.
   */
  location(view: HTMLElement) {
    const r = view.getBoundingClientRect();
    const k = r.width && view.offsetWidth ? r.width / view.offsetWidth : 1;
    return { x: (this.point.x - r.left) / k + view.scrollLeft, y: (this.point.y - r.top) / k + view.scrollTop };
  }
  /** UIDropSession.localDragSession */
  get localDragSession() { return this; }
}

export type UIDropOperation = 'cancel' | 'forbidden' | 'copy' | 'move';
export type UICollectionViewDropIntent = 'unspecified' | 'insertAtDestinationIndexPath' | 'insertIntoDestinationIndexPath';

/** UICollectionViewDropProposal(operation:intent:) */
export class UICollectionViewDropProposal {
  constructor(readonly operation: UIDropOperation, readonly intent: UICollectionViewDropIntent = 'unspecified') {}
}

/** UICollectionViewDropCoordinator */
export interface UICollectionViewDropCoordinator {
  items: { dragItem: UIDragItem; sourceIndexPath: IndexPath | null }[];
  destinationIndexPath: IndexPath | null;
  proposal: UICollectionViewDropProposal;
  session: UIDragSession;
  /** drop(_:toItemAt:) — the drop animation target (the kit settles the preview without animating). */
  drop(dragItem: UIDragItem, toItemAt: IndexPath): void;
}

/** UIDragPreviewParameters: the lifted preview's shape (visiblePath) and background. */
export class UIDragPreviewParameters {
  /** A UIBezierPath (in the cell's bounds) clipping the preview, e.g. a rounded rect. */
  visiblePath: { cgPath: string } | null = null;
  backgroundColor: string | null = null;
}

export interface UICollectionViewDragDelegate {
  /** collectionView(_:itemsForBeginning:at:) */
  itemsForBeginning(collectionView: UICollectionView, session: UIDragSession, indexPath: IndexPath): UIDragItem[];
  /** collectionView(_:itemsForAddingTo:at:point:) — tapping another cell with a second finger during a drag adds it. */
  itemsForAddingTo?(collectionView: UICollectionView, session: UIDragSession, indexPath: IndexPath, point: { x: number; y: number }): UIDragItem[];
  /** collectionView(_:dragPreviewParametersForItemAt:) */
  dragPreviewParametersForItemAt?(collectionView: UICollectionView, indexPath: IndexPath): UIDragPreviewParameters | null;
  /** collectionView(_:dragSessionWillBegin:) */
  dragSessionWillBegin?(collectionView: UICollectionView, session: UIDragSession): void;
  /** collectionView(_:dragSessionDidEnd:) */
  dragSessionDidEnd?(collectionView: UICollectionView, session: UIDragSession): void;
}

export interface UICollectionViewDropDelegate {
  /** collectionView(_:canHandle:) */
  canHandle?(collectionView: UICollectionView, session: UIDragSession): boolean;
  /** collectionView(_:dropSessionDidUpdate:withDestinationIndexPath:) */
  dropSessionDidUpdate?(collectionView: UICollectionView, session: UIDragSession, destinationIndexPath: IndexPath | null): UICollectionViewDropProposal;
  /** collectionView(_:performDropWith:) */
  performDrop(collectionView: UICollectionView, coordinator: UICollectionViewDropCoordinator): void;
  /** collectionView(_:dropSessionDidEnter:) */
  dropSessionDidEnter?(collectionView: UICollectionView, session: UIDragSession): void;
  /** collectionView(_:dropSessionDidExit:) */
  dropSessionDidExit?(collectionView: UICollectionView, session: UIDragSession): void;
  /** collectionView(_:dropSessionDidEnd:) — sent to every collection view the session entered. */
  dropSessionDidEnd?(collectionView: UICollectionView, session: UIDragSession): void;
  /** collectionView(_:dropPreviewParametersForItemAt:) (the drop settles without an animation here). */
  dropPreviewParametersForItemAt?(collectionView: UICollectionView, indexPath: IndexPath): UIDragPreviewParameters | null;
}

/** UICollectionViewDiffableDataSource.ReorderingHandlers */
export interface UICollectionViewDiffableDataSourceReorderingHandlers<I extends ItemIdentifier = ItemIdentifier> {
  canReorderItem?: (item: I) => boolean;
  didReorder?: (transaction: NSDiffableDataSourceTransaction<ItemIdentifier, I>) => void;
}

/**
 * CollectionDifference<Element>.Change: Swift's `.insert(offset:element:associatedWith:)` /
 * `.remove(offset:element:associatedWith:)`, told apart by `kind`.
 */
export interface CollectionDifferenceChange<E> { kind: 'insert' | 'remove'; offset: number; element: E; associatedWith: number | null }
/** CollectionDifference<Element>: removals (old offsets) and insertions (new offsets); a move pairs one of each. */
export interface CollectionDifference<E> { insertions: CollectionDifferenceChange<E>[]; removals: CollectionDifferenceChange<E>[] }
/** NSDiffableDataSourceTransaction: what a reorder changed. `difference` is over the flattened item identifiers. */
export interface NSDiffableDataSourceTransaction<S extends ItemIdentifier, I extends ItemIdentifier> {
  initialSnapshot: NSDiffableDataSourceSnapshot<S, I>;
  finalSnapshot: NSDiffableDataSourceSnapshot<S, I>;
  difference: CollectionDifference<I>;
  /** sectionTransactions: one per section the reorder changed. */
  sectionTransactions: NSDiffableDataSourceSectionTransaction<S, I>[];
}
/** NSDiffableDataSourceSectionTransaction: one section's section snapshots around a reorder (`difference` is over their items). */
export interface NSDiffableDataSourceSectionTransaction<S extends ItemIdentifier, I extends ItemIdentifier> {
  sectionIdentifier: S;
  initialSnapshot: NSDiffableDataSourceSectionSnapshot<I>;
  finalSnapshot: NSDiffableDataSourceSectionSnapshot<I>;
  difference: CollectionDifference<I>;
}

/** Array.difference(from:) with moves inferred (each element appears once, as identifiers do). */
export function collectionDifference<E>(from: readonly E[], to: readonly E[]): CollectionDifference<E> {
  // Longest common subsequence: elements outside it were removed or inserted.
  const n = from.length, m = to.length;
  const lcs = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) lcs[i][j] = from[i] === to[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const kept = new Set<number>(), keptNew = new Set<number>();
  for (let i = 0, j = 0; i < n && j < m;) {
    if (from[i] === to[j]) { kept.add(i); keptNew.add(j); i++; j++; } else if (lcs[i + 1][j] >= lcs[i][j + 1]) i++; else j++;
  }
  const removals = from.flatMap((element, offset) => (kept.has(offset) ? [] : [{ kind: 'remove' as const, offset, element, associatedWith: null as number | null }]));
  const insertions = to.flatMap((element, offset) => (keptNew.has(offset) ? [] : [{ kind: 'insert' as const, offset, element, associatedWith: null as number | null }]));
  for (const r of removals) { const ins = insertions.find((x) => x.element === r.element); if (ins) { r.associatedWith = ins.offset; ins.associatedWith = r.offset; } }
  return { insertions, removals };
}

type DragHost = UICollectionView & {
  dragDelegate: UICollectionViewDragDelegate | null;
  dropDelegate: UICollectionViewDropDelegate | null;
  dragInteractionEnabled: boolean;
};

const isCell = (el: Element) => el.localName === 'ui-collection-view-list-cell' || el.localName === 'ui-collection-view-cell' || 'contentConfiguration' in el;

/** Can this cell start a drag? (Its collection view has a drag delegate, or reordering handlers.) */
export function dragHostFor(cell: HTMLElement): DragHost | null {
  const cv = cell.closest('ui-collection-view') as DragHost | null;
  if (!cv) return null;
  const reorder = (cv.dataSource as { reorderingHandlers?: UICollectionViewDiffableDataSourceReorderingHandlers } | null)?.reorderingHandlers;
  if ((cv.dragDelegate && cv.dragInteractionEnabled) || reorder?.canReorderItem) return cv;
  return null;
}

class DragController {
  private session: UIDragSession;
  /** The lifted preview: a wrapper (shadow, position) holding the cell itself, as UIKit lifts a snapshot of the cell. */
  private preview: HTMLElement;
  /** Where the cell came from, and its inline style, to put it back when the drag ends. */
  private home: { parent: Node; next: Node | null; style: string | null };
  private placeholder: HTMLDivElement;
  private win: HTMLElement;
  private scale = 1;
  private grab = { x: 0, y: 0 };
  private dest: { cv: DragHost; indexPath: IndexPath | null; proposal: UICollectionViewDropProposal; target: HTMLElement | null } | null = null;
  private scrollTimer = 0;
  private pointerId: number;
  /** Collection views the session has entered (dropSessionDidEnd goes to each). */
  private entered = new Set<DragHost>();
  private over: DragHost | null = null;
  /** Cells added with itemsForAddingTo, collapsed until the drag ends, with their source index paths. */
  private added: { cell: HTMLElement; items: UIDragItem[]; indexPath: IndexPath | null }[] = [];

  /** The gap the lifted item will land in, while it's open in `cv`, with the item's index path (its layout slot). */
  liftedItemSlot(cv: HTMLElement): { element: HTMLElement; indexPath: IndexPath } | null {
    return this.source === cv && this.placeholder.isConnected && cv.contains(this.placeholder)
      ? { element: this.placeholder, indexPath: this.session.sourceIndexPath } : null;
  }

  constructor(private source: DragHost, private cell: HTMLElement, start: PointerEvent, private items: UIDragItem[], session: UIDragSession) {
    this.pointerId = start.pointerId;
    this.session = session;
    this.session.items = items;
    this.win = closestComposed(cell, 'ui-window') as HTMLElement ?? document.body;
    const w = this.win.getBoundingClientRect();
    this.scale = w.width / (this.win.offsetWidth || w.width) || 1;
    const r = cell.getBoundingClientRect();
    // UIKit's lifted preview keeps the touch at most ~32 pt below its top edge (measured: touch 33.8 pt below the scaled
    // top on iPhone and iPad for cards 86 and 97 pt tall grabbed at their centre), so a tall card slides down under the finger.
    this.grab = { x: start.clientX - r.left, y: Math.min(start.clientY - r.top, 32.25 * this.scale) };
    // Preview: the cell itself, lifted into the window and following the pointer; its slot in the list collapses.
    const width = r.width / this.scale, height = r.height / this.scale;
    this.home = { parent: cell.parentNode!, next: cell.nextSibling, style: cell.getAttribute('style') };
    this.preview = document.createElement('div');
    this.preview.setAttribute('role', 'presentation');
    Object.assign(this.preview.style, {
      position: 'fixed', zIndex: '2000', pointerEvents: 'none', margin: '0', width: `${width}px`, height: `${height}px`,
      transform: 'scale(1.034)', transformOrigin: `${this.grab.x / this.scale}px ${this.grab.y / this.scale}px`, filter: 'drop-shadow(0 3px 10px rgba(0,0,0,0.3))',
    });
    // dragPreviewParametersForItemAt: the visible path clips the cell; without it, a rounded grouped background.
    const params = source.dragDelegate?.dragPreviewParametersForItemAt?.(source, session.sourceIndexPath);
    const clip = params?.visiblePath ? `path('${params.visiblePath.cgPath}')` : 'inset(0 round 10px)';
    Object.assign(cell.style, { width: `${width}px`, height: `${height}px`, margin: '0', clipPath: clip,
      background: params?.backgroundColor ? cssColor(params.backgroundColor) : 'var(--ui-color-secondary-system-grouped-background)' });
    source.dragDelegate?.dragSessionWillBegin?.(source, session);
    cell.toggleAttribute('lifted', true);
    this.preview.append(cell);
    this.win.append(this.preview);
    // A gap the size of the item marks where it will land.
    this.placeholder = document.createElement('div');
    Object.assign(this.placeholder.style, { height: `${height}px`, flex: 'none', transition: 'height 0.15s', pointerEvents: 'none' });
    this.move(start);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onCancel);
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('pointerdown', this.onOtherPointer, true);
  }

  private onMove = (e: PointerEvent) => { if (e.pointerId === this.pointerId) this.move(e); };
  private onUp = (e: PointerEvent) => { if (e.pointerId === this.pointerId) this.finish(true); };
  private onCancel = (e: PointerEvent) => { if (e.pointerId === this.pointerId) this.finish(false); };
  /** itemsForAddingTo: another pointer tapping a cell of a draggable collection view adds its items to the session. */
  private onOtherPointer = (e: PointerEvent) => {
    if (e.pointerId === this.pointerId) return;
    const path = e.composedPath() as Element[];
    const cell = path.find((el) => el instanceof HTMLElement && isCell(el)) as HTMLElement | undefined;
    const cv = cell ? (cell.closest('ui-collection-view') as DragHost | null) : null;
    const indexPath = cv && cell ? cv.indexPathForCell(cell) : null;
    if (!cv || !cell || !indexPath || cell === this.cell || this.added.some((a) => a.cell === cell)) return;
    const more = cv.dragDelegate?.itemsForAddingTo?.(cv, this.session, indexPath, { x: e.clientX, y: e.clientY }) ?? [];
    if (!more.length) return;
    e.preventDefault(); e.stopPropagation();
    this.items.push(...more);
    this.session.items = this.items;
    this.added.push({ cell, items: more, indexPath: cv === this.source ? indexPath : null });
    cell.style.display = 'none';
    this.preview.dataset.count = String(this.items.length);
  };
  private onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); this.finish(false); } };

  private move(e: PointerEvent) {
    this.session.point = { x: e.clientX, y: e.clientY };
    const w = this.win.getBoundingClientRect();
    this.preview.style.left = `${(e.clientX - w.left - this.grab.x) / this.scale}px`;
    this.preview.style.top = `${(e.clientY - w.top - this.grab.y) / this.scale}px`;
    this.updateDestination(e.clientX, e.clientY);
    this.autoScroll(e.clientY);
  }

  /** The drop-capable collection view under the pointer (walking out of shadow roots). */
  private hostAt(x: number, y: number): DragHost | null {
    let el: Element | null = document.elementFromPoint(x, y);
    while (el) {
      if (el.localName === 'ui-collection-view') {
        const cv = el as DragHost;
        const reorder = (cv.dataSource as { reorderingHandlers?: UICollectionViewDiffableDataSourceReorderingHandlers } | null)?.reorderingHandlers;
        if (cv.dropDelegate ? cv.dropDelegate.canHandle?.(cv, this.session) ?? true : (cv === this.source && !!reorder?.canReorderItem)) return cv;
      }
      el = el.parentElement ?? ((el.getRootNode() as ShadowRoot).host ?? null);
    }
    return null;
  }

  private updateDestination(x: number, y: number) {
    const cv = this.hostAt(x, y);
    // dropSessionDidEnter / DidExit as the pointer moves between collection views.
    if (cv !== this.over) {
      if (this.over) this.over.dropDelegate?.dropSessionDidExit?.(this.over, this.session);
      if (cv) { cv.dropDelegate?.dropSessionDidEnter?.(cv, this.session); this.entered.add(cv); }
      this.over = cv;
    }
    this.dest?.target && ((this.dest.target as HTMLElement & { isHighlighted?: boolean }).isHighlighted = false);
    if (!cv) { this.placeholder.remove(); this.dest = null; return; }
    const sections = [...cv.children].filter((c) => c.localName === 'ui-list-section' || c.localName === 'ui-collection-layout-section') as HTMLElement[];
    let sectionIndex = sections.findIndex((s) => { const r = s.getBoundingClientRect(); return y >= r.top && y <= r.bottom; });
    if (sectionIndex < 0) sectionIndex = sections.length - 1;
    const section = sections[sectionIndex] ?? null;
    let indexPath: IndexPath | null = null;
    let target: HTMLElement | null = null;
    let before: Element | null = null;
    if (section) {
      const cells = [...section.children].filter((c) => isCell(c) && c !== this.cell && (c as HTMLElement).style.display !== 'none') as HTMLElement[];
      let index = cells.length;
      for (let i = 0; i < cells.length; i++) {
        const r = cells[i].getBoundingClientRect();
        if (y >= r.top && y <= r.bottom) target = cells[i];
        if (y < r.top + r.height / 2) { index = i; break; }
      }
      before = cells[index] ?? null;
      indexPath = new IndexPath(sectionIndex, index);
    }
    const proposal = cv.dropDelegate?.dropSessionDidUpdate?.(cv, this.session, indexPath)
      ?? new UICollectionViewDropProposal(cv.dropDelegate ? 'move' : 'move', 'insertAtDestinationIndexPath');
    if (proposal.operation === 'forbidden' || proposal.operation === 'cancel') { this.placeholder.remove(); this.dest = { cv, indexPath, proposal, target: null }; return; }
    if (proposal.intent === 'insertIntoDestinationIndexPath' && target) {
      this.placeholder.remove();
      (target as HTMLElement & { isHighlighted?: boolean }).isHighlighted = true;
      this.dest = { cv, indexPath: cv.indexPathForCell(target), proposal, target };
      return;
    }
    if (section && this.placeholder.nextElementSibling !== before) section.insertBefore(this.placeholder, before);
    this.dest = { cv, indexPath, proposal, target: null };
  }

  /** Scroll the destination when the pointer nears its top or bottom edge. */
  private autoScroll(y: number) {
    cancelAnimationFrame(this.scrollTimer);
    const cv = this.dest?.cv;
    if (!cv) return;
    const scroller = (cv.scrollHeight > cv.clientHeight + 1 ? cv : (closestKind(cv, 'viewController') as HTMLElement & { contentScrollView?: HTMLElement } | null)?.contentScrollView) ?? null;
    if (!scroller) return;
    const r = scroller.getBoundingClientRect();
    const speed = y < r.top + 48 ? -8 : y > r.bottom - 48 ? 8 : 0;
    if (!speed) return;
    const step = () => { scroller.scrollTop += speed; this.scrollTimer = requestAnimationFrame(step); };
    this.scrollTimer = requestAnimationFrame(step);
  }

  private finish(drop: boolean) {
    cancelAnimationFrame(this.scrollTimer);
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onCancel);
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('pointerdown', this.onOtherPointer, true);
    for (const a of this.added) a.cell.style.display = '';
    const dest = this.dest;
    if (dest?.target) (dest.target as HTMLElement & { isHighlighted?: boolean }).isHighlighted = false;
    this.placeholder.remove();
    // Put the cell back where it was (the drop's snapshot update then moves it as the app decides).
    const { parent, next, style } = this.home;
    parent.insertBefore(this.cell, next && next.parentNode === parent ? next : null);
    this.cell.removeAttribute('lifted');
    if (style === null) this.cell.removeAttribute('style'); else this.cell.setAttribute('style', style);
    this.preview.remove();
    if (drop && dest && (dest.proposal.operation === 'move' || dest.proposal.operation === 'copy')) {
      if (dest.cv.dropDelegate) {
        const same = dest.cv === this.source;
        // A local move into the list is applied by the data source's reorderingHandlers, as in UIKit; the drop
        // delegate's performDrop still runs (it has nothing left to do for such a move).
        const handlers = (dest.cv.dataSource as { reorderingHandlers?: UICollectionViewDiffableDataSourceReorderingHandlers } | null)?.reorderingHandlers;
        if (same && dest.indexPath && handlers?.canReorderItem && dest.proposal.operation === 'move' && dest.proposal.intent === 'insertAtDestinationIndexPath') this.reorder(dest.indexPath);
        dest.cv.dropDelegate.performDrop(dest.cv, {
          items: this.items.map((dragItem) => {
            const added = this.added.find((a) => a.items.includes(dragItem));
            return { dragItem, sourceIndexPath: added ? (same ? added.indexPath : null) : same ? this.session.sourceIndexPath : null };
          }),
          destinationIndexPath: dest.indexPath, proposal: dest.proposal, session: this.session, drop: () => {},
        });
      } else if (dest.cv === this.source && dest.indexPath) {
        this.reorder(dest.indexPath);
      }
    }
    if (dest) this.entered.add(dest.cv);
    for (const cv of this.entered) cv.dropDelegate?.dropSessionDidEnd?.(cv, this.session);
    this.source.dragDelegate?.dragSessionDidEnd?.(this.source, this.session);
    active = null;
  }

  /**
   * reorderingHandlers: move the item in the data source's snapshot and report the transaction. Within one section the
   * move goes through its section snapshot, so an outline keeps its tree: the item (with its children) becomes a sibling
   * of the row it lands before, as in UIKit.
   */
  private reorder(to: IndexPath) {
    type Snapshot = NSDiffableDataSourceSnapshot<ItemIdentifier, ItemIdentifier>;
    type SectionSnapshot = NSDiffableDataSourceSectionSnapshot<ItemIdentifier>;
    const ds = this.source.dataSource as unknown as {
      reorderingHandlers?: UICollectionViewDiffableDataSourceReorderingHandlers;
      snapshot(): Snapshot;
      snapshot(o: { for: ItemIdentifier }): SectionSnapshot;
      apply(s: Snapshot | SectionSnapshot, o?: { to: ItemIdentifier }): void;
      itemIdentifier(ip: IndexPath): ItemIdentifier | null;
    };
    const item = ds.itemIdentifier(this.session.sourceIndexPath);
    if (item === null) return;
    const initial = ds.snapshot();
    const section = initial.sectionIdentifiers[to.section];
    const trees = (snapshot: Snapshot) => new Map(snapshot.sectionIdentifiers.map((sid) => [sid, ds.snapshot({ for: sid })] as const));
    const initialTrees = trees(initial);
    if (initial.sectionIdentifierContainingItem(item) === section) {
      const tree = initialTrees.get(section)!.copy();
      const moved = tree.snapshot(item, true);
      tree.delete([item]);
      const before = tree.visibleItems[to.item];
      if (before !== undefined) tree.insert([item], { before }); else tree.append([item]);
      const graft = (parent: ItemIdentifier) => { const kids = moved.children(parent); tree.append(kids, parent); kids.forEach(graft); };
      graft(item);
      tree.expand(moved.items.filter((i) => moved.isExpanded(i)));
      ds.apply(tree, { to: section });
    } else {
      const final = ds.snapshot();
      const others = final.itemIdentifiersInSection(section).filter((i) => i !== item);
      if (others[to.item] !== undefined) final.moveItem(item, { beforeItem: others[to.item] });
      else if (others.length) final.moveItem(item, { afterItem: others[others.length - 1] });
      else { final.deleteItems([item]); final.appendItems([item], section); }
      ds.apply(final);
    }
    const final = ds.snapshot();
    const finalTrees = trees(final);
    const sectionTransactions = [...new Set([...initial.sectionIdentifiers, ...final.sectionIdentifiers])].flatMap((sid) => {
      const a = initialTrees.get(sid) ?? new NSDiffableDataSourceSectionSnapshot<ItemIdentifier>();
      const b = finalTrees.get(sid) ?? new NSDiffableDataSourceSectionSnapshot<ItemIdentifier>();
      const difference = collectionDifference(a.items, b.items);
      const changed = difference.insertions.length || difference.removals.length
        || a.items.some((i) => a.parent(i) !== b.parent(i));
      return changed ? [{ sectionIdentifier: sid, initialSnapshot: a, finalSnapshot: b, difference }] : [];
    });
    ds.reorderingHandlers?.didReorder?.({
      initialSnapshot: initial, finalSnapshot: final, sectionTransactions,
      difference: collectionDifference(initial.itemIdentifiers, final.itemIdentifiers),
    });
  }
}

let active: DragController | null = null;

/**
 * @internal While a cell of `cv` is lifted, its layout slot is the gap where it will land, as in UIKit, where the dragged
 * item's layout attributes follow the drop position (layoutAttributesForItem(at:) and indexPathForItem(at:) use it).
 */
export function liftedItemSlot(cv: HTMLElement): { element: HTMLElement; indexPath: IndexPath } | null {
  return active?.liftedItemSlot(cv) ?? null;
}

/**
 * Start a drag from `cell` (called by cells once their drag gesture is recognised). Returns false when the
 * collection view has no drag delegate (or reordering handlers) or the delegate offers no items.
 */
export function beginDrag(cell: HTMLElement, start: PointerEvent): boolean {
  if (active) return false;
  const cv = dragHostFor(cell);
  const indexPath = cv?.indexPathForCell(cell);
  if (!cv || !indexPath) return false;
  let items: UIDragItem[];
  const session = new UIDragSession(cv, indexPath);
  if (cv.dragDelegate) items = cv.dragDelegate.itemsForBeginning(cv, session, indexPath);
  else {
    const ds = cv.dataSource as unknown as { reorderingHandlers?: UICollectionViewDiffableDataSourceReorderingHandlers; itemIdentifier(ip: IndexPath): ItemIdentifier | null };
    const id = ds.itemIdentifier(indexPath);
    if (id === null || !ds.reorderingHandlers?.canReorderItem?.(id)) return false;
    const item = new UIDragItem(new NSItemProvider(String(id)));
    item.localObject = id;
    items = [item];
  }
  if (!items.length) return false;
  active = new DragController(cv, cell, start, items, session);
  return true;
}
