/**
 * Diffable data sources and cell registrations (UICollectionViewDiffableDataSource.h, UICollectionView.h):
 *
 *   const registration = new UICollectionView.CellRegistration<UICollectionViewListCell, string>((cell, indexPath, id) => {
 *     const content = cell.defaultContentConfiguration();
 *     content.text = store.issue(id).title;
 *     cell.contentConfiguration = content;
 *     cell.accessories = [UICellAccessory.disclosureIndicator()];
 *   });
 *   this.dataSource = new UICollectionViewDiffableDataSource<Section, string>(this.collectionView,
 *     (collectionView, indexPath, id) => collectionView.dequeueConfiguredReusableCell(registration, indexPath, id));
 *   const snapshot = new NSDiffableDataSourceSnapshot<Section, string>();
 *   snapshot.appendSections(['main']);
 *   snapshot.appendItems(ids);
 *   this.dataSource.apply(snapshot);
 *
 * Identifiers are primitives (UUID strings, enum names), standing in for Swift's Hashable identifiers. As in UIKit,
 * applying a snapshot keeps the cells of unchanged items: rerun their registration with reconfigureItems() (keeps the
 * element) or reloadItems() (new element). Swift argument labels become option objects:
 * insertItems(ids, { beforeItem }), moveItem(id, { afterItem }).
 */
import type { UICollectionView, UIListSection } from './collection-view.js';
import type { UICollectionViewListCell } from '../molecules/collection-view-list-cell.js';
import type { UIListContentConfiguration } from '../molecules/list-content-configuration.js';
import type { NSCollectionLayoutSection, NSCollectionLayoutEnvironment } from './compositional-layout.js';
import type { UICollectionLayoutSectionView } from './collection-layout-section.js';
import './collection-layout-section.js';
import type { UICollectionViewDiffableDataSourceReorderingHandlers } from './drag-and-drop.js';

export type ItemIdentifier = string | number;

/** IndexPath (section, item). `row` aliases `item`. */
export class IndexPath {
  constructor(readonly section: number, readonly item: number) {}
  get row() { return this.item; }
  equals(other: IndexPath | null | undefined) { return !!other && other.section === this.section && other.item === this.item; }
}

/** NSDiffableDataSourceSnapshot<SectionIdentifierType, ItemIdentifierType> */
export class NSDiffableDataSourceSnapshot<S extends ItemIdentifier, I extends ItemIdentifier> {
  #sections: S[] = [];
  #items = new Map<S, I[]>();
  #reconfigured = new Set<I>();
  #reloaded = new Set<I>();
  #reloadedSections = new Set<S>();

