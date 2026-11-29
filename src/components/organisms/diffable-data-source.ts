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

  constructor(readonly collectionView: UICollectionView, readonly cellProvider: UICollectionViewCellProvider<I>) {
    collectionView.dataSource = this;
  }

  /** A copy of the current snapshot, to modify and apply. */
  snapshot(): NSDiffableDataSourceSnapshot<S, I> { return this.#snapshot.copy(); }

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
  apply(snapshot: NSDiffableDataSourceSnapshot<S, I>, _animatingDifferences = true) {
    const cv = this.collectionView;
    const sections = snapshot.sectionIdentifiers;
    const live = new Set<I>();
    let previousSection: Element | null = null;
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
      else if (listConfig) (section as UIListSection).headerMode = listConfig.headerMode;
      const after = previousSection ? previousSection.nextElementSibling : cv.firstElementChild;
      if (section !== after) cv.insertBefore(section, after);
      previousSection = section;
      // Section header / footer from the supplementary view provider, for the modes the list configuration asks for.
      if (this.supplementaryViewProvider && section.localName === 'ui-list-section') {
        if ((listConfig?.headerMode ?? 'supplementary') === 'supplementary') (section as UIListSection).header = this.supplementaryText(elementKindSectionHeader, sIndex);
        if (listConfig?.footerMode === 'supplementary') (section as UIListSection).footer = this.supplementaryText(elementKindSectionFooter, sIndex);
      }
      let previousCell: Element | null = null;
      const placed = new Set<Element>();
      snapshot.itemIdentifiersInSection(sid).forEach((id, iIndex) => {
        live.add(id);
        const ip = new IndexPath(sIndex, iIndex);
        let cell = this.#cells.get(id) ?? null;
        if (!cell || snapshot.reloadedItems.has(id)) {
          cell?.remove();
          cell = this.cellProvider(cv, ip, id);
        } else if (snapshot.reconfiguredItems.has(id)) {
          cv.reusableCellForNextDequeue = cell;
          cell = this.cellProvider(cv, ip, id) ?? cell;
        }
        cv.reusableCellForNextDequeue = null;
        if (!cell) return;
        this.#cells.set(id, cell);
        this.#items.set(cell, id);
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
    this.#snapshot = snapshot.copy();
  }

  /** The section provider's layout for a section index, if the layout has a provider. */
  private sectionLayout(index: number): NSCollectionLayoutSection | null {
    const cv = this.collectionView;
    const provider = cv.collectionViewLayout?.sectionProvider;
    if (!provider) return null;
    const env: NSCollectionLayoutEnvironment = {
      container: { contentSize: { width: cv.clientWidth, height: cv.clientHeight } },
      traitCollection: cv.traitCollection,
    };
    return provider(index, env);
  }

  /** Re-run the section provider (size or trait change) and update the layout sections in place. */
  invalidateLayout() {
    if (!this.collectionView.collectionViewLayout?.sectionProvider) return;
    this.#snapshot.sectionIdentifiers.forEach((sid, i) => {
      const section = this.#sections.get(sid);
      if (section?.localName === 'ui-collection-layout-section') (section as UICollectionLayoutSectionView).layoutSection = this.sectionLayout(i);
    });
  }

  /** Lists render headers and footers as text: run the provider and read the configured content's text. */
  private supplementaryText(kind: string, section: number): string | null {
    const view = this.supplementaryViewProvider?.(this.collectionView, kind, new IndexPath(section, 0));
    const cfg = (view as (HTMLElement & { contentConfiguration?: UIListContentConfiguration | null }) | null)?.contentConfiguration;
    return cfg?.text ?? null;
  }
}
