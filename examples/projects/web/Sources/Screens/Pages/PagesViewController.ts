import {
  CGRectGetHeight, CGRectGetMaxY, CGRectGetMinY, NSCollectionLayoutSection, NSDiffableDataSourceSectionSnapshot, NSDiffableDataSourceSnapshot, NSItemProvider, NotificationCenter, UIAction,
  UIBarButtonItem, UIButton, UICellAccessory, UICollectionLayoutListConfiguration, UICollectionView, UICollectionViewCompositionalLayout,
  UICollectionViewDiffableDataSource, UICollectionViewDropProposal, UIColor, UIContentUnavailableConfiguration, UIContextMenuConfiguration,
  UIContextualAction, UIDragItem, UIImage, UIKeyCommand, UIListContentConfiguration, UISwipeActionsConfiguration, UIViewController, define,
  type CGPoint, type CollectionDifferenceChange, type IndexPath, type NSNotification, type UICollectionViewDelegate,
  type UICollectionViewDragDelegate, type UICollectionViewDropCoordinator, type UICollectionViewDropDelegate, type UICollectionViewListCell,
  type UIContentUnavailableConfigurationState, type UIContextMenuInteractionCommitAnimator, type UIDragSession,
} from 'uikit-lit';
import type { Page } from '../../Model/Page.js';
import type { UUID } from '../../Model/StoreDocument.js';
import { Store } from '../../Store/Store.js';
import { DateText } from '../../Shared/DateText.js';
import { PageMenu } from '../../Shared/PageMenu.js';
import { PageTreeExpansion } from '../../Shared/PageTreeExpansion.js';
import { PageViewController } from '../Page/PageViewController.js';
import { PagePreviewViewController } from '../PagePreview/PagePreviewViewController.js';

type Section = 'recent' | 'all';
const Section = {
  /** `section.title` */
  title(section: Section): string { return section === 'recent' ? 'Recent' : 'All Pages'; },
};

/**
 * Items carry a signature (title, child count, updated), so a rename or a new child page
 * refreshes the row through the diff.
 *
 * Swift's `enum Item { case recent(UUID, String), page(UUID, String) }`, as `case:id:signature` strings
 * (diffable identifiers are primitives).
 */
type Item = `recent:${UUID}:${string}` | `page:${UUID}:${string}`;
const Item = {
  recent: (id: UUID, signature: string): Item => `recent:${id}:${signature}`,
  page: (id: UUID, signature: string): Item => `page:${id}:${signature}`,
  /** The case name and its associated values (`case .page(let id, let signature)`). */
  match(item: Item): { case: 'recent' | 'page'; id: UUID; signature: string } {
    const [name, rest = ''] = item.split(/:(.*)/s);
    const [id, signature = ''] = rest.split(/:(.*)/s);
    return { case: name as 'recent' | 'page', id, signature };
  },
  /** `item.pageID` */
  pageID: (item: Item): UUID => Item.match(item).id,
};

/**
 * Where a drag would land, from the touch location in the outline. Swift's
 * `enum DropTarget { case into(UUID), before(UUID), end }`.
 */
type DropTarget = { case: 'into'; id: UUID } | { case: 'before'; id: UUID } | { case: 'end' };
const DropTarget = {
  into: (id: UUID): DropTarget => ({ case: 'into', id }),
  before: (id: UUID): DropTarget => ({ case: 'before', id }),
  end: { case: 'end' } as DropTarget,
};

/**
 * A project's page hierarchy (§4.13): **Recent** (up to 3 pages) and **All Pages**, an outline
 * built with `NSDiffableDataSourceSectionSnapshot`, its expansion kept per project. Pages are
 * reorganised by drag (between rows: a sibling before the row below the gap; onto the middle
 * of a row: that row's last child), by edit-mode reordering, and by menu (Move…, Move Up,
 * Move Down). Spring loading is a cut line.
 *
 * With `onSelect`, it is the iPad Page screen's Pages popover: the tree only, the current page
 * checked, and a tap picks a page.
 *
 * `init(projectID:highlightedPageID:onSelect:)`: `new PagesViewController(projectID)`, or
 * `new PagesViewController({ projectID, highlightedPageID, onSelect })` with the popover's labels.
 */
