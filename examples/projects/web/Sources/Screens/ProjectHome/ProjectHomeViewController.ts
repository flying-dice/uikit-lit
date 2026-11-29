import {
  Calendar, NSCollectionLayoutSection, NSDiffableDataSourceSnapshot, NotificationCenter, UIAction, UIBackgroundConfiguration,
  UIBarButtonItem, UICellAccessory, UICollectionLayoutListConfiguration, UICollectionView, UICollectionViewCompositionalLayout,
  UICollectionViewDiffableDataSource, UIColor, UIContextMenuConfiguration, UIKeyCommand, UIListContentConfiguration, UIMenu, UIViewController, define,
  type UIContextMenuInteractionCommitAnimator, type IndexPath, type NSNotification, type UICollectionViewDelegate, type UICollectionViewListCell, type UISwipeActionsConfiguration,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import type { Issue } from '../../Model/Issue.js';
import { IssueStatus } from '../../Model/IssueStatus.js';
import { DateOnly } from '../../Model/DateOnly.js';
import { Store } from '../../Store/Store.js';
import { IssueRow } from '../../Shared/IssueRow.js';
import { PageRow } from '../../Shared/PageRow.js';
import { IssueSwipeActions } from '../../Shared/IssueSwipeActions.js';
import { ProjectTile } from '../../Shared/ProjectTile.js';
import { SheetPresentation } from '../../Shared/SheetPresentation.js';
import { ProjectSummaryCell } from './ProjectSummaryCell.js';
import { BoardViewController } from '../Board/BoardViewController.js';
import { BacklogViewController } from '../Backlog/BacklogViewController.js';
import { PagesViewController } from '../Pages/PagesViewController.js';
import { IssueDetailViewController } from '../IssueDetail/IssueDetailViewController.js';
import { PageViewController } from '../Page/PageViewController.js';
import { ProjectEditorViewController } from '../ProjectEditor/ProjectEditorViewController.js';
import { IssueEditorViewController } from '../IssueEditor/IssueEditorViewController.js';
import { IssuePreviewViewController } from '../IssuePreview/IssuePreviewViewController.js';
import { PeopleViewController } from '../People/PeopleViewController.js';
import { IssueMenu } from '../../Shared/IssueMenu.js';
import { PageMenu } from '../../Shared/PageMenu.js';
import { PagePreviewViewController } from '../PagePreview/PagePreviewViewController.js';

type Section = 'summary' | 'work' | 'dueSoon' | 'inProgress' | 'recentPages';
const Section = {
  headerTitle(section: Section): string | null {
    switch (section) {
      case 'summary': case 'work': return null;
      case 'dueSoon': return 'Due Soon';
      case 'inProgress': return 'In Progress';
      case 'recentPages': return 'Recent Pages';
    }
  },
};

/**
 * Swift's `enum Item { case summary, board, backlog, pages, dueSoonIssue(UUID), inProgressIssue(UUID), page(UUID) }`.
 * Diffable identifiers are primitives here, so cases with an associated value are `case:id` strings.
 * An issue can be both due soon and in progress, so rows carry their section.
 */
type Item = 'summary' | 'board' | 'backlog' | 'pages' | `dueSoonIssue:${UUID}` | `inProgressIssue:${UUID}` | `page:${UUID}`;
const Item = {
  dueSoonIssue: (id: UUID): Item => `dueSoonIssue:${id}`,
  inProgressIssue: (id: UUID): Item => `inProgressIssue:${id}`,
  page: (id: UUID): Item => `page:${id}`,
  /** The case name and its associated value (`case .page(let id)`). */
  match(item: Item): { case: string; id: UUID } {
    const [name, id = ''] = item.split(/:(.*)/);
    return { case: name, id };
  },
};

/**
 * The hub for one project (§4.5): status at a glance, and the way to Board, Backlog and Pages.
 * Each project tab's view controller. A plain view controller, never a navigation controller,
 * so it can be pushed onto the Projects group's managing navigation stack.
 */
export class ProjectHomeViewController extends UIViewController implements UICollectionViewDelegate {
  private readonly store = Store.shared;
  private collectionView!: UICollectionView;
  private dataSource!: UICollectionViewDiffableDataSource<Section, Item>;

  constructor(readonly projectID: UUID) {
    super();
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
    // A tab root: `.automatic` (§7.3) resolves to inline on iPadOS 18 with `.tabSidebar`; see NOTES.md.
    this.navigationItem.largeTitleDisplayMode = 'always';
    this.configureNavigationItem();
    this.configureCollectionView();
    this.configureDataSource();
    this.applySnapshot(false);
    NotificationCenter.default.addObserver(this, { selector: this.storeDidChange, name: Store.didChangeNotification, object: this.store });
  }

  // MARK: - Setup

  private configureNavigationItem() {
    this.title = this.store.project(this.projectID)?.name ?? '';
    const addMenu = new UIMenu({ children: [
      new UIAction({ title: 'New Issue', image: 'plus', handler: () => {
        this.presentIssueEditor(null);
      } }),
      new UIAction({ title: 'New Page', image: 'doc.badge.plus', handler: () => {
        PageMenu.presentNewPageAlert({ in: this.projectID, parentID: null, from: this, store: this.store });
      } }),
    ] });
    const addButton = new UIBarButtonItem({ image: 'plus', menu: addMenu });
    addButton.accessibilityLabel = 'Add';
    const moreMenu = new UIMenu({ children: [
      new UIAction({ title: 'Edit Project…', image: 'pencil', handler: () => {
        this.editProject();
      } }),
      new UIAction({ title: 'Archive Project', image: 'archivebox', handler: () => {
        this.archiveProject();
      } }),
    ] });
    const moreButton = new UIBarButtonItem({ image: 'ellipsis.circle', menu: moreMenu });
    moreButton.accessibilityLabel = 'More';
    // Visual order left to right: Add, More.
    this.navigationItem.rightBarButtonItems = [moreButton, addButton];
  }

  private configureCollectionView() {
    this.collectionView = new UICollectionView({ collectionViewLayout: this.makeLayout() });
    this.collectionView.backgroundColor = UIColor.systemGroupedBackground;
    this.collectionView.delegate = this;
    this.view.addSubview(this.collectionView);
  }

  private makeLayout(): UICollectionViewCompositionalLayout {
    return new UICollectionViewCompositionalLayout((sectionIndex, environment) => {
      const section = this.dataSource?.sectionIdentifier(sectionIndex) ?? null;
      const configuration = new UICollectionLayoutListConfiguration('insetGrouped');
      configuration.headerMode = section === null || Section.headerTitle(section) === null ? 'none' : 'supplementary';
      configuration.leadingSwipeActionsConfigurationProvider = (indexPath) => this.leadingSwipeActions(indexPath);
      configuration.trailingSwipeActionsConfigurationProvider = (indexPath) => this.trailingSwipeActions(indexPath);
      const layoutSection = NSCollectionLayoutSection.list(configuration, environment);
      layoutSection.contentInsetsReference = 'readableContent';
      return layoutSection;
    });
  }

  private configureDataSource() {
    const summaryRegistration = new UICollectionView.CellRegistration<ProjectSummaryCell, Item>((cell) => {
      this.configureSummary(cell);
    }, ProjectSummaryCell);

    const workRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, Item>((cell, _indexPath, item) => {
      const project = this.store.project(this.projectID);
      if (!project) return;
      const content = UIListContentConfiguration.valueCell();
      switch (item) {
        case 'board':
          content.image = 'rectangle.split.3x1';
          content.text = 'Board';
          content.secondaryText = String(this.store.issues(this.projectID).length);
          break;
        case 'backlog':
          content.image = 'list.number';
          content.text = 'Backlog';
          content.secondaryText = String(this.store.openIssueCount(this.projectID));
          break;
        case 'pages':
          content.image = 'doc.on.doc';
          content.text = 'Pages';
          content.secondaryText = String(this.store.pages(this.projectID).length);
          break;
        default:
          break;
      }
      content.imageProperties.tintColor = project.color.uiColor;
      cell.contentConfiguration = content;
      cell.accessories = [UICellAccessory.disclosureIndicator()];
    });

    const issueRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, UUID>((cell, _indexPath, issueID) => {
      const issue = this.store.issue(issueID);
      if (!issue) return;
      IssueRow.configure(cell, { issue, context: 'projectHome', store: this.store });
    });

    const pageRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, UUID>((cell, _indexPath, pageID) => {
      const page = this.store.page(pageID);
      if (!page) return;
      PageRow.configure(cell, { page, context: 'projectHome', store: this.store });
    });

    this.dataSource = new UICollectionViewDiffableDataSource<Section, Item>(this.collectionView, (collectionView, indexPath, item) => {
      const { case: name, id } = Item.match(item);
      switch (name) {
        case 'summary':
          return collectionView.dequeueConfiguredReusableCell(summaryRegistration, indexPath, item);
        case 'board': case 'backlog': case 'pages':
          return collectionView.dequeueConfiguredReusableCell(workRegistration, indexPath, item);
        case 'dueSoonIssue': case 'inProgressIssue':
          return collectionView.dequeueConfiguredReusableCell(issueRegistration, indexPath, id);
        default:
          return collectionView.dequeueConfiguredReusableCell(pageRegistration, indexPath, id);
      }
    });

    const headerRegistration = new UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
      UICollectionView.elementKindSectionHeader,
      (header, _kind, indexPath) => {
        const content = UIListContentConfiguration.header();
        const section = this.dataSource.sectionIdentifier(indexPath.section);
        content.text = section === null ? null : Section.headerTitle(section);
        header.contentConfiguration = content;
        header.accessibilityTraits = ['header'];
      });
    this.dataSource.supplementaryViewProvider = (collectionView, _kind, indexPath) =>
      collectionView.dequeueConfiguredReusableSupplementary(headerRegistration, indexPath);
  }

  private configureSummary(cell: ProjectSummaryCell) {
    const project = this.store.project(this.projectID);
    if (!project) return;
    const issues = this.store.issues(this.projectID);
    const done = issues.filter((i) => i.status === IssueStatus.done).length;
    const content = UIListContentConfiguration.subtitleCell();
    content.image = ProjectTile.image(project.symbolName, project.color, ProjectTile.scaledListSize(cell.traitCollection));
    if (!project.summary) {
      content.text = 'No summary';
      content.textProperties.color = UIColor.tertiaryLabel;
    } else {
      content.text = project.summary;
    }
    content.secondaryText = issues.length === 0 ? 'No issues yet' : `${done} of ${issues.length} done · ${this.dueSoonIssues().length} due soon`;
    content.secondaryTextProperties.color = UIColor.secondaryLabel;
    cell.listContentView.configuration = content;
    cell.progressView.progressTintColor = project.color.uiColor;
    cell.progressView.progress = issues.length === 0 ? 0 : done / issues.length;
    cell.progressView.accessibilityLabel = 'Progress';
    cell.progressView.accessibilityValue = `${done} of ${issues.length} done`;
    cell.backgroundConfiguration = UIBackgroundConfiguration.listCell();
  }

  // MARK: - Data

  /** Open issues overdue or due within 7 days, by due date (§4.5). */
  private dueSoonIssues(today: Date = new Date(), calendar: Calendar = Calendar.current): Issue[] {
    const start = calendar.startOfDay(today);
    const limit = calendar.date({ byAdding: 'day', value: 7, to: start });
    if (!limit) return [];
    return this.store.issues(this.projectID)
      .flatMap((issue): [Issue, Date][] => {
        const due = issue.dueDate ? DateOnly.date(issue.dueDate, calendar) : null;
        if (!issue.status.isOpen || !due || due > limit) return [];
        return [[issue, due]];
      })
      .sort((a, b) => a[1].getTime() - b[1].getTime())
      .map(([issue]) => issue);
  }

  applySnapshot(animatingDifferences: boolean) {
    if (!this.store.project(this.projectID)) return;
    const snapshot = new NSDiffableDataSourceSnapshot<Section, Item>();
    snapshot.appendSections(['summary', 'work']);
    snapshot.appendItems(['summary'], 'summary');
    snapshot.appendItems(['board', 'backlog', 'pages'], 'work');

    const dueSoon = this.dueSoonIssues().slice(0, 5);
    if (dueSoon.length) {
      snapshot.appendSections(['dueSoon']);
      snapshot.appendItems(dueSoon.map((issue) => Item.dueSoonIssue(issue.id)), 'dueSoon');
    }
    const inProgress = this.store.issues(this.projectID).filter((i) => i.status === IssueStatus.inProgress).slice(0, 5);
    if (inProgress.length) {
      snapshot.appendSections(['inProgress']);
      snapshot.appendItems(inProgress.map((issue) => Item.inProgressIssue(issue.id)), 'inProgress');
    }
    const pages = this.store.pages(this.projectID)
      .sort((a, b) => (b.lastViewedAt ?? b.updatedAt).getTime() - (a.lastViewedAt ?? a.updatedAt).getTime())
      .slice(0, 3);
    if (pages.length) {
      snapshot.appendSections(['recentPages']);
      snapshot.appendItems(pages.map((page) => Item.page(page.id)), 'recentPages');
    }

    const existing = new Set(this.dataSource.snapshot().itemIdentifiers);
    snapshot.reconfigureItems(snapshot.itemIdentifiers.filter((item) => existing.has(item)));
    this.dataSource.apply(snapshot, animatingDifferences);
  }

  private storeDidChange(_notification: NSNotification) {
    this.title = this.store.project(this.projectID)?.name ?? '';
    this.applySnapshot(this.view.window !== null);
  }

  // MARK: - Actions

  private editProject() {
    SheetPresentation.present(new ProjectEditorViewController(this.projectID), { from: this });
  }

  private presentIssueEditor(issueID: UUID | null) {
    SheetPresentation.present(new IssueEditorViewController({ projectID: this.projectID, issueID }), { from: this });
  }

  private archiveProject() {
    this.store.archiveProject(this.projectID, { undoManager: this.undoManager });
  }

  /** The issue menu without Move to Top / Bottom, and the page menu, with previews (§4.5). */
  contextMenuConfigurationForItemsAt(collectionView: UICollectionView, indexPaths: IndexPath[], _point: { x: number; y: number } | null): UIContextMenuConfiguration | null {
    if (indexPaths.length !== 1) return null;
    const item = this.dataSource.itemIdentifier(indexPaths[0]);
    if (item !== null && Item.match(item).case === 'page') {
      return this.pageContextMenu(Item.match(item).id, { sourceView: collectionView.cellForItem(indexPaths[0]) });
    }
    const id = this.issueID(indexPaths[0]);
    if (id === null) return null;
    return new UIContextMenuConfiguration({ identifier: id, previewProvider: () => new IssuePreviewViewController(id), actionProvider: () => {
      const issue = this.store.issue(id);
      if (!issue) return null;
      return IssueMenu.make(issue, { store: this.store, undoManager: this.undoManager, includesMove: false, handlers: {
        open: () => { void this.navigationController?.pushViewController(new IssueDetailViewController(id), true); },
        edit: () => { this.presentIssueEditor(id); },
        managePeople: () => { void this.navigationController?.pushViewController(new PeopleViewController(), true); },
      } });
    } });
  }

  private pageContextMenu(pageID: UUID, options: { sourceView: HTMLElement | null }): UIContextMenuConfiguration {
    const { sourceView } = options;
    return new UIContextMenuConfiguration({ identifier: `page:${pageID}`, previewProvider: () => new PagePreviewViewController(pageID), actionProvider: () => {
      const page = this.store.page(pageID);
      if (!page) return null;
      return PageMenu.make(page, { store: this.store, undoManager: this.undoManager, handlers: {
        open: () => { void this.navigationController?.pushViewController(new PageViewController({ pageID }), true); },
        rename: null,
        newChild: () => { PageMenu.presentNewPageAlert({ in: this.projectID, parentID: pageID, from: this, store: this.store }); },
        move: () => { PageMenu.presentMoveSheet(pageID, { from: this }); },
        delete: () => { PageMenu.confirmDelete(pageID, { from: this, sourceView, store: this.store }); },
      } });
    } });
  }

  willPerformPreviewActionForMenuWith(_collectionView: UICollectionView, configuration: UIContextMenuConfiguration, animator: UIContextMenuInteractionCommitAnimator) {
    const identifier = configuration.identifier;
    if (!identifier) return;
    const destination = identifier.startsWith('page:')
      ? new PageViewController({ pageID: identifier.slice('page:'.length) })
      : new IssueDetailViewController(identifier);
    animator.addCompletion(() => {
      void this.navigationController?.pushViewController(destination, true);
    });
  }

  private issueID(indexPath: IndexPath): UUID | null {
    const item = this.dataSource.itemIdentifier(indexPath);
    if (item === null) return null;
    const { case: name, id } = Item.match(item);
    return name === 'dueSoonIssue' || name === 'inProgressIssue' ? id : null;
  }

  private leadingSwipeActions(indexPath: IndexPath): UISwipeActionsConfiguration | null {
    const id = this.issueID(indexPath);
    const issue = id === null ? null : this.store.issue(id);
    if (!issue) return null;
    return IssueSwipeActions.leading(issue, { undoManager: this.undoManager, store: this.store });
  }

  private trailingSwipeActions(indexPath: IndexPath): UISwipeActionsConfiguration | null {
    const id = this.issueID(indexPath);
    const issue = id === null ? null : this.store.issue(id);
    if (!issue) return null;
    return IssueSwipeActions.trailing(issue, { undoManager: this.undoManager, store: this.store });
  }

  // MARK: - UICollectionViewDelegate

  shouldSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return false;
  }

  canPerformPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath): boolean {
    return this.dataSource.itemIdentifier(indexPath) !== 'summary';
  }

  performPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath) {
    const item = this.dataSource.itemIdentifier(indexPath);
    if (item === null) return;
    let destination: UIViewController;
    const { case: name, id } = Item.match(item);
    switch (name) {
      case 'board': destination = new BoardViewController(this.projectID); break;
      case 'backlog': destination = new BacklogViewController(this.projectID); break;
      case 'pages': destination = new PagesViewController(this.projectID); break;
      case 'dueSoonIssue': case 'inProgressIssue': destination = new IssueDetailViewController(id); break;
      case 'page': destination = new PageViewController({ pageID: id }); break;
      default: return;
    }
    void this.navigationController?.pushViewController(destination, true);
  }

  // MARK: - Keyboard (iPad)

  override get keyCommands(): UIKeyCommand[] {
    return [
      new UIKeyCommand({ title: 'Board', action: () => this.showBoardCommand(), input: '1', modifierFlags: ['command'] }),
      new UIKeyCommand({ title: 'Backlog', action: () => this.showBacklogCommand(), input: '2', modifierFlags: ['command'] }),
      new UIKeyCommand({ title: 'Pages', action: () => this.showPagesCommand(), input: '3', modifierFlags: ['command'] }),
      new UIKeyCommand({ title: 'New Issue', action: () => this.newIssueCommand(), input: 'n', modifierFlags: ['command'] }),
      new UIKeyCommand({ title: 'Edit Project…', action: () => this.editProjectCommand(), input: 'e', modifierFlags: ['command'] }),
    ];
  }

  private showBoardCommand() { void this.navigationController?.pushViewController(new BoardViewController(this.projectID), true); }
  private showBacklogCommand() { void this.navigationController?.pushViewController(new BacklogViewController(this.projectID), true); }
  private showPagesCommand() { void this.navigationController?.pushViewController(new PagesViewController(this.projectID), true); }
  private newIssueCommand() { this.presentIssueEditor(null); }
  private editProjectCommand() { this.editProject(); }
}
define('projects-project-home-view-controller', ProjectHomeViewController);
