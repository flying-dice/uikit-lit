import {
  NSCollectionLayoutSection, NSDiffableDataSourceSectionSnapshot, NSDiffableDataSourceSnapshot, UIAction, UIBarButtonItem, UICellAccessory,
  UICollectionLayoutListConfiguration, UICollectionView, UICollectionViewCompositionalLayout, UICollectionViewDiffableDataSource, UIColor,
  UIImage, UIKeyCommand, UIListContentConfiguration, UIViewController, define,
  type IndexPath, type UICollectionViewDelegate, type UICollectionViewListCell,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { Store } from '../../Store/Store.js';
import { KeyCommands } from '../../Shared/KeyCommands.js';
import { PageTreeExpansion } from '../../Shared/PageTreeExpansion.js';
import { ProjectTile } from '../../Shared/ProjectTile.js';

type Section = 'main';

/** Swift's `enum Item { case topLevel, page(UUID) }`, as `case:value` strings (diffable identifiers are primitives). */
type Item = 'topLevel' | `page:${UUID}`;
const Item = {
  page: (id: UUID): Item => `page:${id}`,
  /** The case name and its associated value (`case .page(let id)`). */
  match(item: Item): { case: 'topLevel' | 'page'; id: UUID } {
    const [name, id = ''] = item.split(/:(.*)/);
    return { case: name as 'topLevel' | 'page', id };
  },
};

/**
 * Reparent a page without dragging (§4.15). The first row is the project ("Top Level"), then
 * the whole tree expanded. The page and its descendants are disabled; the current parent is
 * labelled "Current". **Move** makes the page the destination's last child, as one undoable
 * "Move Page", and expands the destination in the tree.
 */
export class MovePageViewController extends UIViewController implements UICollectionViewDelegate {
  private readonly store = Store.shared;
  private readonly projectID: UUID;
  private readonly currentParent: Item;
  private destination: Item;
  private readonly disabledIDs: Set<UUID>;
  private collectionView!: UICollectionView;
  private dataSource!: UICollectionViewDiffableDataSource<Section, Item>;
  private moveButton!: UIBarButtonItem;

  constructor(readonly pageID: UUID) {
    super();
    const page = Store.shared.page(pageID);
    this.projectID = page?.projectId ?? crypto.randomUUID();
    const parentID = page?.parentId ?? null;
    this.currentParent = parentID !== null ? Item.page(parentID) : 'topLevel';
    this.destination = this.currentParent;
    this.disabledIDs = new Set([pageID, ...Store.shared.descendantPages(pageID).map((descendant) => descendant.id)]);
  }

  override viewDidLoad() {
    super.viewDidLoad();
    this.title = 'Move Page';
    this.navigationItem.prompt = this.store.page(this.pageID)?.title ?? null;
    this.navigationItem.largeTitleDisplayMode = 'never';
    this.navigationItem.leftBarButtonItem = new UIBarButtonItem({ systemItem: 'cancel', primaryAction: new UIAction({ handler: () => {
      void this.dismiss(true);
    } }) });
    this.moveButton = new UIBarButtonItem({ title: 'Move', primaryAction: new UIAction({ handler: () => { this.move(); } }) });
    this.moveButton.itemStyle = 'done';
    this.navigationItem.rightBarButtonItem = this.moveButton;
    this.configureCollectionView();
    this.configureDataSource();
    this.applySnapshot(false);
    this.updateMoveButton();
  }

  // MARK: - Setup

  private configureCollectionView() {
    const layout = new UICollectionViewCompositionalLayout((_sectionIndex, environment) => {
      const section = NSCollectionLayoutSection.list(new UICollectionLayoutListConfiguration('insetGrouped'),
        environment);
      section.contentInsetsReference = 'readableContent';
      return section;
    });
    this.collectionView = new UICollectionView({ collectionViewLayout: layout });
    this.collectionView.backgroundColor = UIColor.systemGroupedBackground;
    this.collectionView.delegate = this;
    this.view.addSubview(this.collectionView);
  }

  private configureDataSource() {
    const registration = new UICollectionView.CellRegistration<UICollectionViewListCell, Item>((cell, _indexPath, item) => {
      this.configure(cell, { item });
    });
    this.dataSource = new UICollectionViewDiffableDataSource<Section, Item>(this.collectionView, (collectionView, indexPath, item) =>
      collectionView.dequeueConfiguredReusableCell(registration, indexPath, item));
  }

  private configure(cell: UICollectionViewListCell, options: { item: Item }) {
    const { item } = options;
    let content: UIListContentConfiguration;
    let isDisabled = false;
    const { case: name, id } = Item.match(item);
    switch (name) {
      case 'topLevel': {
        content = UIListContentConfiguration.subtitleCell();
        const project = this.store.project(this.projectID);
        if (project) {
          content.image = ProjectTile.image(project.symbolName, project.color,
            ProjectTile.scaledListSize(cell.traitCollection));
          content.text = project.name;
        }
        content.secondaryText = 'Top Level';
        content.secondaryTextProperties.color = UIColor.secondaryLabel;
        break;
      }
      case 'page':
        content = UIListContentConfiguration.cell();
        content.image = UIImage.systemImage('doc.text');
        content.imageProperties.tintColor = this.store.project(this.projectID)?.color.uiColor ?? null;
        content.text = this.store.page(id)?.title ?? null;
        isDisabled = this.disabledIDs.has(id);
        if (isDisabled) {
          content.textProperties.color = UIColor.secondaryLabel;
          content.imageProperties.tintColor = UIColor.secondaryLabel;
        }
        break;
    }
    cell.contentConfiguration = content;
    const accessories: UICellAccessory[] = [];
    if (item === this.currentParent) accessories.push(UICellAccessory.label('Current'));
    if (item === this.destination && item !== this.currentParent) accessories.push(UICellAccessory.checkmark());
    cell.accessories = accessories;
    cell.accessibilityTraits = isDisabled ? ['notEnabled'] : (item === this.destination ? ['button', 'selected'] : ['button']);
  }

  /** The project row, then every page, all expanded. */
  applySnapshot(animatingDifferences: boolean) {
    const snapshot = new NSDiffableDataSourceSnapshot<Section, Item>();
    snapshot.appendSections(['main']);
    this.dataSource.apply(snapshot, false);
    const outline = new NSDiffableDataSourceSectionSnapshot<Item>();
    outline.append(['topLevel']);
    const append = (parentID: UUID | null, options: { under: Item | null }) => {
      for (const page of this.store.childPages(parentID, { inProject: this.projectID })) {
        outline.append([Item.page(page.id)], options.under);
        append(page.id, { under: Item.page(page.id) });
      }
    };
    append(null, { under: null });
    outline.expand(outline.items);
    this.dataSource.apply(outline, { to: 'main', animatingDifferences });
  }

  private updateMoveButton() {
    this.moveButton.isEnabled = this.destination !== this.currentParent;
  }

  private move() {
    if (this.destination === this.currentParent) return;
    let parentID: UUID | null;
    const { case: name, id } = Item.match(this.destination);
    if (name === 'page') { parentID = id; } else { parentID = null; }
    this.store.movePage(this.pageID, { toParent: parentID, undoManager: this.presentingViewController?.undoManager ?? null });
    if (parentID !== null) {
      PageTreeExpansion.setExpanded(true, { pageID: parentID, in: this.projectID, store: this.store });
    }
    void this.dismiss(true);
  }

  // MARK: - UICollectionViewDelegate

  shouldSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return false;
  }

  canPerformPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath): boolean {
    const item = this.dataSource.itemIdentifier(indexPath);
    if (item === null || Item.match(item).case !== 'page') return true;
    return !this.disabledIDs.has(Item.match(item).id);
  }

  /** Tapping selects the destination. */
  performPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath) {
    const item = this.dataSource.itemIdentifier(indexPath);
    if (item === null) return;
    const { case: name, id } = Item.match(item);
    if (name === 'page' && this.disabledIDs.has(id)) return;
    const previous = this.destination;
    this.destination = item;
    const snapshot = this.dataSource.snapshot();
    snapshot.reconfigureItems([previous, item].filter((candidate) => snapshot.indexOfItem(candidate) !== null));
    this.dataSource.apply(snapshot, false);
    this.updateMoveButton();
  }

  // MARK: - Keyboard

  override get keyCommands(): UIKeyCommand[] {
    return [
      new UIKeyCommand({ title: 'Move', action: () => this.moveCommand(), input: '\r', modifierFlags: ['command'] }),
      KeyCommands.escape({ title: 'Cancel', action: () => this.cancelCommand() }),
    ];
  }

  private moveCommand() { this.move(); }
  private cancelCommand() { void this.dismiss(true); }
}
define('projects-move-page-view-controller', MovePageViewController);