export class PagesViewController extends UIViewController
  implements UICollectionViewDelegate, UICollectionViewDragDelegate, UICollectionViewDropDelegate {
  readonly projectID: UUID;
  private readonly highlightedPageID: UUID | null;
  private readonly onSelect: ((pageID: UUID) => void) | null;
  private get isPicker(): boolean { return this.onSelect !== null; }
  private readonly store = Store.shared;
  private collectionView!: UICollectionView;
  private dataSource!: UICollectionViewDiffableDataSource<Section, Item>;

  constructor(init: UUID | { projectID: UUID; highlightedPageID?: UUID | null; onSelect?: ((pageID: UUID) => void) | null }) {
    super();
    const options = typeof init === 'string' ? { projectID: init } : init;
    this.projectID = options.projectID;
    this.highlightedPageID = options.highlightedPageID ?? null;
    this.onSelect = options.onSelect ?? null;
  }

  /**
   * The screen takes first responder when it appears, so its key commands and the root's
   * ⌘Z / shake to undo (§4.1.7) have a responder chain to travel.
   */
  override get canBecomeFirstResponder(): boolean { return true; }

  override viewDidAppear(animated: boolean) {
    super.viewDidAppear(animated);
    this.becomeFirstResponder();
  }

  override viewDidLoad() {
    super.viewDidLoad();
    this.title = 'Pages';
    this.navigationItem.largeTitleDisplayMode = this.isPicker ? 'never' : 'automatic';
    if (!this.isPicker) {
      const addButton = new UIBarButtonItem({ systemItem: 'add', primaryAction: new UIAction({ handler: () => {
        PageMenu.presentNewPageAlert({ in: this.projectID, parentID: null, from: this, store: this.store });
      } }) });
      addButton.accessibilityLabel = 'New Page';
      // Visual order left to right: Edit, plus (rightmost).
      this.navigationItem.rightBarButtonItems = [addButton, this.editButtonItem];
    }
    this.configureCollectionView();
    this.configureDataSource();
    this.applySnapshot(false);
    NotificationCenter.default.addObserver(this, { selector: this.storeDidChange, name: Store.didChangeNotification, object: this.store });
  }

  // MARK: - Setup

  private configureCollectionView() {
    this.collectionView = new UICollectionView({ collectionViewLayout: this.makeLayout() });
    this.collectionView.backgroundColor = UIColor.systemGroupedBackground;
    this.collectionView.delegate = this;
    if (!this.isPicker) {
      this.collectionView.dragDelegate = this;
      this.collectionView.dropDelegate = this;
      this.collectionView.dragInteractionEnabled = true;
    }
    this.view.addSubview(this.collectionView);
  }

  private makeLayout(): UICollectionViewCompositionalLayout {
    return new UICollectionViewCompositionalLayout((_sectionIndex, environment) => {
      const configuration = new UICollectionLayoutListConfiguration('insetGrouped');
      configuration.headerMode = this.isPicker ? 'none' : 'supplementary';
      configuration.leadingSwipeActionsConfigurationProvider = (indexPath) => this.leadingSwipeActions(indexPath);
      configuration.trailingSwipeActionsConfigurationProvider = (indexPath) => this.trailingSwipeActions(indexPath);
      const section = NSCollectionLayoutSection.list(configuration, environment);
      section.contentInsetsReference = 'readableContent';
      return section;
    });
  }

  private configureDataSource() {
    const recentRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, UUID>((cell, _indexPath, pageID) => {
      const page = this.store.page(pageID);
      if (!page) return;
      const content = UIListContentConfiguration.subtitleCell();
      content.image = UIImage.systemImage('doc.text');
      content.imageProperties.tintColor = this.store.project(this.projectID)?.color.uiColor ?? null;
      content.text = page.title;
      content.secondaryText = DateText.updated(page.updatedAt);
      content.secondaryTextProperties.color = UIColor.secondaryLabel;
      cell.contentConfiguration = content;
      cell.accessories = [UICellAccessory.disclosureIndicator()];
    });

    const pageRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, Item>((cell, _indexPath, item) => {
      const page = this.store.page(Item.pageID(item));
      if (!page) return;
      const content = UIListContentConfiguration.cell();
      content.image = UIImage.systemImage('doc.text');
      content.imageProperties.tintColor = this.store.project(this.projectID)?.color.uiColor ?? null;
      content.text = page.title;
      cell.contentConfiguration = content;
      const accessories: UICellAccessory[] = [];
      if (this.store.childPages(page.id, { inProject: this.projectID }).length > 0) {
        // Only the chevron toggles; tapping the row opens the page.
        accessories.push(UICellAccessory.outlineDisclosure({ style: 'cell' }));
      }
      if (this.isPicker) {
        if (page.id === this.highlightedPageID) accessories.push(UICellAccessory.checkmark());
      } else {
        accessories.push(UICellAccessory.delete({ displayed: 'whenEditing', actionHandler: () => {
          PageMenu.confirmDelete(page.id, { from: this, sourceView: cell, store: this.store });
        } }));
        accessories.push(UICellAccessory.reorder({ displayed: 'whenEditing' }));
      }
      cell.accessories = accessories;
      // Indentation comes from the outline level, clamped at 6 (10 pt per level at accessibility sizes).
      const level = this.dataSource.snapshot({ for: 'all' }).level(item);
      cell.indentationLevel = Math.min(level, 6);
      cell.indentationWidth = cell.traitCollection.isAccessibilityCategory ? 10 : 20;
      cell.accessibilityCustomActions = this.isPicker ? [] : PageMenu.accessibilityActions(page, {
        store: this.store, undoManager: this.undoManager,
        move: () => { PageMenu.presentMoveSheet(page.id, { from: this }); },
        newChild: () => { PageMenu.presentNewPageAlert({ in: this.projectID, parentID: page.id, from: this, store: this.store }); } });
    });

    this.dataSource = new UICollectionViewDiffableDataSource<Section, Item>(this.collectionView, (collectionView, indexPath, item) => {
      const { case: name, id } = Item.match(item);
      switch (name) {
        case 'recent':
          return collectionView.dequeueConfiguredReusableCell(recentRegistration, indexPath, id);
        case 'page':
          return collectionView.dequeueConfiguredReusableCell(pageRegistration, indexPath, item);
      }
    });

    const headerRegistration = new UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
      UICollectionView.elementKindSectionHeader,
      (header, _kind, indexPath) => {
        const content = UIListContentConfiguration.header();
        const section = this.dataSource.sectionIdentifier(indexPath.section);
        content.text = section === null ? null : Section.title(section);
        header.contentConfiguration = content;
        header.accessibilityTraits = ['header'];
      });
    this.dataSource.supplementaryViewProvider = (collectionView, _kind, indexPath) =>
      collectionView.dequeueConfiguredReusableSupplementary(headerRegistration, indexPath);

    // Expansion is kept per project (§2.9).
    this.dataSource.sectionSnapshotHandlers.willExpandItem = (item) => {
      PageTreeExpansion.setExpanded(true, { pageID: Item.pageID(item), in: this.projectID, store: this.store });
    };
    this.dataSource.sectionSnapshotHandlers.willCollapseItem = (item) => {
      PageTreeExpansion.setExpanded(false, { pageID: Item.pageID(item), in: this.projectID, store: this.store });
    };

    // Drops between rows (and the edit-mode reorder control) are committed by the data source as a
    // reorder; the page then becomes a sibling before the row below it. Drops onto a row go through
    // `performDrop`. The store change waits a turn: the data source is still applying its reorder.
    this.dataSource.reorderingHandlers.canReorderItem = (item) => {
      if (Item.match(item).case === 'page') return true;
      return false;
    };
    this.dataSource.reorderingHandlers.didReorder = (transaction) => {
      const all = transaction.sectionTransactions.find((sectionTransaction) => sectionTransaction.sectionIdentifier === 'all');
      if (!all) return;
      const visible: UUID[] = all.finalSnapshot.visibleItems.map(Item.pageID);
      const moves = all.difference.insertions.flatMap((change: CollectionDifferenceChange<Item>): [DropTarget, UUID][] => {
        if (change.kind !== 'insert') return [];
        const item = change.element;
        return [[this.target(Item.pageID(item), { in: visible }), Item.pageID(item)]];
      });
      setTimeout(() => {
        for (const [target, pageID] of moves) this.apply(target, { moving: pageID });
        this.applySnapshot(true);
      });
    };
  }

  private signature(page: Page): string {
    return `${page.title}|${this.store.childPages(page.id, { inProject: this.projectID }).length}|${page.updatedAt.getTime() / 1000}`;
  }

  applySnapshot(animatingDifferences: boolean) {
    const recent = this.isPicker ? [] : this.store.pages(this.projectID)
      .filter((page) => page.lastViewedAt !== null)
      .sort((a, b) => (b.lastViewedAt?.getTime() ?? -Infinity) - (a.lastViewedAt?.getTime() ?? -Infinity))
      .slice(0, 3);
    const hasPages = this.store.pages(this.projectID).length > 0;
    const snapshot = new NSDiffableDataSourceSnapshot<Section, Item>();
    if (recent.length > 0) {
      snapshot.appendSections(['recent']);
      snapshot.appendItems(recent.map((page) => Item.recent(page.id, this.signature(page))), 'recent');
    }
    if (hasPages) snapshot.appendSections(['all']);
    this.dataSource.apply(snapshot, animatingDifferences);

    if (hasPages) {
      const outline = new NSDiffableDataSourceSectionSnapshot<Item>();
      const expanded = PageTreeExpansion.expandedIDs({ in: this.projectID, store: this.store });
      const expandedItems: Item[] = [];
      const append = (parentID: UUID | null, options: { under: Item | null }) => {
        for (const page of this.store.childPages(parentID, { inProject: this.projectID })) {
          const item = Item.page(page.id, this.signature(page));
          outline.append([item], options.under);
          if (expanded.has(page.id) || page.id === (this.highlightedPageID === null ? null : this.store.page(this.highlightedPageID)?.parentId)) {
            expandedItems.push(item);
          }
          append(page.id, { under: item });
        }
      };
      append(null, { under: null });
      outline.expand(expandedItems);
      this.dataSource.apply(outline, { to: 'all', animatingDifferences });
    }
    this.setNeedsUpdateContentUnavailableConfiguration();
  }

  private storeDidChange(_notification: NSNotification) {
    this.applySnapshot(this.view.window !== null);
  }

  override updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState) {
    if (this.store.pages(this.projectID).length !== 0) {
      this.contentUnavailableConfiguration = null;
      return;
    }
    const configuration = UIContentUnavailableConfiguration.empty();
    configuration.image = 'doc.text';
    configuration.text = 'No Pages';
    configuration.secondaryText = 'Pages hold specs, notes and decisions for this project.';
    if (!this.isPicker) {
      const button = UIButton.Configuration.filled();
      button.title = 'New Page';
      configuration.button = button;
      configuration.buttonProperties.primaryAction = new UIAction({ handler: () => {
        PageMenu.presentNewPageAlert({ in: this.projectID, parentID: null, from: this, store: this.store });
      } });
    }
    this.contentUnavailableConfiguration = configuration;
  }

  override setEditing(editing: boolean, animated: boolean) {
    super.setEditing(editing, animated);
    this.collectionView.isEditing = editing;
  }

  // MARK: - Actions

  private open(pageID: UUID) {
    const onSelect = this.onSelect;
    if (onSelect) {
      onSelect(pageID);
    } else {
      void this.navigationController?.pushViewController(new PageViewController({ pageID }), true);
    }
  }

  private leadingSwipeActions(indexPath: IndexPath): UISwipeActionsConfiguration | null {
    const item = this.dataSource.itemIdentifier(indexPath);
    if (this.isPicker || item === null || Item.match(item).case !== 'page') return null;
    const id = Item.pageID(item);
    const newChild = new UIContextualAction('normal', 'New Child', (_action, _view, completion) => {
      PageMenu.presentNewPageAlert({ in: this.projectID, parentID: id, from: this, store: this.store });
      completion(true);
    });
    newChild.image = 'doc.badge.plus';
    newChild.backgroundColor = UIColor.systemBlue;
    return new UISwipeActionsConfiguration([newChild]);
  }

  private trailingSwipeActions(indexPath: IndexPath): UISwipeActionsConfiguration | null {
    const item = this.dataSource.itemIdentifier(indexPath);
    if (this.isPicker || item === null || Item.match(item).case !== 'page') return null;
    const id = Item.pageID(item);
    const remove = new UIContextualAction('destructive', 'Delete', (_action, view, completion) => {
      PageMenu.confirmDelete(id, { from: this, sourceView: view, store: this.store, completion });
    });
    remove.image = 'trash';
    return new UISwipeActionsConfiguration([remove]);
  }

  private menuHandlers(pageID: UUID, options: { sourceView: HTMLElement | null }): PageMenu.Handlers {
    const { sourceView } = options;
    return {
      open: () => { this.open(pageID); },
      rename: null,
      newChild: () => {
        PageMenu.presentNewPageAlert({ in: this.projectID, parentID: pageID, from: this, store: this.store });
      },
      move: () => { PageMenu.presentMoveSheet(pageID, { from: this }); },
      delete: () => {
        PageMenu.confirmDelete(pageID, { from: this, sourceView, store: this.store });
      },
    };
  }

  // MARK: - UICollectionViewDelegate

  shouldSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return false;
  }

  performPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath) {
    const item = this.dataSource.itemIdentifier(indexPath);
    if (item === null) return;
    this.open(Item.pageID(item));
  }

  contextMenuConfigurationForItemsAt(collectionView: UICollectionView, indexPaths: IndexPath[], _point: CGPoint | null): UIContextMenuConfiguration | null {
    const item = indexPaths.length === 1 ? this.dataSource.itemIdentifier(indexPaths[0]) : null;
    if (this.isPicker || indexPaths.length !== 1 || item === null) return null;
    const pageID = Item.pageID(item);
    const cell = collectionView.cellForItem(indexPaths[0]);
    return new UIContextMenuConfiguration({ identifier: pageID, previewProvider: () => new PagePreviewViewController(pageID), actionProvider: () => {
      const page = this.store.page(pageID);
      if (!page) return null;
      return PageMenu.make(page, { store: this.store, undoManager: this.undoManager, handlers: this.menuHandlers(pageID, { sourceView: cell }) });
    } });
  }

  /** Tapping the preview pushes the page. */
  willPerformPreviewActionForMenuWith(_collectionView: UICollectionView, configuration: UIContextMenuConfiguration,
    animator: UIContextMenuInteractionCommitAnimator) {
    const id = configuration.identifier;
    if (!id) return;
    animator.addCompletion(() => { this.open(id); });
  }

  // MARK: - Drag and drop (All Pages only)

  /** The item provider holds `# Title` plus the body; `localObject` is the page ID. */
  itemsForBeginning(_collectionView: UICollectionView, _session: UIDragSession, indexPath: IndexPath): UIDragItem[] {
    const identifier = this.dataSource.itemIdentifier(indexPath);
    const id = identifier !== null && Item.match(identifier).case === 'page' ? Item.pageID(identifier) : null;
    const page = id === null ? null : this.store.page(id);
    if (id === null || !page) return [];
    const item = new UIDragItem(new NSItemProvider(PageMenu.markdown(page)));
    item.localObject = id;
    return [item];
  }

  dropSessionDidUpdate(collectionView: UICollectionView, session: UIDragSession,
    _destinationIndexPath: IndexPath | null): UICollectionViewDropProposal {
    const pageID = session.localDragSession?.items[0]?.localObject;
    const target = typeof pageID === 'string' ? this.dropTarget(session.location(collectionView), { moving: pageID }) : null;
    if (typeof pageID !== 'string' || target === null) {
      return new UICollectionViewDropProposal('forbidden');
    }
    if (target.case === 'into') {
      return new UICollectionViewDropProposal('move', 'insertIntoDestinationIndexPath');
    }
    return new UICollectionViewDropProposal('move', 'insertAtDestinationIndexPath');
  }

  /**
   * A drop onto a row nests the page as its last child: one undoable "Move Page". Drops between
   * rows are reorders, handled by the data source's `reorderingHandlers`.
   */
  performDrop(collectionView: UICollectionView, coordinator: UICollectionViewDropCoordinator) {
    const item = coordinator.items[0];
    const pageID = item?.dragItem.localObject;
    const target = typeof pageID === 'string' ? this.dropTarget(coordinator.session.location(collectionView), { moving: pageID }) : null;
    if (!item || typeof pageID !== 'string' || target === null || target.case !== 'into') return;
    this.apply(target, { moving: pageID });
  }

  private apply(target: DropTarget, options: { moving: UUID }) {
    const pageID = options.moving;
    switch (target.case) {
      case 'into': {
        const parentID = target.id;
        this.store.movePage(pageID, { toParent: parentID, undoManager: this.undoManager });
        PageTreeExpansion.setExpanded(true, { pageID: parentID, in: this.projectID, store: this.store });
        this.applySnapshot(true);
        break;
      }
      case 'before': {
        const rowID = target.id;
        const row = this.store.page(rowID);
        if (rowID === pageID || !row) return;
        this.store.movePage(pageID, { toParent: row.parentId, before: rowID, undoManager: this.undoManager });
        break;
      }
      case 'end':
        this.store.movePage(pageID, { toParent: null, undoManager: this.undoManager });
        break;
    }
  }

  /**
   * Over the middle half of a row: into it. Near its top edge: before it. Near its bottom
   * edge: before the next visible row (or last at the top level). The Recent section, the
   * page itself and its descendants accept nothing.
   */
  private dropTarget(location: CGPoint, options: { moving: UUID }): DropTarget | null {
    const pageID = options.moving;
    const allSection = this.dataSource.snapshot().indexOfSection('all');
    const visible = allSection === null ? [] : this.dataSource.snapshot({ for: 'all' }).visibleItems.map(Item.pageID);
    const indexPath = this.collectionView.indexPathForItem(location);
    if (!indexPath) {
      // Below the last row: the last top-level page.
      const last = visible.at(-1);
      const lastIndexPath = last === undefined ? null : this.dataSource.indexPath(this.dataSource.snapshot({ for: 'all' }).visibleItems.at(-1)!);
      const lastFrame = lastIndexPath === null ? null : this.collectionView.layoutAttributesForItem(lastIndexPath)?.frame;
      if (last !== undefined && lastIndexPath !== null && lastFrame && location.y > CGRectGetMaxY(lastFrame) && last !== pageID) {
        return DropTarget.end;
      }
      return null;
    }
    const item = this.dataSource.itemIdentifier(indexPath);
    if (this.dataSource.sectionIdentifier(indexPath.section) !== 'all' || item === null || Item.match(item).case !== 'page') return null;
    const rowID = Item.pageID(item);
    const frame = this.collectionView.layoutAttributesForItem(indexPath)?.frame;
    if (!frame) return null;
    const fraction = (location.y - CGRectGetMinY(frame)) / Math.max(CGRectGetHeight(frame), 1);
    let target: DropTarget;
    if (fraction > 0.25 && fraction < 0.75) {
      target = DropTarget.into(rowID);
    } else if (fraction <= 0.25) {
      target = DropTarget.before(rowID);
    } else {
      target = this.target(rowID, { in: visible });
    }
    switch (target.case) {
      case 'into': {
        const parentID = target.id;
        return this.store.canMovePage(pageID, { toParent: parentID }) ? target : null;
      }
      case 'before': {
        const rowID = target.id;
        if (rowID === pageID) return target;
        return this.store.canMovePage(pageID, { toParent: this.store.page(rowID)?.parentId ?? null }) ? target : null;
      }
      case 'end':
        return target;
    }
  }

  /** The row below `pageID` in the visible outline that isn't inside it, or the end. */
  private target(pageID: UUID, options: { in: UUID[] }): DropTarget {
    const visible = options.in;
    const index = visible.indexOf(pageID);
    if (index < 0) return DropTarget.end;
    const descendants = new Set(this.store.descendantPages(pageID).map((page) => page.id));
    const next = visible.slice(index + 1).find((id) => !descendants.has(id));
    if (next !== undefined) {
      return DropTarget.before(next);
    }
    return DropTarget.end;
  }

  // MARK: - Keyboard (iPad)

  /** Stays null: the focus system is deferred (DESIGN §0), so the focus-driven commands don't appear. */
  private focusedPageID: UUID | null = null;

  override get keyCommands(): UIKeyCommand[] {
    if (this.isPicker) return [];
    const commands = [new UIKeyCommand({ title: 'New Page', action: () => this.newPageCommand(), input: 'n', modifierFlags: ['shift', 'command'] })];
    if (this.focusedPageID !== null) {
      const expand = new UIKeyCommand({ title: 'Expand', action: () => this.expandCommand(), input: UIKeyCommand.inputRightArrow });
      expand.wantsPriorityOverSystemBehavior = true;
      const collapse = new UIKeyCommand({ title: 'Collapse', action: () => this.collapseCommand(), input: UIKeyCommand.inputLeftArrow });
      collapse.wantsPriorityOverSystemBehavior = true;
      commands.push(expand, collapse, new UIKeyCommand({ title: 'Delete', action: () => this.deleteCommand(), input: '\u{8}', modifierFlags: ['command'] }));
    }
    return commands;
  }

  private newPageCommand() { PageMenu.presentNewPageAlert({ in: this.projectID, parentID: null, from: this, store: this.store }); }

  private setFocusedExpanded(expanded: boolean) {
    const pageID = this.focusedPageID;
    if (pageID === null || this.dataSource.snapshot().indexOfSection('all') === null) return;
    const outline = this.dataSource.snapshot({ for: 'all' });
    const item = outline.items.find((candidate) => Item.pageID(candidate) === pageID);
    if (item === undefined) return;
    if (expanded) { outline.expand([item]); } else { outline.collapse([item]); }
    PageTreeExpansion.setExpanded(expanded, { pageID, in: this.projectID, store: this.store });
    this.dataSource.apply(outline, { to: 'all', animatingDifferences: true });
  }

  private expandCommand() { this.setFocusedExpanded(true); }
  private collapseCommand() { this.setFocusedExpanded(false); }
  private deleteCommand() {
    const pageID = this.focusedPageID;
    if (pageID === null) return;
    PageMenu.confirmDelete(pageID, { from: this, store: this.store });
  }
}
define('projects-pages-view-controller', PagesViewController);
