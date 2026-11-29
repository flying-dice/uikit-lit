import {
  NSCollectionLayoutSection, NSItemProvider, NotificationCenter, UIAccessibility, UIAccessibilityCustomAction, UIAction,
  UIBarButtonItem, UIButton, UICellAccessory,
  UICollectionLayoutListConfiguration, UICollectionView, UICollectionViewCompositionalLayout, UICollectionViewDiffableDataSource,
  UICollectionViewDropProposal, UIColor, UIContentUnavailableConfiguration, UIContextMenuConfiguration, UIContextualAction,
  UIDevice, UIDragItem, UIFont, UIFontMetrics, UIListContentConfiguration, UIMenu, UISwipeActionsConfiguration, UIViewController,
  NSDiffableDataSourceSnapshot, define, type IndexPath, type NSNotification, type UICollectionViewDelegate,
  type UICollectionViewDragDelegate, type UICollectionViewDropCoordinator, type UICollectionViewDropDelegate,
  type UICollectionViewListCell, type UIContentUnavailableConfigurationState, type UIDragSession,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { Store } from '../../Store/Store.js';
import { ProjectTile } from '../../Shared/ProjectTile.js';
import { SheetPresentation } from '../../Shared/SheetPresentation.js';
import { ArchivedProjectsViewController } from '../ArchivedProjects/ArchivedProjectsViewController.js';
import { ProjectEditorViewController } from '../ProjectEditor/ProjectEditorViewController.js';
import { IssueEditorViewController } from '../IssueEditor/IssueEditorViewController.js';
import { SettingsViewController } from '../Settings/SettingsViewController.js';
import type { RootTabBarController } from '../../App/RootTabBarController.js';

type Section = 'main';

/**
 * See, open, create, reorder and archive projects (§4.3). The Projects group's root in compact
 * and floating-bar modes; with the sidebar visible the sidebar plays this role.
 */
export class ProjectsListViewController extends UIViewController implements UICollectionViewDelegate, UICollectionViewDragDelegate, UICollectionViewDropDelegate {
  private readonly store = Store.shared;
  private collectionView!: UICollectionView;
  private dataSource!: UICollectionViewDiffableDataSource<Section, UUID>;
  private moreButton!: UIBarButtonItem;
  private addButton!: UIBarButtonItem;
  #doneButton: UIBarButtonItem | null = null;
  private get doneButton(): UIBarButtonItem {
    return (this.#doneButton ??= new UIBarButtonItem({ systemItem: 'done', primaryAction: new UIAction({ handler: () => {
      this.setEditing(false, true);
    } }) }));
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
    this.title = 'Projects';
    this.navigationItem.largeTitleDisplayMode = 'always';
    this.configureCollectionView();
    this.configureDataSource();
    this.configureNavigationItem();
    this.applySnapshot(false);
    NotificationCenter.default.addObserver(this, { selector: this.storeDidChange, name: Store.didChangeNotification, object: this.store });
  }

  // MARK: - Setup

  private configureCollectionView() {
    this.collectionView = new UICollectionView({ collectionViewLayout: this.makeLayout() });
    this.collectionView.backgroundColor = UIColor.systemGroupedBackground;
    this.collectionView.delegate = this;
    this.collectionView.dragDelegate = this;
    this.collectionView.dropDelegate = this;
    this.collectionView.dragInteractionEnabled = true;
    this.view.addSubview(this.collectionView);
  }

  private makeLayout(): UICollectionViewCompositionalLayout {
    return new UICollectionViewCompositionalLayout((_sectionIndex, environment) => {
      const configuration = new UICollectionLayoutListConfiguration('insetGrouped');
      configuration.footerMode = 'supplementary';
      configuration.trailingSwipeActionsConfigurationProvider = (indexPath) => this.trailingSwipeActions(indexPath);
      const section = NSCollectionLayoutSection.list(configuration, environment);
      section.contentInsetsReference = 'readableContent';
      return section;
    });
  }

  private configureNavigationItem() {
    const menu = new UIMenu({ children: [
      new UIAction({ title: 'Edit List', image: 'pencil', handler: () => {
        this.setEditing(true, true);
      } }),
      new UIAction({ title: 'Archived Projects', image: 'archivebox', handler: () => {
        void this.navigationController?.pushViewController(new ArchivedProjectsViewController(), true);
      } }),
      new UIAction({ title: 'Settings…', image: 'gearshape', handler: () => {
        this.presentSettings();
      } }),
    ] });
    this.moreButton = new UIBarButtonItem({ image: 'ellipsis.circle', menu });
    this.moreButton.accessibilityLabel = 'More';
    this.addButton = new UIBarButtonItem({ systemItem: 'add', primaryAction: new UIAction({ handler: () => {
      this.presentEditor(null);
    } }) });
    this.addButton.accessibilityLabel = 'New Project';
    // Visual order left to right: More, Add.
    this.navigationItem.rightBarButtonItems = [this.addButton, this.moreButton];
  }

  private configureDataSource() {
    const cellRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, UUID>((cell, _indexPath, projectID) => {
      const project = this.store.project(projectID);
      if (!project) return;
      const content = UIListContentConfiguration.subtitleCell();
      content.image = ProjectTile.image(project.symbolName, project.color, ProjectTile.scaledListSize(cell.traitCollection));
      content.text = project.name;
      content.secondaryText = project.key;
      content.secondaryTextProperties.font = new UIFontMetrics('subheadline').scaledFont(UIFont.monospacedSystemFont(15, 'regular'));
      content.secondaryTextProperties.color = UIColor.secondaryLabel;
      cell.contentConfiguration = content;
      cell.accessories = [
        UICellAccessory.label(String(this.store.openIssueCount(projectID))),
        UICellAccessory.disclosureIndicator({ displayed: 'whenNotEditing' }),
        UICellAccessory.reorder({ displayed: 'whenEditing' }),
      ];
      // The twin of the reorder drag (§6 row 30).
      cell.accessibilityCustomActions = [
        new UIAccessibilityCustomAction('Move Up', () => {
          this.moveProject(projectID, { by: -1 });
          return true;
        }),
        new UIAccessibilityCustomAction('Move Down', () => {
          this.moveProject(projectID, { by: 1 });
          return true;
        }),
      ];
    });

    this.dataSource = new UICollectionViewDiffableDataSource<Section, UUID>(this.collectionView, (collectionView, indexPath, projectID) =>
      collectionView.dequeueConfiguredReusableCell(cellRegistration, indexPath, projectID));

    const footerRegistration = new UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
      UICollectionView.elementKindSectionFooter,
      (footer) => {
        this.configureFooter(footer);
      });
    this.dataSource.supplementaryViewProvider = (collectionView, _kind, indexPath) =>
      collectionView.dequeueConfiguredReusableSupplementary(footerRegistration, indexPath);

    this.dataSource.reorderingHandlers.canReorderItem = () => true;
    this.dataSource.reorderingHandlers.didReorder = (transaction) => {
      const ordered = transaction.finalSnapshot.itemIdentifiers;
      for (const change of transaction.difference.insertions) {
        if (change.kind === 'insert') {
          this.store.moveProject(change.element, { in: ordered, undoManager: this.undoManager });
        }
      }
    };
  }

  /** One place up or down, announced as "Mobile App moved to position 2 of 3". */
  private moveProject(projectID: UUID, options: { by: number }) {
    const offset = options.by;
    const ids = this.store.activeProjects.map((p) => p.id);
    const index = ids.indexOf(projectID);
    const project = this.store.project(projectID);
    if (index === -1 || index + offset < 0 || index + offset >= ids.length || !project) return;
    ids.splice(index, 1);
    ids.splice(index + offset, 0, projectID);
    this.store.setProjectOrder(ids, { undoManager: this.undoManager });
    UIAccessibility.post('announcement', `${project.name} moved to position ${index + offset + 1} of ${ids.length}`);
  }

  /** "3 projects · On this iPhone". */
  private configureFooter(footer: UICollectionViewListCell) {
    const content = UIListContentConfiguration.footer();
    const count = this.store.activeProjects.length;
    const device = UIDevice.current.userInterfaceIdiom === 'pad' ? 'iPad' : 'iPhone';
    content.text = (count === 1 ? '1 project' : `${count} projects`) + ` · On this ${device}`;
    footer.contentConfiguration = content;
  }

  applySnapshot(animatingDifferences: boolean) {
    const snapshot = new NSDiffableDataSourceSnapshot<Section, UUID>();
    const projects = this.store.activeProjects;
    if (projects.length) {
      snapshot.appendSections(['main']);
      snapshot.appendItems(projects.map((p) => p.id));
    }
    const existing = new Set(this.dataSource.snapshot().itemIdentifiers);
    snapshot.reconfigureItems(snapshot.itemIdentifiers.filter((id) => existing.has(id)));
    this.dataSource.apply(snapshot, animatingDifferences);
    const footer = this.collectionView.visibleSupplementaryViews(UICollectionView.elementKindSectionFooter)[0] as UICollectionViewListCell | undefined;
    if (footer) {
      this.configureFooter(footer);
    }
    this.setNeedsUpdateContentUnavailableConfiguration();
  }

  private storeDidChange(_notification: NSNotification) {
    this.applySnapshot(this.view.window !== null);
  }

  // MARK: - Empty state

  override updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState) {
    if (this.store.activeProjects.length) {
      this.contentUnavailableConfiguration = null;
      return;
    }
    const configuration = UIContentUnavailableConfiguration.empty();
    configuration.image = 'square.stack.3d.up';
    configuration.text = 'No Projects';
    configuration.secondaryText = 'Create a project to track issues and write pages.';
    const button = UIButton.Configuration.filled();
    button.title = 'New Project';
    configuration.button = button;
    configuration.buttonProperties.primaryAction = new UIAction({ handler: () => {
      this.presentEditor(null);
    } });
    this.contentUnavailableConfiguration = configuration;
  }

  // MARK: - Editing

  override setEditing(editing: boolean, animated: boolean) {
    super.setEditing(editing, animated);
    this.collectionView.isEditing = editing;
    // In edit mode the More button becomes a bold Done.
    this.navigationItem.rightBarButtonItems = [this.addButton, editing ? this.doneButton : this.moreButton];
  }

  // MARK: - Actions

  private presentEditor(projectID: UUID | null) {
    SheetPresentation.present(new ProjectEditorViewController(projectID), { from: this });
  }

  private presentSettings() {
    SheetPresentation.present(new SettingsViewController({ showsDoneButton: true }), { from: this, prefersLargeTitles: true });
  }

  private archive(projectID: UUID) {
    this.store.archiveProject(projectID, { undoManager: this.undoManager });
  }

  private trailingSwipeActions(indexPath: IndexPath): UISwipeActionsConfiguration | null {
    const projectID = this.dataSource.itemIdentifier(indexPath);
    if (projectID === null) return null;
    const archive = new UIContextualAction('normal', 'Archive', (_action, _view, completion) => {
      this.archive(projectID);
      completion(true);
    });
    archive.image = 'archivebox';
    archive.backgroundColor = UIColor.systemPurple;
    const edit = new UIContextualAction('normal', 'Edit', (_action, _view, completion) => {
      this.presentEditor(projectID);
      completion(true);
    });
    edit.image = 'pencil';
    edit.backgroundColor = UIColor.systemGray;
    const configuration = new UISwipeActionsConfiguration([archive, edit]);
    configuration.performsFirstActionWithFullSwipe = true;
    return configuration;
  }

  // MARK: - UICollectionViewDelegate

  shouldSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return false;
  }

  /** Tap selects the project's tab, which pushes Project Home. */
  performPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath) {
    const projectID = this.dataSource.itemIdentifier(indexPath);
    if (projectID === null) return;
    (this.tabBarController as RootTabBarController | null)?.showProject(projectID);
  }

  contextMenuConfigurationForItemsAt(_collectionView: UICollectionView, indexPaths: IndexPath[], _point: { x: number; y: number } | null): UIContextMenuConfiguration | null {
    const projectID = indexPaths.length === 1 ? this.dataSource.itemIdentifier(indexPaths[0]) : null;
    if (projectID === null) return null;
    return new UIContextMenuConfiguration({ actionProvider: () => new UIMenu({ children: [
      new UIAction({ title: 'New Issue', image: 'plus', handler: () => {
        SheetPresentation.present(new IssueEditorViewController({ projectID }), { from: this });
      } }),
      new UIAction({ title: 'Edit Project…', image: 'pencil', handler: () => {
        this.presentEditor(projectID);
      } }),
      new UIAction({ title: 'Archive Project', image: 'archivebox', handler: () => {
        this.archive(projectID);
      } }),
    ] }) });
  }

  // MARK: - Drag to reorder (handled by the data source's reorderingHandlers)

  itemsForBeginning(_collectionView: UICollectionView, _session: UIDragSession, indexPath: IndexPath): UIDragItem[] {
    const projectID = this.dataSource.itemIdentifier(indexPath);
    const project = projectID === null ? null : this.store.project(projectID);
    if (!project) return [];
    const item = new UIDragItem(new NSItemProvider(project.name));
    item.localObject = projectID;
    return [item];
  }

  dropSessionDidUpdate(_collectionView: UICollectionView, session: UIDragSession, _destinationIndexPath: IndexPath | null): UICollectionViewDropProposal {
    if (session.localDragSession === null) return new UICollectionViewDropProposal('forbidden');
    return new UICollectionViewDropProposal('move', 'insertAtDestinationIndexPath');
  }

  performDrop(_collectionView: UICollectionView, _coordinator: UICollectionViewDropCoordinator) {
    // Local moves are applied by the data source through reorderingHandlers.
  }
}
define('projects-projects-list-view-controller', ProjectsListViewController);
