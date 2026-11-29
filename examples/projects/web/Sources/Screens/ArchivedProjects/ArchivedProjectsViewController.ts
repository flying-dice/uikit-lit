import {
  NSCollectionLayoutSection, NSDiffableDataSourceSnapshot, NotificationCenter, UIAction, UIAlertAction, UIAlertController,
  UICollectionLayoutListConfiguration, UICollectionView, UICollectionViewCompositionalLayout, UICollectionViewDiffableDataSource, UIColor,
  UIContentUnavailableConfiguration, UIContextMenuConfiguration, UIContextualAction, UIListContentConfiguration, UIMenu,
  UISwipeActionsConfiguration, UIViewController, define, type IndexPath, type NSNotification, type UICollectionViewDelegate,
  type UICollectionViewListCell, type UIContentUnavailableConfigurationState,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import type { Project } from '../../Model/Project.js';
import { Store } from '../../Store/Store.js';
import { DateText } from '../../Shared/DateText.js';
import { ProjectTile } from '../../Shared/ProjectTile.js';

type Section = 'main';

/**
 * Archived projects: unarchive, or delete permanently (§4.7.3). Pushed from Settings or the
 * Projects list menu.
 */
export class ArchivedProjectsViewController extends UIViewController implements UICollectionViewDelegate {
  private readonly store = Store.shared;
  private collectionView!: UICollectionView;
  private dataSource!: UICollectionViewDiffableDataSource<Section, UUID>;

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
    this.title = 'Archived Projects';
    this.navigationItem.largeTitleDisplayMode = 'automatic';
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
    this.view.addSubview(this.collectionView);
  }

  private makeLayout(): UICollectionViewCompositionalLayout {
    return new UICollectionViewCompositionalLayout((_sectionIndex, environment) => {
      const configuration = new UICollectionLayoutListConfiguration('insetGrouped');
      configuration.leadingSwipeActionsConfigurationProvider = (indexPath) => this.leadingSwipeActions(indexPath);
      configuration.trailingSwipeActionsConfigurationProvider = (indexPath) => this.trailingSwipeActions(indexPath);
      const section = NSCollectionLayoutSection.list(configuration, environment);
      section.contentInsetsReference = 'readableContent';
      return section;
    });
  }

  private configureDataSource() {
    const cellRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, UUID>((cell, _indexPath, projectID) => {
      const project = this.store.project(projectID);
      if (!project) return;
      const content = UIListContentConfiguration.subtitleCell();
      content.image = ProjectTile.image(project.symbolName, project.color, ProjectTile.scaledListSize(cell.traitCollection));
      content.text = project.name;
      content.secondaryText = this.summary(project);
      content.secondaryTextProperties.color = UIColor.secondaryLabel;
      cell.contentConfiguration = content;
    });
    this.dataSource = new UICollectionViewDiffableDataSource<Section, UUID>(this.collectionView, (collectionView, indexPath, projectID) =>
      collectionView.dequeueConfiguredReusableCell(cellRegistration, indexPath, projectID));
  }

  /** "Archived 3 Nov · 23 issues · 8 pages". */
  private summary(project: Project): string {
    const issues = this.store.issues(project.id).length;
    const pages = this.store.pages(project.id).length;
    const parts: string[] = [];
    if (project.archivedAt) {
      parts.push('Archived ' + DateText.shortDate(project.archivedAt));
    }
    parts.push(`${issues} ${issues === 1 ? 'issue' : 'issues'}`);
    parts.push(`${pages} ${pages === 1 ? 'page' : 'pages'}`);
    return parts.join(' · ');
  }

  applySnapshot(animatingDifferences: boolean) {
    const snapshot = new NSDiffableDataSourceSnapshot<Section, UUID>();
    const projects = this.store.archivedProjects;
    if (projects.length) {
      snapshot.appendSections(['main']);
      snapshot.appendItems(projects.map((p) => p.id));
    }
    const existing = new Set(this.dataSource.snapshot().itemIdentifiers);
    snapshot.reconfigureItems(snapshot.itemIdentifiers.filter((id) => existing.has(id)));
    this.dataSource.apply(snapshot, animatingDifferences);
    this.setNeedsUpdateContentUnavailableConfiguration();
  }

  private storeDidChange(_notification: NSNotification) {
    this.applySnapshot(this.view.window !== null);
  }

  // MARK: - Empty state

  override updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState) {
    if (this.store.archivedProjects.length) {
      this.contentUnavailableConfiguration = null;
      return;
    }
    const configuration = UIContentUnavailableConfiguration.empty();
    configuration.image = 'archivebox';
    configuration.text = 'No Archived Projects';
    configuration.secondaryText = 'Projects you archive are kept here.';
    this.contentUnavailableConfiguration = configuration;
  }

  // MARK: - Actions

  private unarchive(projectID: UUID) {
    this.store.unarchiveProject(projectID, { undoManager: this.undoManager });
  }

  /** Irreversible, so it is confirmed with an alert. */
  private confirmDelete(projectID: UUID, completion: ((actionPerformed: boolean) => void) | null = null) {
    const project = this.store.project(projectID);
    if (!project) { completion?.(false); return; }
    const issues = this.store.issues(projectID).length;
    const pages = this.store.pages(projectID).length;
    const alert = new UIAlertController({
      title: `Delete ${project.name} Permanently?`,
      message: `Its ${issues} ${issues === 1 ? 'issue' : 'issues'} and ${pages} ${pages === 1 ? 'page' : 'pages'} will be deleted. You can’t undo this.`,
      preferredStyle: 'alert',
    });
    alert.addAction(new UIAlertAction({ title: 'Cancel', style: 'cancel', handler: () => completion?.(false) }));
    alert.addAction(new UIAlertAction({ title: 'Delete', style: 'destructive', handler: () => {
      this.store.deleteProjectPermanently(projectID, { undoManager: this.undoManager });
      completion?.(true);
    } }));
    void this.present(alert, true);
  }

  private leadingSwipeActions(indexPath: IndexPath): UISwipeActionsConfiguration | null {
    const projectID = this.dataSource.itemIdentifier(indexPath);
    if (projectID === null) return null;
    const unarchive = new UIContextualAction('normal', 'Unarchive', (_action, _view, completion) => {
      this.unarchive(projectID);
      completion(true);
    });
    unarchive.image = 'tray.and.arrow.up';
    unarchive.backgroundColor = UIColor.systemBlue;
    return new UISwipeActionsConfiguration([unarchive]);
  }

  private trailingSwipeActions(indexPath: IndexPath): UISwipeActionsConfiguration | null {
    const projectID = this.dataSource.itemIdentifier(indexPath);
    if (projectID === null) return null;
    const remove = new UIContextualAction('destructive', 'Delete', (_action, _view, completion) => {
      this.confirmDelete(projectID, completion);
    });
    remove.image = 'trash';
    const configuration = new UISwipeActionsConfiguration([remove]);
    configuration.performsFirstActionWithFullSwipe = false;
    return configuration;
  }

  // MARK: - UICollectionViewDelegate

  shouldSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return false;
  }

  contextMenuConfigurationForItemsAt(_collectionView: UICollectionView, indexPaths: IndexPath[], _point: { x: number; y: number } | null): UIContextMenuConfiguration | null {
    const projectID = indexPaths.length === 1 ? this.dataSource.itemIdentifier(indexPaths[0]) : null;
    if (projectID === null) return null;
    return new UIContextMenuConfiguration({ actionProvider: () => new UIMenu({ children: [
      new UIAction({ title: 'Unarchive', image: 'tray.and.arrow.up', handler: () => {
        this.unarchive(projectID);
      } }),
      new UIAction({ title: 'Delete', image: 'trash', attributes: ['destructive'], handler: () => {
        this.confirmDelete(projectID);
      } }),
    ] }) });
  }
}
define('projects-archived-projects-view-controller', ArchivedProjectsViewController);
