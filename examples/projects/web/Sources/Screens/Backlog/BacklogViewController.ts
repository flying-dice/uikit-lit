import {
  NSCollectionLayoutSection, NSDiffableDataSourceSnapshot, NSItemProvider, NSLayoutConstraint, NotificationCenter, UIAccessibility,
  UIAccessibilityCustomAction, UIAction, UIBarButtonItem, UIButton, UICellAccessory, UICollectionLayoutListConfiguration, UICollectionView,
  UICollectionViewCompositionalLayout, UICollectionViewDiffableDataSource, UICollectionViewDropProposal, UIColor,
  UIContentUnavailableConfiguration, UIContextMenuConfiguration, UIDragItem, UIKeyCommand, UIListContentConfiguration, UIMenu, UIResponder, UIViewController, define,
  type IndexPath, type NSNotification, type NSRange, type UICollectionViewDelegate, type UICollectionViewDragDelegate,
  type UICollectionViewDropCoordinator, type UICollectionViewDropDelegate, type UICollectionViewListCell,
  type UIContentUnavailableConfigurationState, type UIContextMenuInteractionCommitAnimator, type UIDragSession,
  type UISwipeActionsConfiguration, type UITextField, type UITextFieldDelegate,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import type { Issue } from '../../Model/Issue.js';
import { IssueDraft } from '../../Model/IssueDraft.js';
import { IssueFilter } from '../../Model/IssueFilter.js';
import { IssuePriority } from '../../Model/IssuePriority.js';
import { IssueStatus } from '../../Model/IssueStatus.js';
import { IssueType } from '../../Model/IssueType.js';
import { Store } from '../../Store/Store.js';
import { IssueFilterMenu } from '../../Shared/IssueFilterMenu.js';
import { IssueMenu } from '../../Shared/IssueMenu.js';
import { IssueRow } from '../../Shared/IssueRow.js';
import { IssueSwipeActions } from '../../Shared/IssueSwipeActions.js';
import { SheetPresentation } from '../../Shared/SheetPresentation.js';
import { IssueDetailViewController } from '../IssueDetail/IssueDetailViewController.js';
import { IssueEditorViewController } from '../IssueEditor/IssueEditorViewController.js';
import { IssuePreviewViewController } from '../IssuePreview/IssuePreviewViewController.js';
import { PeopleViewController } from '../People/PeopleViewController.js';
import { QuickAddCell } from './QuickAddCell.js';

type Section = 'main';

/** Swift's `enum Item { case issue(UUID), quickAdd }`, as `case:value` strings (diffable identifiers are primitives). */
type Item = `issue:${UUID}` | 'quickAdd';
const Item = {
  issue: (id: UUID): Item => `issue:${id}`,
  /** The case name and its associated value (`case .issue(let id)`). */
  match(item: Item): { case: 'issue' | 'quickAdd'; id: UUID } {
    const [name, id = ''] = item.split(/:(.*)/);
    return { case: name as 'issue' | 'quickAdd', id };
  },
};

/** `CharacterSet.newlines`: U+000A–U+000D, U+0085, U+2028 and U+2029. */
const newlines = /[\n\v\f\r\u0085\u2028\u2029]/;

/** `String.trimmingCharacters(in: .whitespaces)`: spaces (Unicode Zs) and tabs. */
function trimmingWhitespaces(text: string): string {
  return text.replace(/^[\t\p{Zs}]+|[\t\p{Zs}]+$/gu, '');
}

/**
 * Rank everything that isn't done, triage it fast, and capture new issues without leaving the
 * list (§4.8). A plain, full-width list of IssueRows by rank, with a quick-add row, swipes,
 * context menus with previews, a filter, drag to reorder, and a multi-select edit mode whose
 * toolbar replaces the tab bar in compact.
 */
export class BacklogViewController extends UIViewController
  implements UICollectionViewDelegate, UICollectionViewDragDelegate, UICollectionViewDropDelegate, UITextFieldDelegate {
  private readonly store = Store.shared;
  private collectionView!: UICollectionView;
  private dataSource!: UICollectionViewDiffableDataSource<Section, Item>;
  private filter: IssueFilter;
  private isQuickAdding = false;
  private focusedIssueID: UUID | null = null;

  private selectButton!: UIBarButtonItem;
  private filterButton!: UIBarButtonItem;
  private addButton!: UIBarButtonItem;
  #doneButton: UIBarButtonItem | null = null;
  private get doneButton(): UIBarButtonItem {
    return (this.#doneButton ??= new UIBarButtonItem({ systemItem: 'done', primaryAction: new UIAction({ handler: () => {
      this.setEditing(false, true);
    } }) }));
  }
  #selectAllButton: UIBarButtonItem | null = null;
  private get selectAllButton(): UIBarButtonItem {
    return (this.#selectAllButton ??= new UIBarButtonItem({ title: 'Select All', primaryAction: new UIAction({ handler: () => {
      this.toggleSelectAll();
    } }) }));
  }

  constructor(readonly projectID: UUID) {
    super();
    this.filter = IssueFilter.load(BacklogViewController.filterKey(projectID));
  }

  static filterKey(projectID: UUID): string { return `backlog.filter.${projectID}`; }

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
    this.title = 'Backlog';
    this.navigationItem.largeTitleDisplayMode = 'automatic';
    this.navigationItem.backButtonTitle = 'Backlog';
    this.view.backgroundColor = UIColor.systemBackground;
    this.configureNavigationItem();
    this.configureCollectionView();
    this.configureDataSource();
    this.applySnapshot(false);
    NotificationCenter.default.addObserver(this, { selector: this.storeDidChange, name: Store.didChangeNotification, object: this.store });
    NotificationCenter.default.addObserver(this, { selector: this.keyboardDidShow, name: UIResponder.keyboardDidShowNotification });
  }

  override viewWillDisappear(animated: boolean) {
    super.viewWillDisappear(animated);
    if (this.isEditing) this.setEditing(false, animated);
  }

  // MARK: - Setup

  private configureNavigationItem() {
    this.selectButton = new UIBarButtonItem({ title: 'Select', primaryAction: new UIAction({ handler: () => {
      this.setEditing(true, true);
    } }) });
    this.filterButton = IssueFilterMenu.makeButton({ store: this.store, current: () => this.filter, onChange: (filter) => {
      this.setFilter(filter);
    } });
    // Tap: quick add. Long-press: New Issue with Details….
    this.addButton = new UIBarButtonItem({ primaryAction: new UIAction({ image: 'plus', handler: () => {
      this.startQuickAdd();
    } }), menu: new UIMenu({ children: [
      new UIAction({ title: 'New Issue with Details…', image: 'square.and.pencil', handler: () => {
        this.presentEditor({ draft: new IssueDraft() });
      } }),
    ] }) });
    this.addButton.accessibilityLabel = 'New Issue';
    this.updateNavigationItems();
  }

  private updateNavigationItems() {
    if (this.isEditing) {
      this.navigationItem.rightBarButtonItems = [this.doneButton];
      this.navigationItem.leftBarButtonItem = this.selectAllButton;
      this.navigationItem.hidesBackButton = true;
    } else {
      // Visual order left to right: Select, filter, plus.
      this.navigationItem.rightBarButtonItems = [this.addButton, this.filterButton, this.selectButton];
      this.navigationItem.leftBarButtonItem = null;
      this.navigationItem.hidesBackButton = false;
    }
  }

  private configureCollectionView() {
    this.collectionView = new UICollectionView({ collectionViewLayout: this.makeLayout() });
    this.collectionView.backgroundColor = UIColor.systemBackground;
    this.collectionView.delegate = this;
    this.collectionView.dragDelegate = this;
    this.collectionView.dropDelegate = this;
    this.collectionView.dragInteractionEnabled = true;
    this.collectionView.allowsMultipleSelectionDuringEditing = true;
    this.collectionView.translatesAutoresizingMaskIntoConstraints = false;
    this.view.addSubview(this.collectionView);
    // The quick-add row is never hidden by the keyboard.
    NSLayoutConstraint.activate([
      this.collectionView.topAnchor.constraint({ equalTo: this.view.topAnchor }),
      this.collectionView.leadingAnchor.constraint({ equalTo: this.view.leadingAnchor }),
      this.collectionView.trailingAnchor.constraint({ equalTo: this.view.trailingAnchor }),
      this.collectionView.bottomAnchor.constraint({ equalTo: this.view.keyboardLayoutGuide.topAnchor }),
    ]);
  }

  private makeLayout(): UICollectionViewCompositionalLayout {
    return new UICollectionViewCompositionalLayout((_sectionIndex, environment) => {
      const configuration = new UICollectionLayoutListConfiguration('plain');
      configuration.showsSeparators = true;
      configuration.footerMode = 'supplementary';
      configuration.leadingSwipeActionsConfigurationProvider = (indexPath) => this.leadingSwipeActions(indexPath);
      configuration.trailingSwipeActionsConfigurationProvider = (indexPath) => this.trailingSwipeActions(indexPath);
      return NSCollectionLayoutSection.list(configuration, environment);
    });
  }

  private configureDataSource() {
    const issueRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, UUID>((cell, _indexPath, issueID) => {
      const issue = this.store.issue(issueID);
      if (!issue) return;
      IssueRow.configure(cell, { issue, context: 'backlog', store: this.store });
      cell.accessibilityCustomActions = IssueMenu.accessibilityActions(issue, { store: this.store, undoManager: this.undoManager,
        includesMove: true, edit: () => {
          this.presentEditor({ issueID });
        } }).concat([
        // The twin of a reorder drag (§6 row 30).
        new UIAccessibilityCustomAction('Move Up', () => {
          this.move(issueID, { by: -1 });
          return true;
        }),
        new UIAccessibilityCustomAction('Move Down', () => {
          this.move(issueID, { by: 1 });
          return true;
        }),
      ]);
    });
    const quickAddRegistration = new UICollectionView.CellRegistration<QuickAddCell, Item>((cell) => {
      cell.textField.delegate = this;
      cell.accessories = [UICellAccessory.detail({ displayed: 'always', actionHandler: () => {
        this.openEditorFromQuickAdd(cell.textField.text ?? '');
      } })];
    }, QuickAddCell);
    this.dataSource = new UICollectionViewDiffableDataSource<Section, Item>(this.collectionView, (collectionView, indexPath, item) => {
      const { case: name, id } = Item.match(item);
      switch (name) {
        case 'issue':
          return collectionView.dequeueConfiguredReusableCell(issueRegistration, indexPath, id);
        case 'quickAdd':
          return collectionView.dequeueConfiguredReusableCell(quickAddRegistration, indexPath, item);
      }
    });

    const footerRegistration = new UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
      UICollectionView.elementKindSectionFooter,
      (footer) => {
        this.configureFooter(footer);
      });
    this.dataSource.supplementaryViewProvider = (collectionView, _kind, indexPath) =>
      collectionView.dequeueConfiguredReusableSupplementary(footerRegistration, indexPath);

    this.dataSource.reorderingHandlers.canReorderItem = (item) => item !== 'quickAdd';
    this.dataSource.reorderingHandlers.didReorder = (transaction) => {
      const ordered = transaction.finalSnapshot.itemIdentifiers.flatMap((item): UUID[] => {
        const { case: name, id } = Item.match(item);
        return name === 'issue' ? [id] : [];
      });
      for (const change of transaction.difference.insertions) {
        if (change.kind !== 'insert') continue;
        const { case: name, id } = Item.match(change.element);
        const index = ordered.indexOf(id);
        if (name !== 'issue' || index < 0) continue;
        // Neighbours come from the visible rows only (§2.8).
        const previous = index > 0 ? ordered[index - 1] : null;
        const next = index + 1 < ordered.length ? ordered[index + 1] : null;
        this.store.moveIssues([id], { after: previous, before: next, actionName: 'Reorder', undoManager: this.undoManager });
      }
    };
  }

  /** "6 issues · 2 in progress". */
  private configureFooter(footer: UICollectionViewListCell) {
    const issues = this.visibleIssues;
    const inProgress = issues.filter((issue) => issue.status === IssueStatus.inProgress).length;
    const content = UIListContentConfiguration.footer();
    content.text = `${issues.length} ${issues.length === 1 ? 'issue' : 'issues'} · ${inProgress} in progress`;
    content.textProperties.alignment = 'center';
    footer.contentConfiguration = content;
    footer.isHidden = issues.length === 0;
  }

  /** Open issues (To Do and In Progress) by rank, through the filter. */
  private get visibleIssues(): Issue[] {
    return this.store.issues(this.projectID).filter((issue) => issue.status.isOpen && this.filter.matches(issue));
  }

  applySnapshot(animatingDifferences: boolean) {
    const snapshot = new NSDiffableDataSourceSnapshot<Section, Item>();
    snapshot.appendSections(['main']);
    snapshot.appendItems(this.visibleIssues.map((issue) => Item.issue(issue.id)));
    if (this.isQuickAdding) {
      snapshot.appendItems(['quickAdd']);
    }
    const existing = new Set(this.dataSource.snapshot().itemIdentifiers);
    snapshot.reconfigureItems(snapshot.itemIdentifiers.filter((item) => item !== 'quickAdd' && existing.has(item)));
    this.dataSource.apply(snapshot, animatingDifferences);
    const footer = this.collectionView.visibleSupplementaryViews(UICollectionView.elementKindSectionFooter)[0] as UICollectionViewListCell | undefined;
    if (footer) {
      this.configureFooter(footer);
    }
    this.updateSelectionState();
    this.setNeedsUpdateContentUnavailableConfiguration();
  }

  private storeDidChange(_notification: NSNotification) {
    this.applySnapshot(this.view.window !== null);
  }

  private setFilter(filter: IssueFilter) {
    this.filter = filter;
    filter.save(BacklogViewController.filterKey(this.projectID));
    IssueFilterMenu.update(this.filterButton, { filter });
    this.applySnapshot(true);
  }

  // MARK: - Empty state

  override updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState) {
    if (this.visibleIssues.length > 0 || this.isQuickAdding) {
      this.contentUnavailableConfiguration = null;
      return;
    }
    const configuration = UIContentUnavailableConfiguration.empty();
    const button = UIButton.Configuration.filled();
    if (this.filter.isActive && this.store.issues(this.projectID).some((issue) => issue.status.isOpen)) {
      configuration.image = 'line.3.horizontal.decrease.circle';
      configuration.text = 'No Matching Issues';
      configuration.secondaryText = 'No issues match the current filters.';
      button.title = 'Clear Filters';
      configuration.buttonProperties.primaryAction = new UIAction({ handler: () => { this.setFilter(new IssueFilter()); } });
    } else {
      configuration.image = 'checkmark.circle';
      configuration.text = 'Backlog Is Clear';
      configuration.secondaryText = 'Issues that aren’t done show up here, in rank order.';
      button.title = 'New Issue';
      configuration.buttonProperties.primaryAction = new UIAction({ handler: () => { this.startQuickAdd(); } });
    }
    configuration.button = button;
    this.contentUnavailableConfiguration = configuration;
  }

  // MARK: - Editing (multi-select)

  override setEditing(editing: boolean, animated: boolean) {
    if (editing) this.endQuickAdd();
    super.setEditing(editing, animated);
    this.collectionView.isEditing = editing;
    this.updateNavigationItems();
    this.navigationController?.setToolbarHidden(!editing, animated);
    // In compact the tab bar hides while the toolbar shows (Photos and Files pattern).
    if (this.traitCollection.horizontalSizeClass === 'compact' || !editing) {
      this.tabBarController?.setTabBarHidden(editing, animated);
    }
    this.updateSelectionState();
  }

  private get selectedIssueIDs(): UUID[] {
    return [...this.collectionView.indexPathsForSelectedItems].sort((a, b) => a.section - b.section || a.item - b.item).flatMap((indexPath): UUID[] => {
      const item = this.dataSource.itemIdentifier(indexPath);
      if (item === null) return [];
      const { case: name, id } = Item.match(item);
      return name === 'issue' ? [id] : [];
    });
  }

  /**
   * The toolbar: Move ▸ · Priority ▸ · Assignee ▸ · Delete, disabled until something is selected.
   * The navigation title reads "3 Selected" while editing.
   */
  private updateSelectionState() {
    if (!this.isEditing) {
      this.title = 'Backlog';
      return;
    }
    const ids = this.selectedIssueIDs;
    this.title = ids.length === 0 ? 'Select Issues' : `${ids.length} Selected`;
    this.selectAllButton.title = ids.length > 0 && ids.length === this.visibleIssues.length ? 'Deselect All' : 'Select All';
    const enabled = ids.length > 0;
    const move = new UIBarButtonItem({ title: 'Move', menu: new UIMenu({ children: IssueStatus.allCases.map((status) =>
      new UIAction({ title: status.title, image: status.symbolName, handler: () => {
        this.store.updateIssues(this.selectedIssueIDs, { actionName: 'Change Status', undoManager: this.undoManager }, (issue) => { issue.status = status; });
      } })) }) });
    const priority = new UIBarButtonItem({ title: 'Priority', menu: new UIMenu({ children: IssuePriority.allCases.map((priority) =>
      new UIAction({ title: priority.title, image: priority.symbolName, handler: () => {
        this.store.updateIssues(this.selectedIssueIDs, { actionName: 'Change Priority', undoManager: this.undoManager }, (issue) => { issue.priority = priority; });
      } })) }) });
    const assignee = new UIBarButtonItem({ title: 'Assignee', menu: new UIMenu({ children: [
      new UIAction({ title: 'Unassigned', handler: () => { this.assignSelected(null); } }),
      ...this.store.people.map((person) => new UIAction({ title: person.name, handler: () => { this.assignSelected(person.id); } })),
    ] }) });
    const remove = new UIBarButtonItem({ systemItem: 'trash', primaryAction: new UIAction({ handler: () => {
      this.store.deleteIssues(this.selectedIssueIDs, { undoManager: this.undoManager });
    } }) });
    for (const item of [move, priority, assignee, remove]) item.isEnabled = enabled;
    this.toolbarItems = [move, UIBarButtonItem.flexibleSpace(), priority, UIBarButtonItem.flexibleSpace(), assignee, UIBarButtonItem.flexibleSpace(), remove];
  }

  private assignSelected(personID: UUID | null) {
    this.store.updateIssues(this.selectedIssueIDs, { actionName: 'Change Assignee', undoManager: this.undoManager }, (issue) => { issue.assigneeId = personID; });
  }

  private toggleSelectAll() {
    const issueIndexPaths = this.dataSource.snapshot().itemIdentifiers.flatMap((item): IndexPath[] => {
      if (Item.match(item).case !== 'issue') return [];
      const indexPath = this.dataSource.indexPath(item);
      return indexPath ? [indexPath] : [];
    });
    const allSelected = this.selectedIssueIDs.length === issueIndexPaths.length;
    for (const indexPath of issueIndexPaths) {
      if (allSelected) {
        this.collectionView.deselectItem(indexPath, { animated: false });
      } else {
        this.collectionView.selectItem(indexPath, { animated: false, scrollPosition: [] });
      }
    }
    this.updateSelectionState();
  }

  // MARK: - Quick add

  private startQuickAdd() {
    if (this.isEditing) return;
    if (!this.isQuickAdding) {
      this.isQuickAdding = true;
      this.applySnapshot(true);
    }
    const indexPath = this.dataSource.indexPath('quickAdd');
    if (indexPath) {
      this.collectionView.scrollToItem(indexPath, { at: 'bottom', animated: true });
      setTimeout(() => {
        const cell = this.collectionView.cellForItemAt(indexPath);
        (cell instanceof QuickAddCell ? cell : null)?.textField.becomeFirstResponder();
      });
    }
  }

  /** Keeps the quick-add row in view once the keyboard has shrunk the list. */
  private scrollToQuickAdd(animated: boolean) {
    const indexPath = this.isQuickAdding ? this.dataSource.indexPath('quickAdd') : null;
    if (!indexPath) return;
    this.collectionView.layoutIfNeeded();
    this.collectionView.scrollToItem(indexPath, { at: 'bottom', animated });
  }

  private keyboardDidShow(_notification: NSNotification) {
    this.scrollToQuickAdd(true);
  }

  private endQuickAdd() {
    if (!this.isQuickAdding) return;
    this.isQuickAdding = false;
    this.applySnapshot(true);
  }

  /** Creates a To Do Task per non-empty line at the bottom of the backlog (rank `max + 1024`). */
  private createIssues(text: string) {
    for (const line of text.split(newlines)) {
      const draft = new IssueDraft({ type: IssueType.task, title: line, status: IssueStatus.todo });
      if (!draft.isValid) continue;
      const id = this.store.createIssue({ in: this.projectID, draft, undoManager: this.undoManager });
      const issue = id === null ? null : this.store.issue(id);
      if (issue) {
        UIAccessibility.post('announcement', `${this.store.key(issue)} created`);
      }
    }
  }

  private openEditorFromQuickAdd(title: string) {
    const draft = new IssueDraft({ type: IssueType.task, title, status: IssueStatus.todo });
    const indexPath = this.dataSource.indexPath('quickAdd');
    const cell = indexPath ? this.collectionView.cellForItemAt(indexPath) : null;
    if (cell instanceof QuickAddCell) cell.textField.text = '';
    this.endQuickAdd();
    this.presentEditor({ draft });
  }

  /**
   * Return with text creates the issue and leaves the cursor in a fresh quick-add row.
   * Return with no text ends quick add.
   */
  textFieldShouldReturn(textField: UITextField): boolean {
    const text = textField.text ?? '';
    if (trimmingWhitespaces(text).length === 0) {
      textField.resignFirstResponder();
    } else {
      textField.text = '';
      this.createIssues(text);
      this.scrollToQuickAdd(true);
    }
    return false;
  }

  /** Tapping elsewhere ends quick add; leftover text is committed first. */
  textFieldDidEndEditing(textField: UITextField) {
    const text = textField.text ?? '';
    textField.text = '';
    this.createIssues(text);
    this.endQuickAdd();
  }

  /** Pasting several lines creates one issue per line. */
  shouldChangeCharactersIn(textField: UITextField, range: NSRange, string: string): boolean {
    const text = textField.text;
    if (!newlines.test(string) || range.location + range.length > text.length) {
      return true;
    }
    const combined = text.slice(0, range.location) + string + text.slice(range.location + range.length);
    textField.text = '';
    this.createIssues(combined);
    return false;
  }

  // MARK: - Actions

  /** Swift's two overloads, `presentEditor(draft:)` and `presentEditor(issueID:)`, told apart by their label. */
  private presentEditor(options: { draft: IssueDraft } | { issueID: UUID }) {
    if ('draft' in options) {
      SheetPresentation.present(new IssueEditorViewController({ projectID: this.projectID, draft: options.draft }), { from: this });
    } else {
      SheetPresentation.present(new IssueEditorViewController({ projectID: this.projectID, issueID: options.issueID }), { from: this });
    }
  }

  private issueID(indexPath: IndexPath): UUID | null {
    const item = this.dataSource.itemIdentifier(indexPath);
    if (item === null) return null;
    const { case: name, id } = Item.match(item);
    return name === 'issue' ? id : null;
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
    return IssueSwipeActions.trailing(issue, { undoManager: this.undoManager, store: this.store, includesTop: true });
  }

  // MARK: - UICollectionViewDelegate

  shouldSelectItemAt(_collectionView: UICollectionView, indexPath: IndexPath): boolean {
    return this.isEditing && this.issueID(indexPath) !== null;
  }

  didSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath) {
    this.updateSelectionState();
  }

  didDeselectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath) {
    this.updateSelectionState();
  }

  canPerformPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath): boolean {
    return !this.isEditing && this.issueID(indexPath) !== null;
  }

  performPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath) {
    const id = this.isEditing ? null : this.issueID(indexPath);
    if (id === null) return;
    void this.navigationController?.pushViewController(new IssueDetailViewController(id), true);
  }

  /** A two-finger pan down the rows starts multi-select. */
  shouldBeginMultipleSelectionInteractionAt(_collectionView: UICollectionView, indexPath: IndexPath): boolean {
    return this.issueID(indexPath) !== null;
  }

  didBeginMultipleSelectionInteractionAt(_collectionView: UICollectionView, _indexPath: IndexPath) {
    this.setEditing(true, true);
  }

  contextMenuConfigurationForItemsAt(_collectionView: UICollectionView, indexPaths: IndexPath[], _point: { x: number; y: number } | null): UIContextMenuConfiguration | null {
    const id = indexPaths.length === 1 ? this.issueID(indexPaths[0]) : null;
    if (id === null) return null;
    return new UIContextMenuConfiguration({ identifier: id, previewProvider: () => new IssuePreviewViewController(id), actionProvider: () => {
      const issue = this.store.issue(id);
      if (!issue) return null;
      return IssueMenu.make(issue, { store: this.store, undoManager: this.undoManager, includesMove: true, handlers: {
        open: () => { void this.navigationController?.pushViewController(new IssueDetailViewController(id), true); },
        edit: () => { this.presentEditor({ issueID: id }); },
        managePeople: () => { void this.navigationController?.pushViewController(new PeopleViewController(), true); },
      } });
    } });
  }

  /** Tapping the preview pushes Issue Detail once the menu has gone. */
  willPerformPreviewActionForMenuWith(_collectionView: UICollectionView, configuration: UIContextMenuConfiguration, animator: UIContextMenuInteractionCommitAnimator) {
    const id = configuration.identifier;
    if (!id) return;
    animator.addCompletion(() => {
      void this.navigationController?.pushViewController(new IssueDetailViewController(id), true);
    });
  }

  // MARK: - Drag to reorder (applied by the data source's reorderingHandlers)

  itemsForBeginning(_collectionView: UICollectionView, _session: UIDragSession, indexPath: IndexPath): UIDragItem[] {
    const id = this.issueID(indexPath);
    const issue = id === null ? null : this.store.issue(id);
    if (!issue) return [];
    const item = new UIDragItem(new NSItemProvider(`${this.store.key(issue)} ${issue.title}`));
    item.localObject = id;
    return [item];
  }

  dropSessionDidUpdate(_collectionView: UICollectionView, session: UIDragSession, _destinationIndexPath: IndexPath | null): UICollectionViewDropProposal {
    // Only in-app moves: §0 defers dragging in from other apps.
    if (session.localDragSession === null) return new UICollectionViewDropProposal('forbidden');
    return new UICollectionViewDropProposal('move', 'insertAtDestinationIndexPath');
  }

  performDrop(_collectionView: UICollectionView, _coordinator: UICollectionViewDropCoordinator) {
    // Local moves are applied by the data source through reorderingHandlers.
  }

  // MARK: - Keyboard (iPad)

  override get keyCommands(): UIKeyCommand[] {
    const commands = [
      new UIKeyCommand({ title: 'New Issue', action: () => this.newIssueCommand(), input: 'n', modifierFlags: ['command'] }),
    ];
    if (this.isEditing) {
      commands.push(new UIKeyCommand({ title: 'Select All', action: () => this.selectAllCommand(), input: 'a', modifierFlags: ['command'] }));
    } else if (this.focusedIssueID !== null) {
      commands.push(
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

  private editCommand() { if (this.focusedIssueID !== null) this.presentEditor({ issueID: this.focusedIssueID }); }

  private newIssueCommand() { this.presentEditor({ draft: new IssueDraft() }); }
  private selectAllCommand() { this.toggleSelectAll(); }

  /** Moves the focused issue one visible row up or down (§4.8 ⌥⌘↑ / ⌥⌘↓). */
  private moveFocused(offset: number) {
    if (this.focusedIssueID !== null) this.move(this.focusedIssueID, { by: offset });
  }

  /** One visible row up or down, announced as "MOB-4 moved to position 2 of 9". */
  private move(id: UUID, options: { by: number }) {
    const offset = options.by;
    const ids = this.visibleIssues.map((issue) => issue.id);
    const index = ids.indexOf(id);
    if (index < 0 || index + offset < 0 || index + offset >= ids.length) return;
    ids.splice(index, 1);
    ids.splice(index + offset, 0, id);
    const newIndex = index + offset;
    this.store.moveIssues([id], { after: newIndex > 0 ? ids[newIndex - 1] : null, before: newIndex + 1 < ids.length ? ids[newIndex + 1] : null,
      actionName: 'Reorder', undoManager: this.undoManager });
    const issue = this.store.issue(id);
    if (issue) {
      UIAccessibility.post('announcement',
        `${this.store.key(issue)} moved to position ${newIndex + 1} of ${ids.length}`);
    }
  }

  private moveUpCommand() { this.moveFocused(-1); }
  private moveDownCommand() { this.moveFocused(1); }
  private moveToTopCommand() { if (this.focusedIssueID !== null) IssueMenu.moveToTop(this.focusedIssueID, { store: this.store, undoManager: this.undoManager }); }
  private moveToBottomCommand() { if (this.focusedIssueID !== null) IssueMenu.moveToBottom(this.focusedIssueID, { store: this.store, undoManager: this.undoManager }); }

  private statusCommand(command: UIKeyCommand) {
    const id = this.focusedIssueID;
    const issue = id === null ? null : this.store.issue(id);
    const index = /^\d+$/.test(command.input) ? Number(command.input) : null;
    if (id === null || !issue || index === null) return;
    const status = IssueStatus.allCases[index - 1];
    this.store.setStatus(status, { forIssue: id, undoManager: this.undoManager });
    IssueMenu.announceMove(issue, { to: status, store: this.store });
  }

  private deleteCommand() {
    if (this.focusedIssueID !== null) this.store.deleteIssue(this.focusedIssueID, { undoManager: this.undoManager });
  }
}
define('projects-backlog-view-controller', BacklogViewController);
