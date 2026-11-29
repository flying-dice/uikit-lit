import {
  IndexPath, NSCollectionLayoutDimension, NSCollectionLayoutGroup, NSCollectionLayoutItem, NSCollectionLayoutSection, NSCollectionLayoutSize,
  NSDiffableDataSourceSnapshot, NSItemProvider, NSLayoutConstraint, NotificationCenter, UIAccessibility, UIAccessibilityCustomAction, UIAction,
  UIBarButtonItem, UIBezierPath, UIButton, UICollectionView, UICollectionViewCell, UICollectionViewCompositionalLayout,
  UICollectionViewDiffableDataSource, UICollectionViewDropProposal, UIColor, UIContentUnavailableConfiguration, UIContextMenuConfiguration,
  UIDragItem, UIDragPreviewParameters, UIKeyCommand, UISegmentedControl, UIViewController, define,
  type NSCollectionLayoutEnvironment, type NSCollectionLayoutVisibleItem, type NSDirectionalEdgeInsets, type NSNotification,
  type UICollectionViewDelegate, type UICollectionViewDragDelegate, type UICollectionViewDropCoordinator, type UICollectionViewDropDelegate,
  type UIContentUnavailableConfigurationState, type UIContextMenuInteractionCommitAnimator, type UIDragSession,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import type { Issue } from '../../Model/Issue.js';
import { IssueDraft } from '../../Model/IssueDraft.js';
import { IssueFilter } from '../../Model/IssueFilter.js';
import { IssuePriority } from '../../Model/IssuePriority.js';
import { IssueStatus } from '../../Model/IssueStatus.js';
import { Store } from '../../Store/Store.js';
import { IssueFilterMenu } from '../../Shared/IssueFilterMenu.js';
import { IssueMenu } from '../../Shared/IssueMenu.js';
import { SheetPresentation } from '../../Shared/SheetPresentation.js';
import { IssueDetailViewController } from '../IssueDetail/IssueDetailViewController.js';
import { IssueEditorViewController } from '../IssueEditor/IssueEditorViewController.js';
import { IssuePreviewViewController } from '../IssuePreview/IssuePreviewViewController.js';
import { PeopleViewController } from '../People/PeopleViewController.js';
import { BoardColumnCell } from './BoardColumnCell.js';
import type { IssueCardCell } from './IssueCardCell.js';
import { IssueCardContentConfiguration } from './IssueCardContentConfiguration.js';

/** Swift's `IssueStatus` items, as their raw values (diffable identifiers are primitives). */
type Item = IssueStatus['rawValue'];

/**
 * A project's work by status (§4.9). The one custom layout (D15, §1.6 #1): a compositional
 * layout whose three items are column cells, each hosting its own vertical collection view.
 * - compact: one column paged into view (`.groupPagingCentered`), a segmented title control;
 * - regular, three 260 pt columns fit: side by side;
 * - regular, they don't fit: 260 pt columns scrolling horizontally.
 *
 * Every move route gives the same data result: drag and drop (status and rank from the drop
 * position), the Status menu, VoiceOver custom actions and ⌥⌘← / ⌥⌘→ (status, keeping rank).
 */
export class BoardViewController extends UIViewController
  implements UICollectionViewDelegate, UICollectionViewDragDelegate, UICollectionViewDropDelegate {
  private readonly store = Store.shared;
  private boardView!: UICollectionView;
  private dataSource!: UICollectionViewDiffableDataSource<number, Item>;
  private filter: IssueFilter;
  private columnCells = new Map<IssueStatus, BoardColumnCell>();
  /** The anchor column: the one centred in compact, kept across width changes (§3.4). */
  #centeredStatus: IssueStatus = IssueStatus.todo;
  private get centeredStatus(): IssueStatus { return this.#centeredStatus; }
  private set centeredStatus(newValue: IssueStatus) {
    this.#centeredStatus = newValue;
    this.updateScrollsToTop();
  }
  private focusedIssueID: UUID | null = null;
  private filterButton!: UIBarButtonItem;
  private addButton!: UIBarButtonItem;
  #segmentedControl: UISegmentedControl | null = null;
  private get segmentedControl(): UISegmentedControl {
    return (this.#segmentedControl ??= new UISegmentedControl({ actions: IssueStatus.allCases.map((status) =>
      new UIAction({ title: status.title, handler: () => { this.showColumn(status, { animated: true }); } })) }));
  }

  private get dragContext(): string { return `board.${this.projectID}`; }
  private static readonly minimumColumnWidth = 260;
  private static readonly accessibilityColumnWidth = 340;

  constructor(readonly projectID: UUID) {
    super();
    this.filter = IssueFilter.load(BoardViewController.filterKey(projectID));
  }

  private static filterKey(projectID: UUID): string { return `board.filter.${projectID}`; }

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
    this.title = 'Board';
    this.navigationItem.largeTitleDisplayMode = 'never';
    this.view.backgroundColor = UIColor.systemGroupedBackground;
    this.filterButton = IssueFilterMenu.makeButton({ store: this.store, current: () => this.filter, onChange: (filter) => {
      this.setFilter(filter);
    } });
    this.addButton = new UIBarButtonItem({ systemItem: 'add', primaryAction: new UIAction({ handler: () => {
      this.presentEditor(IssueStatus.todo);
    } }) });
    this.addButton.accessibilityLabel = 'New Issue';
    this.configureBoardView();
    this.configureDataSource();
    this.updateNavigationItem();
    this.applySnapshot(false);
    NotificationCenter.default.addObserver(this, { selector: this.storeDidChange, name: Store.didChangeNotification, object: this.store });
    this.registerForTraitChanges(['horizontalSizeClass'], (self) => {
      self.updateNavigationItem();
      // Keep the anchor column in view when the layout switches between paging and side by side.
      setTimeout(() => { self.showColumn(self.centeredStatus, { animated: false }); });
    });
  }

  // MARK: - Setup

  /** Compact: the segmented control as the title, then the filter. Regular: "Board", plus and filter. */
  private updateNavigationItem() {
    if (this.traitCollection.horizontalSizeClass === 'compact') {
      this.navigationItem.titleView = this.segmentedControl;
      const index = IssueStatus.allCases.indexOf(this.centeredStatus);
      this.segmentedControl.selectedSegmentIndex = index < 0 ? 0 : index;
      this.navigationItem.rightBarButtonItems = [this.filterButton];
    } else {
      this.navigationItem.titleView = null;
      // Visual order left to right: plus, filter.
      this.navigationItem.rightBarButtonItems = [this.filterButton, this.addButton];
    }
  }

  private configureBoardView() {
    this.boardView = new UICollectionView({ collectionViewLayout: this.makeLayout() });
    this.boardView.backgroundColor = UIColor.clear;
    this.boardView.alwaysBounceVertical = false;
    this.boardView.contentInsetAdjustmentBehavior = 'never';
    this.boardView.delegate = this;
    this.boardView.translatesAutoresizingMaskIntoConstraints = false;
    this.view.addSubview(this.boardView);
    const safeArea = this.view.safeAreaLayoutGuide;
    NSLayoutConstraint.activate([
      this.boardView.topAnchor.constraint({ equalTo: safeArea.topAnchor }),
      this.boardView.leadingAnchor.constraint({ equalTo: safeArea.leadingAnchor }),
      this.boardView.trailingAnchor.constraint({ equalTo: safeArea.trailingAnchor }),
      this.boardView.bottomAnchor.constraint({ equalTo: safeArea.bottomAnchor }),
    ]);
  }

  /** THE custom layout (§4.9): one section of three column items. */
  private makeLayout(): UICollectionViewCompositionalLayout {
    return new UICollectionViewCompositionalLayout((_sectionIndex, environment) => {
      const traits = environment.traitCollection;
      const minimumWidth = traits.isAccessibilityCategory ? BoardViewController.accessibilityColumnWidth : BoardViewController.minimumColumnWidth;
      const insets: NSDirectionalEdgeInsets = { top: 8, leading: 16, bottom: 8, trailing: 16 };
      const spacing = 12;
      const width = environment.container.effectiveContentSize.width;
      const fullHeight = NSCollectionLayoutDimension.fractionalHeight(1);
      let section: NSCollectionLayoutSection;
      if (traits.horizontalSizeClass === 'compact') {
        // One column, min(container − 48, 360) wide, paged into the centre.
        const columnWidth = Math.min(width - 48, 360);
        const item = new NSCollectionLayoutItem(new NSCollectionLayoutSize(NSCollectionLayoutDimension.fractionalWidth(1), fullHeight));
        const group = NSCollectionLayoutGroup.horizontal(
          new NSCollectionLayoutSize(NSCollectionLayoutDimension.absolute(columnWidth), fullHeight), [item]);
        section = new NSCollectionLayoutSection(group);
        section.orthogonalScrollingBehavior = 'groupPagingCentered';
        section.interGroupSpacing = spacing;
        insets.leading = Math.max(16, (width - columnWidth) / 2);
        insets.trailing = insets.leading;
        section.visibleItemsInvalidationHandler = (items, offset, environment) => {
          this.updateCenteredColumn(items, { offset, environment });
        };
      } else if (width - insets.leading - insets.trailing >= 3 * minimumWidth + 2 * spacing) {
        // Three columns side by side, a third each; the 12 pt gaps come from the items' insets.
        const item = new NSCollectionLayoutItem(new NSCollectionLayoutSize(NSCollectionLayoutDimension.fractionalWidth(1 / 3), fullHeight));
        item.contentInsets = { top: 0, leading: spacing / 2, bottom: 0, trailing: spacing / 2 };
        const group = NSCollectionLayoutGroup.horizontal(
          new NSCollectionLayoutSize(NSCollectionLayoutDimension.fractionalWidth(1), fullHeight), [item]);
        section = new NSCollectionLayoutSection(group);
        insets.leading -= spacing / 2;
        insets.trailing -= spacing / 2;
      } else {
        // Doesn't fit: 260 pt columns scrolling horizontally.
        const item = new NSCollectionLayoutItem(new NSCollectionLayoutSize(NSCollectionLayoutDimension.fractionalWidth(1), fullHeight));
        const group = NSCollectionLayoutGroup.horizontal(
          new NSCollectionLayoutSize(NSCollectionLayoutDimension.absolute(minimumWidth), fullHeight), [item]);
        section = new NSCollectionLayoutSection(group);
        section.orthogonalScrollingBehavior = 'continuous';
        section.interGroupSpacing = spacing;
      }
      section.contentInsets = insets;
      return section;
    });
  }

  private configureDataSource() {
    const columnRegistration = new UICollectionView.CellRegistration<BoardColumnCell, IssueStatus>((cell, _indexPath, status) => {
      this.configureColumn(cell, { status });
    }, BoardColumnCell);
    this.dataSource = new UICollectionViewDiffableDataSource<number, Item>(this.boardView, (collectionView, indexPath, status) =>
      collectionView.dequeueConfiguredReusableCell(columnRegistration, indexPath, IssueStatus.fromRawValue(status)!));
  }

  private configureColumn(cell: BoardColumnCell, options: { status: IssueStatus }) {
    const { status } = options;
    this.columnCells = new Map([...this.columnCells].filter(([, value]) => value !== cell));
    this.columnCells.set(status, cell);
    cell.configure(status);
    cell.configureCard = (card, issueID) => { this.configureCard(card, { issueID }); };
    cell.addIssue = (status) => { this.presentEditor(status); };
    cell.columnView.delegate = this;
    cell.columnView.dragDelegate = this;
    this.updateScrollsToTop();
    cell.columnView.dropDelegate = this;
    cell.applySnapshot(this.issueIDs(status), { isFiltered: this.filter.isActive, animatingDifferences: false });
  }

  private configureCard(card: IssueCardCell, options: { issueID: UUID }) {
    const issue = this.store.issue(options.issueID);
    if (!issue) return;
    card.contentConfiguration = IssueCardContentConfiguration.make(issue, { store: this.store });
    card.accessibilityLabel = `${this.store.key(issue)}, ${issue.type.title}, ${issue.title}`;
    const value = [issue.status.title];
    if (issue.priority !== IssuePriority.none) value.push(`${issue.priority.title} priority`);
    const person = issue.assigneeId !== null ? this.store.person(issue.assigneeId) : null;
    if (person) value.push(`assigned to ${person.name}`);
    card.accessibilityValue = value.join(', ');
    card.accessibilityCustomActions = this.accessibilityActions(issue);
  }

  /** The column's cards by rank, through the filter. */
  private issueIDs(status: IssueStatus): UUID[] {
    return this.store.issues(this.projectID).filter((issue) => issue.status === status && this.filter.matches(issue)).map((issue) => issue.id);
  }

  applySnapshot(animatingDifferences: boolean) {
    const snapshot = new NSDiffableDataSourceSnapshot<number, Item>();
    snapshot.appendSections([0]);
    snapshot.appendItems(IssueStatus.allCases.map((status) => status.rawValue));
    this.dataSource.apply(snapshot, animatingDifferences);
    this.applyColumnSnapshots(animatingDifferences);
  }

  private applyColumnSnapshots(animatingDifferences: boolean) {
    for (const [status, cell] of this.columnCells) {
      cell.applySnapshot(this.issueIDs(status), { isFiltered: this.filter.isActive, animatingDifferences });
    }
    const isEmpty = this.store.issues(this.projectID).length === 0;
    this.boardView.isHidden = isEmpty;
    this.setNeedsUpdateContentUnavailableConfiguration();
  }

  private storeDidChange(_notification: NSNotification) {
    this.applyColumnSnapshots(this.view.window !== null);
  }

  private setFilter(filter: IssueFilter) {
    this.filter = filter;
    filter.save(BoardViewController.filterKey(this.projectID));
    IssueFilterMenu.update(this.filterButton, { filter });
    this.applyColumnSnapshots(true);
  }

  override updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState) {
    if (this.store.issues(this.projectID).length > 0) {
      this.contentUnavailableConfiguration = null;
      return;
    }
    const configuration = UIContentUnavailableConfiguration.empty();
    configuration.image = 'rectangle.split.3x1';
    configuration.text = 'No Issues';
    configuration.secondaryText = 'Create an issue and it appears in To Do.';
    const button = UIButton.Configuration.filled();
    button.title = 'New Issue';
    configuration.button = button;
    configuration.buttonProperties.primaryAction = new UIAction({ handler: () => { this.presentEditor(IssueStatus.todo); } });
    this.contentUnavailableConfiguration = configuration;
  }

  // MARK: - Columns (compact paging)

  /** Tracks the centred column for the segmented title (`visibleItemsInvalidationHandler`). */
  private updateCenteredColumn(items: NSCollectionLayoutVisibleItem[], options: { offset: { x: number; y: number }; environment: NSCollectionLayoutEnvironment }) {
    const { offset, environment } = options;
    const center = offset.x + environment.container.contentSize.width / 2;
    const nearest = items.reduce<NSCollectionLayoutVisibleItem | null>((best, item) =>
      best === null || Math.abs(item.frame.midX - center) < Math.abs(best.frame.midX - center) ? item : best, null);
    if (!nearest || nearest.indexPath.item < 0 || nearest.indexPath.item >= IssueStatus.allCases.length) return;
    const status = IssueStatus.allCases[nearest.indexPath.item];
    if (status === this.centeredStatus) return;
    this.centeredStatus = status;
    setTimeout(() => {
      this.segmentedControl.selectedSegmentIndex = nearest.indexPath.item;
    });
  }

  /**
   * A status-bar tap scrolls one scroll view only when exactly one has `scrollsToTop` (§6 row 38):
   * the centred column's.
   */
  private updateScrollsToTop() {
    if (this.boardView) this.boardView.scrollsToTop = false;
    for (const [status, cell] of this.columnCells) {
      cell.columnView.scrollsToTop = status === this.centeredStatus;
    }
  }

  /** Pages to a column (tapping a segment, after a move). Not animated with Reduce Motion. */
  private showColumn(status: IssueStatus, options: { animated: boolean }) {
    const item = IssueStatus.allCases.indexOf(status);
    if (item < 0 || !(this.dataSource.snapshot().numberOfItems > item)) return;
    this.centeredStatus = status;
    this.boardView.scrollToItem(new IndexPath(0, item), { at: 'centeredHorizontally',
      animated: options.animated && !UIAccessibility.isReduceMotionEnabled });
  }

  private status(columnView: UICollectionView): IssueStatus | null {
    return [...this.columnCells].find(([, cell]) => cell.columnView === columnView)?.[0] ?? null;
  }

  private issueID(columnView: UICollectionView, options: { at: IndexPath }): UUID | null {
    return [...this.columnCells.values()].find((cell) => cell.columnView === columnView)?.dataSource.itemIdentifier(options.at) ?? null;
  }

  // MARK: - Moves (every route, §4.9)

  /** Status by menu, VoiceOver or keyboard: keeps rank (D8). */
  private move(issueID: UUID, options: { to: IssueStatus }) {
    const status = options.to;
    const issue = this.store.issue(issueID);
    if (!issue || issue.status === status) return;
    this.store.setStatus(status, { forIssue: issueID, undoManager: this.undoManager });
    this.#didMove(issueID);
  }

  /** Move Up / Move Down swap with the visible neighbour in the column. */
  private moveWithinColumn(issueID: UUID, options: { by: number }) {
    const offset = options.by;
    const issue = this.store.issue(issueID);
    if (!issue) return;
    const ids = this.issueIDs(issue.status);
    const index = ids.indexOf(issueID);
    if (index < 0 || index + offset < 0 || index + offset >= ids.length) return;
    ids.splice(index, 1);
    const newIndex = index + offset;
    this.store.moveIssues([issueID], { after: newIndex > 0 ? ids[newIndex - 1] : null, before: newIndex < ids.length ? ids[newIndex] : null,
      actionName: 'Move Issue', undoManager: this.undoManager });
    this.#didMove(issueID);
  }

  /**
   * Pages to the card in compact and announces "MOB-4 moved to In Progress, position 1 of 3".
   * `#didMove`: a view controller's `didMove` is `didMove(toParent:)`.
   */
  #didMove(issueID: UUID) {
    const issue = this.store.issue(issueID);
    if (!issue) return;
    const ids = this.issueIDs(issue.status);
    if (this.traitCollection.horizontalSizeClass === 'compact' && issue.status !== this.centeredStatus) {
      this.showColumn(issue.status, { animated: true });
    }
    const position = ids.indexOf(issueID);
    if (position >= 0) {
      UIAccessibility.post('announcement',
        `${this.store.key(issue)} moved to ${issue.status.title}, position ${position + 1} of ${ids.length}`);
    }
  }

  /** VoiceOver: "Move to To Do / In Progress / Done" (the two that apply), Move Up, Move Down, Open. */
  private accessibilityActions(issue: Issue): UIAccessibilityCustomAction[] {
    const issueID = issue.id;
    const actions = IssueStatus.allCases.filter((status) => status !== issue.status).map((status) =>
      new UIAccessibilityCustomAction(`Move to ${status.title}`, () => {
        this.move(issueID, { to: status });
        return true;
      }));
    actions.push(new UIAccessibilityCustomAction('Move Up', () => {
      this.moveWithinColumn(issueID, { by: -1 });
      return true;
    }));
    actions.push(new UIAccessibilityCustomAction('Move Down', () => {
      this.moveWithinColumn(issueID, { by: 1 });
      return true;
    }));
    actions.push(new UIAccessibilityCustomAction('Open', () => {
      this.openIssue(issueID);
      return true;
    }));
    return actions;
  }

  // MARK: - Actions

  private presentEditor(status: IssueStatus) {
    SheetPresentation.present(new IssueEditorViewController({ projectID: this.projectID, draft: new IssueDraft({ status }) }), { from: this });
  }

  private openIssue(issueID: UUID) {
    void this.navigationController?.pushViewController(new IssueDetailViewController(issueID), true);
  }

  // MARK: - UICollectionViewDelegate (column views)

  shouldSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return false;
  }

  canPerformPrimaryActionForItemAt(collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return collectionView !== this.boardView;
  }

  /** Tapping a card pushes Issue Detail. */
  performPrimaryActionForItemAt(collectionView: UICollectionView, indexPath: IndexPath) {
    if (collectionView === this.boardView) return;
    const id = this.issueID(collectionView, { at: indexPath });
    if (id === null) return;
    this.openIssue(id);
  }

  /** The issue menu with preview; its **Status ▸** is the menu route between columns. */
  contextMenuConfigurationForItemsAt(collectionView: UICollectionView, indexPaths: IndexPath[], _point: { x: number; y: number } | null): UIContextMenuConfiguration | null {
    if (collectionView === this.boardView || indexPaths.length !== 1) return null;
    const id = this.issueID(collectionView, { at: indexPaths[0] });
    if (id === null) return null;
    return new UIContextMenuConfiguration({ identifier: id, previewProvider: () => new IssuePreviewViewController(id), actionProvider: () => {
      const issue = this.store.issue(id);
      if (!issue) return null;
      return IssueMenu.make(issue, { store: this.store, undoManager: this.undoManager, includesMove: true, handlers: {
        open: () => { this.openIssue(id); },
        edit: () => {
          SheetPresentation.present(new IssueEditorViewController({ projectID: this.projectID, issueID: id }), { from: this });
        },
        managePeople: () => { void this.navigationController?.pushViewController(new PeopleViewController(), true); },
        statusChanged: () => { this.#didMove(id); },
      } });
    } });
  }

  willPerformPreviewActionForMenuWith(_collectionView: UICollectionView, configuration: UIContextMenuConfiguration, animator: UIContextMenuInteractionCommitAnimator) {
    const id = configuration.identifier;
    if (!id) return;
    animator.addCompletion(() => { this.openIssue(id); });
  }

  // MARK: - Drag and drop (the core interaction)

  private dragItem(collectionView: UICollectionView, options: { at: IndexPath; session: UIDragSession }): UIDragItem | null {
    const { at: indexPath, session } = options;
    const id = this.issueID(collectionView, { at: indexPath });
    const issue = id === null ? null : this.store.issue(id);
    if (id === null || !issue) return null;
    const item = new UIDragItem(new NSItemProvider(`${this.store.key(issue)} ${issue.title}`));
    item.localObject = id;
    session.localContext = this.dragContext;
    return item;
  }

  itemsForBeginning(collectionView: UICollectionView, session: UIDragSession, indexPath: IndexPath): UIDragItem[] {
    const item = this.dragItem(collectionView, { at: indexPath, session });
    return item ? [item] : [];
  }

  /** Tapping other cards during a drag adds them. */
  itemsForAddingTo(collectionView: UICollectionView, session: UIDragSession, indexPath: IndexPath, _point: { x: number; y: number }): UIDragItem[] {
    const id = this.issueID(collectionView, { at: indexPath });
    if (id === null || session.items.some((item) => item.localObject === id)) return [];
    const item = this.dragItem(collectionView, { at: indexPath, session });
    return item ? [item] : [];
  }

  dragPreviewParametersForItemAt(collectionView: UICollectionView, indexPath: IndexPath): UIDragPreviewParameters | null {
    return this.roundedPreviewParameters(collectionView, { at: indexPath });
  }

  dropPreviewParametersForItemAt(collectionView: UICollectionView, indexPath: IndexPath): UIDragPreviewParameters | null {
    return this.roundedPreviewParameters(collectionView, { at: indexPath });
  }

  /** A 10 pt rounded `visiblePath`. */
  private roundedPreviewParameters(collectionView: UICollectionView, options: { at: IndexPath }): UIDragPreviewParameters | null {
    // cellForItem(at:) is typed HTMLElement here; Swift's is a UICollectionViewCell.
    const cell = collectionView.cellForItem(options.at);
    if (!(cell instanceof UICollectionViewCell)) return null;
    const parameters = new UIDragPreviewParameters();
    parameters.visiblePath = new UIBezierPath({ roundedRect: cell.bounds, cornerRadius: 10 });
    return parameters;
  }

  /** Only the board's own cards: `.move` into position; anything else is forbidden. */
  dropSessionDidUpdate(_collectionView: UICollectionView, session: UIDragSession, _destinationIndexPath: IndexPath | null): UICollectionViewDropProposal {
    if (session.localDragSession?.localContext !== this.dragContext) {
      return new UICollectionViewDropProposal('forbidden');
    }
    return new UICollectionViewDropProposal('move', 'insertAtDestinationIndexPath');
  }

  dropSessionDidEnter(collectionView: UICollectionView, _session: UIDragSession) {
    const status = this.status(collectionView);
    if (status === null) return;
    this.columnCells.get(status)?.setDropHighlighted(true);
  }

  dropSessionDidExit(collectionView: UICollectionView, _session: UIDragSession) {
    const status = this.status(collectionView);
    if (status === null) return;
    this.columnCells.get(status)?.setDropHighlighted(false);
  }

  dropSessionDidEnd(_collectionView: UICollectionView, _session: UIDragSession) {
    this.columnCells.forEach((cell) => { cell.setDropHighlighted(false); });
  }

  /**
   * New status = the column's status. New rank = the midpoint of the destination neighbours,
   * moved cards excluded. One undoable "Move Issue".
   */
  performDrop(collectionView: UICollectionView, coordinator: UICollectionViewDropCoordinator) {
    const status = this.status(collectionView);
    const column = status === null ? undefined : this.columnCells.get(status);
    if (status === null || !column) return;
    const ids = coordinator.items.flatMap((item): UUID[] => (typeof item.dragItem.localObject === 'string' ? [item.dragItem.localObject] : []));
    if (ids.length === 0) return;
    const order = column.dataSource.snapshot().itemIdentifiers.filter((id) => !ids.includes(id));
    const destination = Math.min(coordinator.destinationIndexPath?.item ?? order.length, order.length);
    this.store.moveIssues(ids, { after: destination > 0 ? order[destination - 1] : null,
      before: destination < order.length ? order[destination] : null,
      status, actionName: 'Move Issue', undoManager: this.undoManager });
    for (const [offset, item] of coordinator.items.entries()) {
      coordinator.drop(item.dragItem, new IndexPath(0, destination + offset));
    }
    column.setDropHighlighted(false);
    if (ids.length > 0) this.#didMove(ids[0]);
  }

  // MARK: - Keyboard (iPad)

  override get keyCommands(): UIKeyCommand[] {
    const commands = [new UIKeyCommand({ title: 'New Issue', action: () => this.newIssueCommand(), input: 'n', modifierFlags: ['command'] })];
    if (this.focusedIssueID !== null) {
      commands.push(
        new UIKeyCommand({ title: 'Move to Previous Status', action: () => this.previousStatusCommand(), input: UIKeyCommand.inputLeftArrow, modifierFlags: ['alternate', 'command'] }),
        new UIKeyCommand({ title: 'Move to Next Status', action: () => this.nextStatusCommand(), input: UIKeyCommand.inputRightArrow, modifierFlags: ['alternate', 'command'] }),
        new UIKeyCommand({ title: 'Move Up', action: () => this.moveUpCommand(), input: UIKeyCommand.inputUpArrow, modifierFlags: ['alternate', 'command'] }),
        new UIKeyCommand({ title: 'Move Down', action: () => this.moveDownCommand(), input: UIKeyCommand.inputDownArrow, modifierFlags: ['alternate', 'command'] }),
        new UIKeyCommand({ title: 'Move to Top', action: () => this.moveToTopCommand(), input: UIKeyCommand.inputUpArrow, modifierFlags: ['shift', 'alternate', 'command'] }),
        new UIKeyCommand({ title: 'Move to Bottom', action: () => this.moveToBottomCommand(), input: UIKeyCommand.inputDownArrow, modifierFlags: ['shift', 'alternate', 'command'] }),
        new UIKeyCommand({ title: 'To Do', action: (command) => this.statusCommand(command), input: '1', modifierFlags: ['alternate', 'command'] }),
        new UIKeyCommand({ title: 'In Progress', action: (command) => this.statusCommand(command), input: '2', modifierFlags: ['alternate', 'command'] }),
        new UIKeyCommand({ title: 'Done', action: (command) => this.statusCommand(command), input: '3', modifierFlags: ['alternate', 'command'] }),
        new UIKeyCommand({ title: 'Edit…', action: () => this.editCommand(), input: 'e', modifierFlags: ['command'] }),
        new UIKeyCommand({ title: 'Delete', action: () => this.deleteCommand(), input: '\u{8}', modifierFlags: ['command'] }),
      );
    }
    return commands;
  }

  private newIssueCommand() { this.presentEditor(IssueStatus.todo); }

  private statusCommand(command: UIKeyCommand) {
    const id = this.focusedIssueID;
    const index = /^\d+$/.test(command.input) ? Number(command.input) : null;
    if (id === null || index === null) return;
    this.move(id, { to: IssueStatus.allCases[index - 1] });
  }

  private editCommand() {
    const id = this.focusedIssueID;
    if (id === null) return;
    SheetPresentation.present(new IssueEditorViewController({ projectID: this.projectID, issueID: id }), { from: this });
  }

  private deleteCommand() {
    const id = this.focusedIssueID;
    if (id === null) return;
    this.store.deleteIssue(id, { undoManager: this.undoManager });
    UIAccessibility.post('announcement', 'Issue deleted. Shake or press Command-Z to undo.');
  }

  private moveFocusedStatus(offset: number) {
    const id = this.focusedIssueID;
    const issue = id === null ? null : this.store.issue(id);
    const index = issue ? IssueStatus.allCases.indexOf(issue.status) : -1;
    if (id === null || !issue || index < 0 || index + offset < 0 || index + offset >= IssueStatus.allCases.length) return;
    this.move(id, { to: IssueStatus.allCases[index + offset] });
  }

  private previousStatusCommand() { this.moveFocusedStatus(-1); }
  private nextStatusCommand() { this.moveFocusedStatus(1); }
  private moveUpCommand() { if (this.focusedIssueID !== null) this.moveWithinColumn(this.focusedIssueID, { by: -1 }); }
  private moveDownCommand() { if (this.focusedIssueID !== null) this.moveWithinColumn(this.focusedIssueID, { by: 1 }); }
  private moveToTopCommand() {
    const id = this.focusedIssueID;
    if (id === null) return;
    this.store.moveIssueToTop(id, { undoManager: this.undoManager });
    this.#didMove(id);
  }

  private moveToBottomCommand() {
    const id = this.focusedIssueID;
    if (id === null) return;
    this.store.moveIssueToBottom(id, { undoManager: this.undoManager });
    this.#didMove(id);
  }
}
define('projects-board-view-controller', BoardViewController);
