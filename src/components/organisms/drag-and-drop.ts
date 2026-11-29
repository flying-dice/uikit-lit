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
import { closestComposed } from '../../foundation/view.js';
import type { UICollectionView } from './collection-view.js';
import { IndexPath, NSDiffableDataSourceSnapshot, type ItemIdentifier } from './diffable-data-source.js';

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
  /** location(in:) — the pointer in the view's coordinate space. */
  location(view: HTMLElement) { const r = view.getBoundingClientRect(); return { x: this.point.x - r.left, y: this.point.y - r.top }; }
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

export interface UICollectionViewDragDelegate {
  /** collectionView(_:itemsForBeginning:at:) */
  itemsForBeginning(collectionView: UICollectionView, session: UIDragSession, indexPath: IndexPath): UIDragItem[];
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
  /** collectionView(_:dropSessionDidEnd:) */
  dropSessionDidEnd?(collectionView: UICollectionView, session: UIDragSession): void;
}

/** UICollectionViewDiffableDataSource.ReorderingHandlers */
export interface UICollectionViewDiffableDataSourceReorderingHandlers<I extends ItemIdentifier = ItemIdentifier> {
  canReorderItem?: (item: I) => boolean;
  didReorder?: (transaction: { initialSnapshot: NSDiffableDataSourceSnapshot<ItemIdentifier, I>; finalSnapshot: NSDiffableDataSourceSnapshot<ItemIdentifier, I> }) => void;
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

/** A copy of a cell for the drag preview, rebuilt from its configurations (cells render from properties). */
function previewOf(cell: HTMLElement): HTMLElement {
  const copy = document.createElement(cell.localName) as HTMLElement & Record<string, unknown>;
  const src = cell as HTMLElement & Record<string, unknown>;
  for (const k of ['contentConfiguration', 'backgroundConfiguration', 'accessories', 'configuration', 'text', 'secondaryText', 'image', 'imageTintColor', 'cellBackgroundColor']) {
    if (k in src && src[k] != null) copy[k] = src[k];
  }
  if (!copy.contentConfiguration && !copy.text) copy.innerHTML = cell.innerHTML; // custom content (plain light DOM)
  return copy;
}

class DragController {
  private session: UIDragSession;
  private preview: HTMLElement;
  private placeholder: HTMLDivElement;
  private win: HTMLElement;
  private scale = 1;
  private grab = { x: 0, y: 0 };
  private dest: { cv: DragHost; indexPath: IndexPath | null; proposal: UICollectionViewDropProposal; target: HTMLElement | null } | null = null;
  private scrollTimer = 0;

  constructor(private source: DragHost, private cell: HTMLElement, start: PointerEvent, private items: UIDragItem[], session: UIDragSession) {
    this.session = session;
    this.session.items = items;
    this.win = closestComposed(cell, 'ui-window') as HTMLElement ?? document.body;
    const w = this.win.getBoundingClientRect();
    this.scale = w.width / (this.win.offsetWidth || w.width) || 1;
    const r = cell.getBoundingClientRect();
    this.grab = { x: start.clientX - r.left, y: start.clientY - r.top };
    // Preview: a copy of the cell, lifted, following the pointer above everything in the window.
    this.preview = previewOf(cell);
    this.preview.setAttribute('role', 'presentation');
    Object.assign(this.preview.style, {
      position: 'fixed', zIndex: '2000', pointerEvents: 'none', margin: '0', boxSizing: 'border-box',
      width: `${r.width / this.scale}px`, height: `${r.height / this.scale}px`, borderRadius: '10px', overflow: 'hidden',
      boxShadow: '0 10px 30px rgba(0,0,0,0.25)', transform: 'scale(1.03)', opacity: '0.95',
      background: 'var(--ui-color-secondary-system-grouped-background)',
    });
    this.win.append(this.preview);
    // The source collapses; a gap the size of the item marks where it will land.
    this.placeholder = document.createElement('div');
    Object.assign(this.placeholder.style, { height: `${cell.offsetHeight}px`, flex: 'none', transition: 'height 0.15s', pointerEvents: 'none' });
    cell.style.display = 'none';
    this.move(start);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onCancel);
    window.addEventListener('keydown', this.onKey, true);
  }

  private onMove = (e: PointerEvent) => this.move(e);
  private onUp = () => this.finish(true);
  private onCancel = () => this.finish(false);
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
    const scroller = (cv.scrollHeight > cv.clientHeight + 1 ? cv : (cv.closest('ui-view-controller') as HTMLElement & { contentScrollView?: HTMLElement } | null)?.contentScrollView) ?? null;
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
    const dest = this.dest;
    if (dest?.target) (dest.target as HTMLElement & { isHighlighted?: boolean }).isHighlighted = false;
    this.placeholder.remove();
    this.preview.remove();
    this.cell.style.display = '';
    if (drop && dest && (dest.proposal.operation === 'move' || dest.proposal.operation === 'copy')) {
      if (dest.cv.dropDelegate) {
        const same = dest.cv === this.source;
        dest.cv.dropDelegate.performDrop(dest.cv, {
          items: this.items.map((dragItem) => ({ dragItem, sourceIndexPath: same ? this.session.sourceIndexPath : null })),
          destinationIndexPath: dest.indexPath, proposal: dest.proposal, session: this.session, drop: () => {},
        });
      } else if (dest.cv === this.source && dest.indexPath) {
        this.reorder(dest.indexPath);
      }
    }
    dest?.cv.dropDelegate?.dropSessionDidEnd?.(dest.cv, this.session);
    this.source.dragDelegate?.dragSessionDidEnd?.(this.source, this.session);
    active = null;
  }

  /** reorderingHandlers: move the item in the data source's snapshot and report the transaction. */
  private reorder(to: IndexPath) {
    const ds = this.source.dataSource as unknown as {
      reorderingHandlers?: UICollectionViewDiffableDataSourceReorderingHandlers;
      snapshot(): NSDiffableDataSourceSnapshot<ItemIdentifier, ItemIdentifier>;
      apply(s: NSDiffableDataSourceSnapshot<ItemIdentifier, ItemIdentifier>): void;
      itemIdentifier(ip: IndexPath): ItemIdentifier | null;
    };
    const item = ds.itemIdentifier(this.session.sourceIndexPath);
    if (item === null) return;
    const initial = ds.snapshot();
    const final = ds.snapshot();
    const section = final.sectionIdentifiers[to.section];
    const others = final.itemIdentifiersInSection(section).filter((i) => i !== item);
    if (others[to.item] !== undefined) final.moveItem(item, { beforeItem: others[to.item] });
    else if (others.length) final.moveItem(item, { afterItem: others[others.length - 1] });
    else { final.deleteItems([item]); final.appendItems([item], section); }
    ds.apply(final);
    ds.reorderingHandlers?.didReorder?.({ initialSnapshot: initial, finalSnapshot: final });
  }
}

let active: DragController | null = null;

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