  get numberOfSections() { return this.#sections.length; }
  get numberOfItems() { return this.itemIdentifiers.length; }
  get sectionIdentifiers(): S[] { return [...this.#sections]; }
  get itemIdentifiers(): I[] { return this.#sections.flatMap((s) => this.#items.get(s) ?? []); }
  /** itemIdentifiers(inSection:) */
  itemIdentifiersInSection(section: S): I[] { return [...(this.#items.get(section) ?? [])]; }
  /** numberOfItems(inSection:) */
  numberOfItemsInSection(section: S) { return this.#items.get(section)?.length ?? 0; }
  /** sectionIdentifier(containingItem:) */
  sectionIdentifierContainingItem(item: I): S | null {
    for (const s of this.#sections) if (this.#items.get(s)!.includes(item)) return s;
    return null;
  }
  /** indexOfItem(_:): the item's position in the flattened list. */
  indexOfItem(item: I): number | null { const i = this.itemIdentifiers.indexOf(item); return i < 0 ? null : i; }
  indexOfSection(section: S): number | null { const i = this.#sections.indexOf(section); return i < 0 ? null : i; }

  appendSections(sections: S[]) {
    for (const s of sections) {
      if (this.#items.has(s)) throw new Error(`Duplicate section identifier: ${String(s)}`);
      this.#sections.push(s);
      this.#items.set(s, []);
    }
  }
  /** insertSections(_:beforeSection:) / insertSections(_:afterSection:) */
  insertSections(sections: S[], at: { beforeSection?: S; afterSection?: S }) {
    const ref = at.beforeSection ?? at.afterSection!;
    let i = this.#sections.indexOf(ref);
    if (i < 0) throw new Error(`Unknown section identifier: ${String(ref)}`);
    if (at.afterSection !== undefined) i += 1;
    for (const s of sections) this.#items.set(s, []);
    this.#sections.splice(i, 0, ...sections);
  }
  deleteSections(sections: S[]) {
    this.#sections = this.#sections.filter((s) => !sections.includes(s));
    for (const s of sections) this.#items.delete(s);
  }
  /** appendItems(_:toSection:): the last section when none is given. */
  appendItems(items: I[], toSection?: S) {
    const s = toSection ?? this.#sections.at(-1);
    if (s === undefined || !this.#items.has(s)) throw new Error('appendItems: no such section (append a section first)');
    const all = new Set(this.itemIdentifiers);
    for (const i of items) if (all.has(i)) throw new Error(`Duplicate item identifier: ${String(i)}`);
    this.#items.get(s)!.push(...items);
  }
  /** insertItems(_:beforeItem:) / insertItems(_:afterItem:) */
  insertItems(items: I[], at: { beforeItem?: I; afterItem?: I }) {
    const ref = (at.beforeItem ?? at.afterItem)!;
    const s = this.sectionIdentifierContainingItem(ref);
    if (s === null) throw new Error(`Unknown item identifier: ${String(ref)}`);
    const list = this.#items.get(s)!;
    const i = list.indexOf(ref) + (at.afterItem !== undefined ? 1 : 0);
    list.splice(i, 0, ...items);
  }
  deleteItems(items: I[]) {
    const gone = new Set(items);
    for (const s of this.#sections) this.#items.set(s, this.#items.get(s)!.filter((i) => !gone.has(i)));
  }
  deleteAllItems() { this.#sections = []; this.#items.clear(); }
  /** moveItem(_:beforeItem:) / moveItem(_:afterItem:) */
  moveItem(item: I, at: { beforeItem?: I; afterItem?: I }) {
    this.deleteItems([item]);
    this.insertItems([item], at);
  }
  /** Rerun the cell registrations of these items, keeping their cells. */
  reconfigureItems(items: I[]) { for (const i of items) this.#reconfigured.add(i); }
  /** Replace these items' cells with newly dequeued ones. */
  reloadItems(items: I[]) { for (const i of items) this.#reloaded.add(i); }
  reloadSections(sections: S[]) { for (const s of sections) this.#reloadedSections.add(s); }

  /** @internal */ get reconfiguredItems(): ReadonlySet<I> { return this.#reconfigured; }
  /** @internal */ get reloadedItems(): ReadonlySet<I> { return this.#reloaded; }
  /** @internal */ get reloadedSections(): ReadonlySet<S> { return this.#reloadedSections; }

  copy(): NSDiffableDataSourceSnapshot<S, I> {
    const c = new NSDiffableDataSourceSnapshot<S, I>();
    for (const s of this.#sections) { c.#sections.push(s); c.#items.set(s, [...this.#items.get(s)!]); }
    return c;
  }
}

/** UICollectionView.CellRegistration<Cell, Item>: configures a dequeued cell for an item. */
/**
 * NSDiffableDataSourceSectionSnapshot: one section's items as a tree, with expansion state (outline lists such as the
 * Pages tree). Apply it with `dataSource.apply(sectionSnapshot, { to: section })`.
 */
export class NSDiffableDataSourceSectionSnapshot<I extends ItemIdentifier> {
  #roots: I[] = [];
  #children = new Map<I, I[]>();
  #parent = new Map<I, I | null>();
  #expanded = new Set<I>();

  /** append(_:to:) */
  append(items: I[], to: I | null = null) {
    const list = to === null ? this.#roots : this.#kids(to);
    for (const i of items) { list.push(i); this.#parent.set(i, to); }
  }
  /** insert(_:before:) / insert(_:after:) */
  insert(items: I[], at: { before?: I; after?: I }) {
    const anchor = (at.before ?? at.after)!;
    const parent = this.#parent.get(anchor) ?? null;
    const list = parent === null ? this.#roots : this.#kids(parent);
    const index = list.indexOf(anchor) + (at.after !== undefined ? 1 : 0);
    list.splice(index, 0, ...items);
    for (const i of items) this.#parent.set(i, parent);
  }
  /** delete(_:) — removes the items and their descendants. */
  delete(items: I[]) {
    for (const i of items) {
      if (!this.#parent.has(i)) continue;
      for (const d of this.#descendants(i)) { this.#parent.delete(d); this.#children.delete(d); this.#expanded.delete(d); }
      const parent = this.#parent.get(i) ?? null;
      const list = parent === null ? this.#roots : this.#kids(parent);
      list.splice(list.indexOf(i), 1);
      this.#parent.delete(i); this.#children.delete(i); this.#expanded.delete(i);
    }
  }
  /** deleteAll() */
  deleteAll() { this.#roots = []; this.#children.clear(); this.#parent.clear(); this.#expanded.clear(); }
  expand(items: I[]) { for (const i of items) if (this.#parent.has(i)) this.#expanded.add(i); }
  collapse(items: I[]) { for (const i of items) this.#expanded.delete(i); }
  isExpanded(item: I) { return this.#expanded.has(item); }
  contains(item: I) { return this.#parent.has(item); }
  /** parent(of:) */
  parent(of: I): I | null { return this.#parent.get(of) ?? null; }
  /** level(of:) — 0 for root items. */
  level(of: I): number { let n = 0; for (let p = this.parent(of); p !== null; p = this.parent(p)) n++; return n; }
  /** The direct children of an item (or the root items). */
  children(of: I | null): I[] { return [...(of === null ? this.#roots : this.#children.get(of) ?? [])]; }
  get rootItems(): I[] { return [...this.#roots]; }
  /** Every item, depth first. */
  get items(): I[] { return this.#walk(this.#roots, false); }
  /** The items on screen: depth first, skipping the children of collapsed items. */
  get visibleItems(): I[] { return this.#walk(this.#roots, true); }
  /** isVisible(_:) */
  isVisible(item: I) { for (let p = this.parent(item); p !== null; p = this.parent(p)) if (!this.#expanded.has(p)) return false; return this.contains(item); }
  /** index(of:) among all items, depth first. */
  index(of: I): number | null { const i = this.items.indexOf(of); return i < 0 ? null : i; }
  /** snapshot(of:includingParent:) */
  snapshot(of: I, includingParent = false): NSDiffableDataSourceSectionSnapshot<I> {
    const out = new NSDiffableDataSourceSectionSnapshot<I>();
    const copy = (items: I[], parent: I | null) => {
      out.append(items, parent);
      for (const i of items) { if (this.#expanded.has(i)) out.#expanded.add(i); copy(this.children(i), i); }
    };
    if (includingParent) copy([of], null); else copy(this.children(of), null);
    return out;
  }
  copy(): NSDiffableDataSourceSectionSnapshot<I> {
    const out = new NSDiffableDataSourceSectionSnapshot<I>();
    out.#roots = [...this.#roots];
    out.#children = new Map([...this.#children].map(([k, v]) => [k, [...v]]));
    out.#parent = new Map(this.#parent);
    out.#expanded = new Set(this.#expanded);
    return out;
  }
  #kids(of: I): I[] { let l = this.#children.get(of); if (!l) { l = []; this.#children.set(of, l); } return l; }
  #descendants(of: I): I[] { return this.#walk(this.#children.get(of) ?? [], false); }
  #walk(items: I[], visibleOnly: boolean): I[] {
    const out: I[] = [];
    for (const i of items) { out.push(i); if (!visibleOnly || this.#expanded.has(i)) out.push(...this.#walk(this.#children.get(i) ?? [], visibleOnly)); }
    return out;
  }
}

/** UICollectionViewDiffableDataSource.SectionSnapshotHandlers */
export interface UICollectionViewDiffableDataSourceSectionSnapshotHandlers<I extends ItemIdentifier> {
  shouldExpandItem?: (item: I) => boolean;
  willExpandItem?: (item: I) => void;
  shouldCollapseItem?: (item: I) => boolean;
  willCollapseItem?: (item: I) => void;
  /** Children to show when a parent expands (lazy trees). */
  snapshotForExpandingParent?: (parent: I, currentSnapshot: NSDiffableDataSourceSectionSnapshot<I>) => NSDiffableDataSourceSectionSnapshot<I>;
}

export class UICollectionViewCellRegistration<Cell extends HTMLElement = UICollectionViewListCell, Item = ItemIdentifier> {
  /**
   * `cellClass` is the cell class (Swift's CellRegistration<Cell, Item> type parameter): a custom cell class such as
   * `ProjectSummaryCell`, or a tag ('ui-collection-view-list-cell', the default UICollectionViewListCell).
   */
  constructor(readonly handler: (cell: Cell, indexPath: IndexPath, item: Item) => void, readonly cellClass: string | (new () => Cell) = 'ui-collection-view-list-cell') {}
  /** @internal */ makeCell(): Cell { return makeView(this.cellClass) as Cell; }
  /** @internal */ accepts(el: Element): el is Cell { return typeof this.cellClass === 'string' ? el.localName === this.cellClass : el instanceof this.cellClass; }
  /** The cell's tag name. */
  get cellTag(): string { return typeof this.cellClass === 'string' ? this.cellClass : customElements.getName(this.cellClass as CustomElementConstructor) ?? ''; }
}

/**
 * Builds a cell or supplementary view with `new` (not createElement): a cell's initializer may add subviews to its
 * contentView, as UIKit cells do in init(frame:), which custom-element constructors may only do when called directly.
 */
export function makeView(cls: string | (new () => HTMLElement)): HTMLElement {
  if (typeof cls !== 'string') return new cls();
  const C = customElements.get(cls) as (new () => HTMLElement) | undefined;
  return C ? new C() : document.createElement(cls);
}

/** UICollectionView.elementKindSectionHeader / elementKindSectionFooter */
export const elementKindSectionHeader = 'UICollectionElementKindSectionHeader';
export const elementKindSectionFooter = 'UICollectionElementKindSectionFooter';

/** UICollectionView.SupplementaryRegistration<View>: configures a section header or footer. */
export class UICollectionViewSupplementaryRegistration<View extends HTMLElement = UICollectionViewListCell> {
  constructor(readonly elementKind: string, readonly handler: (view: View, elementKind: string, indexPath: IndexPath) => void, readonly viewClass: string | (new () => View) = 'ui-collection-view-list-cell') {}
  /** @internal */ makeView(): View { return makeView(this.viewClass) as View; }
}

export type UICollectionViewCellProvider<I> = (collectionView: UICollectionView, indexPath: IndexPath, item: I) => HTMLElement | null;
export type UICollectionViewSupplementaryViewProvider = (collectionView: UICollectionView, elementKind: string, indexPath: IndexPath) => HTMLElement | null;

/** What a collection view asks of its data source (UICollectionViewDataSource, as far as lists need it). */
export interface UICollectionViewDataSource {
  itemIdentifier(indexPath: IndexPath): ItemIdentifier | null;
  indexPath(item: ItemIdentifier): IndexPath | null;
  itemForCell(cell: HTMLElement): ItemIdentifier | null;
  cellForItem(item: ItemIdentifier): HTMLElement | null;
  /** Re-evaluate section layouts (the collection view resized). */
  invalidateLayout?(): void;
}

/** UICollectionViewDiffableDataSource<SectionIdentifierType, ItemIdentifierType> */
export class UICollectionViewDiffableDataSource<S extends ItemIdentifier, I extends ItemIdentifier> implements UICollectionViewDataSource {
  supplementaryViewProvider: UICollectionViewSupplementaryViewProvider | null = null;
  /** UICollectionViewDiffableDataSource.reorderingHandlers: lets users reorder items by dragging within the collection view. */
  reorderingHandlers: UICollectionViewDiffableDataSourceReorderingHandlers<I> = {};
  #snapshot = new NSDiffableDataSourceSnapshot<S, I>();
  #cells = new Map<I, HTMLElement>();
  #items = new WeakMap<HTMLElement, I>();
  #sections = new Map<S, UIListSection | UICollectionLayoutSectionView>();
  #sectionSnapshots = new Map<S, NSDiffableDataSourceSectionSnapshot<I>>();
  /** The outline level each cell was last given, so a kept cell's level is only reset when the tree moved it. */
  #levels = new WeakMap<Element, number>();
  /** UICollectionViewDiffableDataSource.sectionSnapshotHandlers: expansion in hierarchical sections. */
  sectionSnapshotHandlers: UICollectionViewDiffableDataSourceSectionSnapshotHandlers<I> = {};

  constructor(readonly collectionView: UICollectionView, readonly cellProvider: UICollectionViewCellProvider<I>) {
    collectionView.dataSource = this;
    // Outline disclosure in a hierarchical section expands / collapses through the section snapshot.
    const toggle = (expand: boolean) => (e: Event) => {
      const cell = e.target as HTMLElement;
      const item = this.#items.get(cell);
      if (item === undefined) return;
      const sid = this.#snapshot.sectionIdentifierContainingItem(item);
      const tree = sid === null ? undefined : this.#sectionSnapshots.get(sid);
      if (!tree || sid === null) return;
      const h = this.sectionSnapshotHandlers;
      if (expand ? h.shouldExpandItem?.(item) === false : h.shouldCollapseItem?.(item) === false) {
        (cell as HTMLElement & { isExpanded?: boolean }).isExpanded = !expand;
        return;
      }
      const next = tree.copy();
      if (expand) {
        h.willExpandItem?.(item);
        const lazy = h.snapshotForExpandingParent?.(item, next.snapshot(item, false));
        if (lazy) { next.delete(next.children(item)); this.#graft(next, lazy, item); }
        next.expand([item]);
      } else {
        h.willCollapseItem?.(item);
        next.collapse([item]);
      }
      this.apply(next, { to: sid });
    };
    collectionView.addEventListener('didExpandItem', toggle(true));
    collectionView.addEventListener('didCollapseItem', toggle(false));
  }

  /** Copies `from`'s tree under `parent` in `into`. */
  #graft(into: NSDiffableDataSourceSectionSnapshot<I>, from: NSDiffableDataSourceSectionSnapshot<I>, parent: I | null) {
    const walk = (items: I[], p: I | null) => { into.append(items, p); for (const i of items) { if (from.isExpanded(i)) into.expand([i]); walk(from.children(i), i); } };
    walk(from.rootItems, parent);
  }

  /** snapshot(for:) — a copy of a section's section snapshot (flat sections give a flat one). */
  snapshotForSection(section: S): NSDiffableDataSourceSectionSnapshot<I> {
    const stored = this.#sectionSnapshots.get(section);
    if (stored) return stored.copy();
    const flat = new NSDiffableDataSourceSectionSnapshot<I>();
    if (this.#snapshot.indexOfSection(section) !== null) flat.append(this.#snapshot.itemIdentifiersInSection(section));
    return flat;
  }

  /** snapshot(): a copy of the current snapshot, to modify and apply. snapshot({ for: section }): that section's section snapshot. */
  snapshot(): NSDiffableDataSourceSnapshot<S, I>;
  snapshot(o: { for: S }): NSDiffableDataSourceSectionSnapshot<I>;
  snapshot(o?: { for: S }): NSDiffableDataSourceSnapshot<S, I> | NSDiffableDataSourceSectionSnapshot<I> {
    return o ? this.snapshotForSection(o.for) : this.#snapshot.copy();
  }

  /** itemIdentifier(for:) */
  itemIdentifier(indexPath: IndexPath): I | null {
    const s = this.#snapshot.sectionIdentifiers[indexPath.section];
    return s === undefined ? null : (this.#snapshot.itemIdentifiersInSection(s)[indexPath.item] ?? null);
  }
  /** indexPath(for:) */
  indexPath(item: I): IndexPath | null {
    const s = this.#snapshot.sectionIdentifierContainingItem(item);
    if (s === null) return null;
    return new IndexPath(this.#snapshot.indexOfSection(s)!, this.#snapshot.itemIdentifiersInSection(s).indexOf(item));
  }
  /** sectionIdentifier(for:) */
  sectionIdentifier(index: number): S | null { return this.#snapshot.sectionIdentifiers[index] ?? null; }

  /** @internal The item a cell element shows. */
  itemForCell(cell: HTMLElement): I | null { return this.#items.get(cell) ?? null; }
  /** @internal The cell element showing an item, if any. */
  cellForItem(item: I): HTMLElement | null { return this.#cells.get(item) ?? null; }

  /** -[UICollectionViewDiffableDataSource applySnapshot:animatingDifferences:] */
  apply(snapshot: NSDiffableDataSourceSnapshot<S, I> | NSDiffableDataSourceSectionSnapshot<I>, options: boolean | { to?: S; animatingDifferences?: boolean } = true) {
    // apply(_:to:animatingDifferences:) — a section snapshot: its visible items become the section's items.
    if (snapshot instanceof NSDiffableDataSourceSectionSnapshot) {
      const to = typeof options === 'object' ? options.to : undefined;
      if (to === undefined) throw new Error('apply(sectionSnapshot) needs { to: sectionIdentifier }');
      const full = this.#snapshot.copy();
      if (full.indexOfSection(to) === null) full.appendSections([to]);
      full.deleteItems(full.itemIdentifiersInSection(to));
      full.appendItems(snapshot.visibleItems, to);
      this.#applyFull(full, new Map([...this.#sectionSnapshots, [to, snapshot.copy()]]));
      return;
    }
    // A plain snapshot makes its sections flat, as in UIKit.
    const kept = new Map([...this.#sectionSnapshots].filter(([sid, tree]) => {
      const items = snapshot.indexOfSection(sid) === null ? null : snapshot.itemIdentifiersInSection(sid);
      return items !== null && items.length === tree.visibleItems.length && items.every((i, n) => i === tree.visibleItems[n]);
    }));
    this.#applyFull(snapshot, kept);
  }

  #applyFull(snapshot: NSDiffableDataSourceSnapshot<S, I>, trees: Map<S, NSDiffableDataSourceSectionSnapshot<I>>) {
    this.#sectionSnapshots = trees;
    const cv = this.collectionView;
    const sections = snapshot.sectionIdentifiers;
    const live = new Set<I>();
    let previousSection: Element | null = null;
    // The data source answers with the new snapshot while the layout and cells are updated, as in UIKit (a section
    // provider may ask for dataSource.sectionIdentifier(for:)).
    this.#snapshot = snapshot.copy();
    sections.forEach((sid, sIndex) => {
      // A section provider decides each section's layout; list layouts (and no provider) render as list sections.
      const provided = this.sectionLayout(sIndex);
      const listConfig = provided ? provided.listConfiguration : cv.collectionViewLayout?.listConfiguration ?? null;
      const tag = provided && !provided.listConfiguration ? 'ui-collection-layout-section' : 'ui-list-section';
      let section = this.#sections.get(sid);
      if (section && section.localName !== tag) { section.remove(); section = undefined; }
      if (!section) {
        section = document.createElement(tag) as UIListSection | UICollectionLayoutSectionView;
        this.#sections.set(sid, section);
      }
      if (section.localName === 'ui-collection-layout-section') (section as UICollectionLayoutSectionView).layoutSection = provided;
      else {
        // A list section keeps its configuration: appearance, separators, header mode and swipe-action providers.
        (section as UIListSection).listConfiguration = provided ? listConfig : null;
        (section as UIListSection).layoutSection = provided;
        if (listConfig) (section as UIListSection).headerMode = listConfig.headerMode;
      }
      const after = previousSection ? previousSection.nextElementSibling : cv.firstElementChild;
      if (section !== after) cv.insertBefore(section, after);
      previousSection = section;
      // Section header / footer views from the supplementary view provider, for the modes the list configuration asks for.
      if (section.localName === 'ui-list-section') {
        const reload = snapshot.reloadedSections.has(sid);
        this.placeSupplementary(section, elementKindSectionHeader, sIndex, (listConfig?.headerMode ?? 'supplementary') === 'supplementary', reload);
        this.placeSupplementary(section, elementKindSectionFooter, sIndex, listConfig?.footerMode === 'supplementary', reload);
      }
      let previousCell: Element | null = null;
      const placed = new Set<Element>();
      snapshot.itemIdentifiersInSection(sid).forEach((id, iIndex) => {
        live.add(id);
        const ip = new IndexPath(sIndex, iIndex);
        let cell = this.#cells.get(id) ?? null;
        const tree = trees.get(sid);
        const level = tree ? tree.level(id) : trees.size ? 0 : null;
        // The outline level reaches the cell before its registration handler, which may change it (UIKit order); a
        // kept cell takes a new level only when its level in the tree changed.
        let configured = false;
        if (!cell || snapshot.reloadedItems.has(id)) {
          cell?.remove();
          cv.indentationLevelForNextDequeue = level;
          cell = this.cellProvider(cv, ip, id);
          configured = true;
        } else if (snapshot.reconfiguredItems.has(id)) {
          cv.reusableCellForNextDequeue = cell;
          cv.indentationLevelForNextDequeue = level;
          cell = this.cellProvider(cv, ip, id) ?? cell;
          configured = true;
        }
        cv.reusableCellForNextDequeue = null;
        cv.indentationLevelForNextDequeue = null;
        if (!cell) return;
        this.#cells.set(id, cell);
        this.#items.set(cell, id);
        // Hierarchical sections indent cells by level and show their expansion state.
        const listCell = cell as HTMLElement & { indentationLevel?: number; isExpanded?: boolean };
        if (level !== null && 'indentationLevel' in listCell && !configured && this.#levels.get(cell) !== level) listCell.indentationLevel = level;
        if (level !== null) this.#levels.set(cell, level);
        if (tree) listCell.isExpanded = tree.isExpanded(id);
        const at = previousCell ? previousCell.nextElementSibling : section!.firstElementChild;
        if (cell !== at) section!.insertBefore(cell, at);
        placed.add(cell);
        previousCell = cell;
      });
      // Cells of deleted items, or of items now in another section (re-inserted when that section is reached).
      for (const child of [...section.children]) if (!placed.has(child) && !child.hasAttribute('slot')) child.remove();
    });
    for (const [sid, section] of this.#sections) if (!sections.includes(sid)) { section.remove(); this.#sections.delete(sid); }
    for (const [id, cell] of this.#cells) if (!live.has(id)) { cell.remove(); this.#cells.delete(id); }
  }

  /** The section provider's layout for a section index, if the layout has a provider. */
  private sectionLayout(index: number): NSCollectionLayoutSection | null {
    const cv = this.collectionView;
    const provider = cv.collectionViewLayout?.sectionProvider;
    if (!provider) return null;
    const env: NSCollectionLayoutEnvironment = {
      container: { contentSize: { width: cv.clientWidth, height: cv.clientHeight }, effectiveContentSize: { width: cv.clientWidth, height: cv.clientHeight } },
      traitCollection: cv.traitCollection,
    };
    return provider(index, env);
  }

  /** Re-run the section provider (size or trait change) and update the layout sections in place. */
  invalidateLayout() {
    if (!this.collectionView.collectionViewLayout?.sectionProvider) return;
    this.#snapshot.sectionIdentifiers.forEach((sid, i) => {
      const section = this.#sections.get(sid);
      const provided = this.sectionLayout(i);
      if (section?.localName === 'ui-collection-layout-section') (section as UICollectionLayoutSectionView).layoutSection = provided;
      else if (section && provided?.listConfiguration) { (section as UIListSection).listConfiguration = provided.listConfiguration; (section as UIListSection).layoutSection = provided; }
    });
  }

  /**
   * A section's header or footer view: dequeued from the supplementary view provider when the section first shows
   * (or is reloaded) and kept across applies, as UIKit keeps a visible supplementary view. Update it in place
   * through collectionView.supplementaryView(forElementKind:at:) / visibleSupplementaryViews(ofKind:).
   */
  private placeSupplementary(section: Element, kind: string, index: number, wanted: boolean, reload: boolean) {
    const slot = kind === elementKindSectionHeader ? 'header' : 'footer';
    const existing = section.querySelector(`:scope > [slot=${slot}]`);
    if (!wanted || !this.supplementaryViewProvider) { existing?.remove(); return; }
    if (existing && !reload) return;
    const view = this.supplementaryViewProvider(this.collectionView, kind, new IndexPath(index, 0));
    existing?.remove();
    if (!view) return;
    view.slot = slot;
    section.append(view);
  }
}
