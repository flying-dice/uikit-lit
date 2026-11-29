import {
  Calendar, IndexPath, NSCollectionLayoutSection, NSDiffableDataSourceSnapshot, NSDirectionalEdgeInsetsZero, NotificationCenter, UIAccessibility,
  UIAction, UIAlertAction, UIAlertController, UIBarButtonItem, UIButton, UICellAccessory, UICollectionLayoutListConfiguration, UICollectionView,
  UICollectionViewCompositionalLayout, UICollectionViewDiffableDataSource, UICollectionViewListCell, UIColor, UIDatePicker, UIDeferredMenuElement,
  UIFont, UIFontMetrics, UIImage, UIImageSymbolConfiguration, UIKeyCommand, UIListContentConfiguration, UIMenu, UIViewController, define,
  type NSNotification, type UICollectionViewDelegate, type UITextItem, type UITextItemMenuConfiguration, type UITextView,
  type UITextViewDelegate,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import type { Issue } from '../../Model/Issue.js';
import { IssueStatus } from '../../Model/IssueStatus.js';
import { IssuePriority } from '../../Model/IssuePriority.js';
import { DateOnly } from '../../Model/DateOnly.js';
import { Store } from '../../Store/Store.js';
import { StoreChange } from '../../Store/StoreChange.js';
import { DateText } from '../../Shared/DateText.js';
import { InitialsAvatar } from '../../Shared/InitialsAvatar.js';
import { IssueMenu } from '../../Shared/IssueMenu.js';
import { LinkRouter } from '../../Shared/LinkRouter.js';
import { MarkdownRenderer } from '../../Shared/MarkdownRenderer.js';
import { SheetPresentation } from '../../Shared/SheetPresentation.js';
import { IssueEditorViewController } from '../IssueEditor/IssueEditorViewController.js';
import { LabelsPickerViewController } from '../LabelsPicker/LabelsPickerViewController.js';
import { DescriptionTextCell } from './DescriptionTextCell.js';
import { AppClock } from '../../App/AppClock.js';

type Section = 'title' | 'details' | 'description' | 'actions';

type Item =
  | 'title'
  | 'status' | 'priority' | 'type' | 'assignee' | 'labels' | 'dueDate'
  | 'description' | 'addDescription'
  | 'delete';

/**
 * Read an issue and change its fields at once, without going into an editor (§4.10, D11).
 * Pushed in every context (D12). Every pop-up change is one undoable command.
 */
export class IssueDetailViewController extends UIViewController implements UICollectionViewDelegate, UITextViewDelegate {
  private readonly store = Store.shared;
  private collectionView!: UICollectionView;
  private dataSource!: UICollectionViewDiffableDataSource<Section, Item>;

  constructor(readonly issueID: UUID) {
    super();
  }

  private get issue(): Issue | null { return this.store.issue(this.issueID); }

  override viewDidLoad() {
    super.viewDidLoad();
    this.title = this.issue ? this.store.key(this.issue) : '';
    this.navigationItem.largeTitleDisplayMode = 'never';
    this.configureNavigationItem();
    this.configureCollectionView();
    this.configureDataSource();
    this.applySnapshot(false);
    NotificationCenter.default.addObserver(this, { selector: this.storeDidChange, name: Store.didChangeNotification, object: this.store });
  }

  /**
   * `lastViewedAt` is set in `viewDidAppear` (§4.10); it drives Recent.
   * The screen takes first responder when it appears, so its key commands and the root's
   * ⌘Z / shake to undo (§4.1.7) have a responder chain to travel.
   */
  override get canBecomeFirstResponder(): boolean { return true; }

  override viewDidAppear(animated: boolean) {
    super.viewDidAppear(animated);
    this.becomeFirstResponder();
    this.store.markIssueViewed(this.issueID);
  }

  // MARK: - Setup

  private configureNavigationItem() {
    const edit = new UIBarButtonItem({ systemItem: 'edit', primaryAction: new UIAction({ handler: () => {
      this.presentEditor(null);
    } }) });
    const more = new UIBarButtonItem({ image: 'ellipsis.circle', menu: new UIMenu({ children: [
      UIDeferredMenuElement.uncached((completion) => {
        const issue = this.issue;
        if (!issue) return completion([]);
        completion([
          new UIMenu({ options: ['displayInline'], children: IssueMenu.copyActions(issue, { store: this.store }) }),
          new UIMenu({ options: ['displayInline'], children: [
            IssueMenu.deleteAction(issue, { store: this.store, undoManager: this.undoManager, handler: () => {
              this.confirmDelete((this.navigationItem.rightBarButtonItems as UIBarButtonItem[])[0] ?? null, { sourceView: null });
            } }),
          ] }),
        ]);
      }),
    ] }) });
    more.accessibilityLabel = 'More';
    // Visual order left to right: Edit, More.
    this.navigationItem.rightBarButtonItems = [more, edit];
  }

  private configureCollectionView() {
    this.collectionView = new UICollectionView({ collectionViewLayout: this.makeLayout() });
    this.collectionView.backgroundColor = UIColor.systemGroupedBackground;
    this.collectionView.selfSizingInvalidation = 'enabledIncludingConstraints';
    this.collectionView.delegate = this;
    this.view.addSubview(this.collectionView);
  }

  private makeLayout(): UICollectionViewCompositionalLayout {
    return new UICollectionViewCompositionalLayout((sectionIndex, environment) => {
      const section = this.dataSource?.sectionIdentifier(sectionIndex) ?? null;
      const configuration = new UICollectionLayoutListConfiguration('insetGrouped');
      configuration.headerMode = section === 'details' || section === 'description' ? 'supplementary' : 'none';
      configuration.footerMode = section === 'description' ? 'supplementary' : 'none';
      const layoutSection = NSCollectionLayoutSection.list(configuration, environment);
      layoutSection.contentInsetsReference = 'readableContent';
      return layoutSection;
    });
  }

  private configureDataSource() {
    const rowRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, Item>((cell, _indexPath, item) => {
      this.configureRow(cell, { item });
    });
    const descriptionRegistration = new UICollectionView.CellRegistration<DescriptionTextCell, Item>((cell) => {
      const issue = this.issue;
      if (!issue) return;
      const store = this.store;
      cell.textView.attributedText = MarkdownRenderer.render(issue.descriptionMarkdown, {
        traitCollection: cell.traitCollection, linksIssueKey: (key) => store.issueWithKey(key) !== null,
      });
      cell.textView.delegate = this;
    }, DescriptionTextCell);
    this.dataSource = new UICollectionViewDiffableDataSource<Section, Item>(this.collectionView, (collectionView, indexPath, item) => {
      if (item === 'description') {
        return collectionView.dequeueConfiguredReusableCell(descriptionRegistration, indexPath, item);
      }
      return collectionView.dequeueConfiguredReusableCell(rowRegistration, indexPath, item);
    });

    const headerRegistration = new UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
      UICollectionView.elementKindSectionHeader,
      (header, _kind, indexPath) => {
        const content = UIListContentConfiguration.header();
        content.text = this.dataSource.sectionIdentifier(indexPath.section) === 'details' ? 'Details' : 'Description';
        header.contentConfiguration = content;
        header.accessibilityTraits = ['header'];
      });
    const footerRegistration = new UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
      UICollectionView.elementKindSectionFooter,
      (footer) => {
        const issue = this.issue;
        if (!issue) return;
        const content = UIListContentConfiguration.footer();
        content.text = DateText.issueFooter(issue, { includesCompleted: true });
        footer.contentConfiguration = content;
      });
    this.dataSource.supplementaryViewProvider = (collectionView, kind, indexPath) => {
      if (kind === UICollectionView.elementKindSectionHeader) {
        return collectionView.dequeueConfiguredReusableSupplementary(headerRegistration, indexPath);
      }
      return collectionView.dequeueConfiguredReusableSupplementary(footerRegistration, indexPath);
    };
  }

  private configureRow(cell: UICollectionViewListCell, options: { item: Item }) {
    const issue = this.issue;
    if (!issue) return;
    let content = UIListContentConfiguration.valueCell();
    content.imageProperties.preferredSymbolConfiguration = UIImageSymbolConfiguration.withTextStyle('body');
    let accessories: UICellAccessory[] = [];
    switch (options.item) {
      case 'title':
        content = UIListContentConfiguration.subtitleCell();
        content.image = UIImage.systemImage(issue.type.symbolName);
        content.imageProperties.tintColor = issue.type.color;
        content.imageProperties.preferredSymbolConfiguration = UIImageSymbolConfiguration.withTextStyle('title3');
        content.text = issue.title;
        content.textProperties.font = new UIFontMetrics('title2').scaledFont(UIFont.systemFont(22, 'semibold'));
        content.textProperties.numberOfLines = 0;
        content.secondaryText = [issue.type.title, this.store.project(issue.projectId)?.name].flatMap((part) => part ?? []).join(' · ');
        content.secondaryTextProperties.color = UIColor.secondaryLabel;
        break;
      case 'status':
        content.image = UIImage.systemImage(issue.status.symbolName);
        content.imageProperties.tintColor = issue.status.color;
        content.text = 'Status';
        content.secondaryText = issue.status.title;
        accessories = [UICellAccessory.popUpMenu(IssueMenu.statusMenu(issue, { store: this.store, undoManager: this.undoManager }))];
        break;
      case 'priority':
        content.image = UIImage.systemImage(issue.priority.symbolName ?? 'minus');
        content.imageProperties.tintColor = issue.priority === IssuePriority.none ? UIColor.secondaryLabel : issue.priority.color;
        content.text = 'Priority';
        content.secondaryText = issue.priority.title;
        accessories = [UICellAccessory.popUpMenu(IssueMenu.priorityMenu(issue, { store: this.store, undoManager: this.undoManager }))];
        break;
      case 'type':
        content.image = UIImage.systemImage(issue.type.symbolName);
        content.imageProperties.tintColor = issue.type.color;
        content.text = 'Type';
        content.secondaryText = issue.type.title;
        accessories = [UICellAccessory.popUpMenu(IssueMenu.typeMenu(issue, { store: this.store, undoManager: this.undoManager }))];
        break;
      case 'assignee': {
        const person = issue.assigneeId ? this.store.person(issue.assigneeId) : null;
        if (person) {
          content.image = InitialsAvatar.image(person.initials, InitialsAvatar.scaledSize(cell.traitCollection));
        } else {
          content.image = UIImage.systemImage('person.crop.circle');
          content.imageProperties.tintColor = UIColor.tertiaryLabel;
        }
        content.text = 'Assignee';
        content.secondaryText = (issue.assigneeId ? this.store.person(issue.assigneeId) : null)?.name ?? 'Unassigned';
        const menu = new UIMenu({ options: ['singleSelection'], children: IssueMenu.assigneeActions(issue.assigneeId, { onSelect: (personID) => {
          this.store.setAssignee(personID, { forIssue: this.issueID, undoManager: this.undoManager });
        }, store: this.store }) });
        accessories = [UICellAccessory.popUpMenu(menu)];
        break;
      }
      case 'labels': {
        content.image = UIImage.systemImage('tag');
        content.text = 'Labels';
        const names = issue.labelIds.flatMap((id) => this.store.label(id) ?? []).map((label) => label.displayName).sort();
        content.secondaryText = names.length === 0 ? 'None' : names.join(' ');
        accessories = [UICellAccessory.disclosureIndicator()];
        break;
      }
      case 'dueDate': {
        const isOverdue = issue.isOverdue();
        content.image = UIImage.systemImage(isOverdue ? 'calendar.badge.exclamationmark' : 'calendar');
        content.imageProperties.tintColor = isOverdue ? UIColor.systemRed : null;
        content.text = 'Due Date';
        accessories = this.dueDateAccessories(issue);
        break;
      }
      case 'addDescription':
        content = UIListContentConfiguration.cell();
        content.text = 'Add Description';
        content.textProperties.color = UIColor.tintColor;
        break;
      case 'delete':
        content = UIListContentConfiguration.cell();
        content.text = 'Delete Issue';
        content.textProperties.color = UIColor.systemRed;
        cell.accessibilityTraits = ['button'];
        break;
      case 'description':
        break;
    }
    cell.contentConfiguration = content;
    cell.accessories = accessories;
  }

  /** No date: an **Add Date** button. With a date: a compact date picker and a remove button. */
  private dueDateAccessories(issue: Issue): UICellAccessory[] {
    const due = issue.dueDate ? DateOnly.date(issue.dueDate) : null;
    if (!due) {
      const configuration = UIButton.Configuration.plain();
      configuration.title = 'Add Date';
      configuration.contentInsets = NSDirectionalEdgeInsetsZero;
      const button = new UIButton({ configuration, primaryAction: new UIAction({ handler: () => {
        const tomorrow = Calendar.current.date({ byAdding: 'day', value: 1, to: AppClock.now }) ?? AppClock.now;
        this.store.setDueDate(DateOnly.string(tomorrow), { forIssue: this.issueID, undoManager: this.undoManager });
      } }) });
      return [UICellAccessory.customView(button, { placement: 'trailing' })];
    }
    const picker = new UIDatePicker();
    picker.datePickerMode = 'date';
    picker.preferredDatePickerStyle = 'compact';
    picker.date = due;
    picker.accessibilityLabel = 'Due Date';
    picker.addAction(new UIAction({ handler: () => {
      this.store.setDueDate(DateOnly.string(picker.date), { forIssue: this.issueID, undoManager: this.undoManager });
    } }), { for: 'valueChanged' });
    const removeConfiguration = UIButton.Configuration.plain();
    removeConfiguration.image = 'xmark.circle.fill';
    removeConfiguration.baseForegroundColor = UIColor.tertiaryLabel;
    removeConfiguration.contentInsets = NSDirectionalEdgeInsetsZero;
    const remove = new UIButton({ configuration: removeConfiguration, primaryAction: new UIAction({ handler: () => {
      this.store.setDueDate(null, { forIssue: this.issueID, undoManager: this.undoManager });
    } }) });
    remove.accessibilityLabel = 'Remove Due Date';
    return [
      UICellAccessory.customView(picker, { placement: 'trailing' }),
      UICellAccessory.customView(remove, { placement: 'trailing' }),
    ];
  }

  applySnapshot(animatingDifferences: boolean) {
    const issue = this.issue;
    if (!issue) return;
    const snapshot = new NSDiffableDataSourceSnapshot<Section, Item>();
    snapshot.appendSections(['title', 'details', 'description', 'actions']);
    snapshot.appendItems(['title'], 'title');
    snapshot.appendItems(['status', 'priority', 'type', 'assignee', 'labels', 'dueDate'], 'details');
    snapshot.appendItems([issue.descriptionMarkdown.length === 0 ? 'addDescription' : 'description'], 'description');
    snapshot.appendItems(['delete'], 'actions');
    const existing = new Set(this.dataSource.snapshot().itemIdentifiers);
    snapshot.reconfigureItems(snapshot.itemIdentifiers.filter((item) => existing.has(item)));
    this.dataSource.apply(snapshot, animatingDifferences);
    // The footer's Updated / Completed text follows the issue.
    const section = snapshot.indexOfSection('description');
    const footer = section === null ? null
      : this.collectionView.supplementaryView(UICollectionView.elementKindSectionFooter, new IndexPath(section, 0));
    if (footer instanceof UICollectionViewListCell) {
      const content = UIListContentConfiguration.footer();
      content.text = DateText.issueFooter(issue, { includesCompleted: true });
      footer.contentConfiguration = content;
    }
  }

  /** If the issue is deleted (from its own menu or elsewhere), the screen pops itself (§3.6). */
  private storeDidChange(notification: NSNotification) {
    const change = notification.userInfo?.[Store.changeKey];
    if (!(change instanceof StoreChange)) return;
    if (this.issue === null) {
      this.removeFromNavigationStack();
      return;
    }
    if (change.issueIDs.has(this.issueID) || change.personIDs.size > 0 || change.labelIDs.size > 0 || change.projectIDs.size > 0) {
      this.title = this.issue ? this.store.key(this.issue) : '';
      this.applySnapshot(this.view.window !== null);
    }
  }

  private removeFromNavigationStack() {
    const navigationController = this.navigationController;
    if (!navigationController || !navigationController.viewControllers.includes(this)) return;
    if (navigationController.topViewController === this) {
      void navigationController.popViewController(true);
    } else {
      navigationController.viewControllers = navigationController.viewControllers.filter((viewController) => viewController !== this);
    }
  }

  // MARK: - Actions

  private presentEditor(focus: IssueEditorViewController.Focus | null) {
    const issue = this.issue;
    if (!issue) return;
    SheetPresentation.present(new IssueEditorViewController({ projectID: issue.projectId, issueID: this.issueID, focus }), { from: this });
  }

  private presentLabelsPicker(cell: HTMLElement | null) {
    const issue = this.issue;
    if (!issue) return;
    const picker = new LabelsPickerViewController({ selectedLabelIDs: issue.labelIds, showsDoneButton: true, onChange: (ids) => {
      this.store.setLabels(ids, { forIssue: this.issueID, undoManager: this.undoManager });
    } });
    SheetPresentation.presentPicker(picker, { from: this, sourceView: cell });
  }

  /** Confirms with an action sheet from the row or button, because the screen goes away. */
  private confirmDelete(sourceItem: UIBarButtonItem | null, options: { sourceView: HTMLElement | null }) {
    const sheet = new UIAlertController({ title: null, message: null, preferredStyle: 'actionSheet' });
    sheet.addAction(new UIAlertAction({ title: 'Delete Issue', style: 'destructive', handler: () => {
      this.store.deleteIssue(this.issueID, { undoManager: this.undoManager });
      UIAccessibility.post('announcement', 'Issue deleted. Shake or press Command-Z to undo.');
    } }));
    sheet.addAction(new UIAlertAction({ title: 'Cancel', style: 'cancel' }));
    if (sourceItem) {
      sheet.popoverPresentationController.sourceItem = sourceItem;
    } else {
      sheet.popoverPresentationController.sourceView = options.sourceView;
    }
    void this.present(sheet, true);
  }

  // MARK: - UICollectionViewDelegate

  shouldSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return false;
  }

  canPerformPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath): boolean {
    switch (this.dataSource.itemIdentifier(indexPath)) {
      case 'title': case 'labels': case 'addDescription': case 'delete': return true;
      default: return false;
    }
  }

  performPrimaryActionForItemAt(collectionView: UICollectionView, indexPath: IndexPath) {
    const cell = collectionView.cellForItem(indexPath);
    switch (this.dataSource.itemIdentifier(indexPath)) {
      case 'title': this.presentEditor('title'); break;
      case 'labels': this.presentLabelsPicker(cell); break;
      case 'addDescription': this.presentEditor('description'); break;
      case 'delete': this.confirmDelete(null, { sourceView: cell }); break;
      default: break;
    }
  }

  // MARK: - UITextViewDelegate (description links)

  /** `projects://issue/…` pushes Issue Detail; http(s) links open in Safari (the default action). */
  primaryActionFor(_textView: UITextView, textItem: UITextItem, defaultAction: UIAction): UIAction | null {
    return LinkRouter.primaryAction(textItem, { defaultAction, store: this.store, navigationController: this.navigationController });
  }

  menuConfigurationFor(_textView: UITextView, textItem: UITextItem, defaultMenu: UIMenu): UITextItemMenuConfiguration | null {
    return LinkRouter.menuConfiguration(textItem, { defaultMenu, store: this.store, navigationController: this.navigationController });
  }

  // MARK: - Keyboard

  override get keyCommands(): UIKeyCommand[] {
    return [
      new UIKeyCommand({ title: 'Edit…', action: () => this.editCommand(), input: 'e', modifierFlags: ['command'] }),
      new UIKeyCommand({ title: 'To Do', action: (command) => this.statusCommand(command), input: '1', modifierFlags: ['alternate', 'command'] }),
      new UIKeyCommand({ title: 'In Progress', action: (command) => this.statusCommand(command), input: '2', modifierFlags: ['alternate', 'command'] }),
      new UIKeyCommand({ title: 'Done', action: (command) => this.statusCommand(command), input: '3', modifierFlags: ['alternate', 'command'] }),
      new UIKeyCommand({ title: 'Delete', action: () => this.deleteCommand(), input: '\u{8}', modifierFlags: ['command'] }),
    ];
  }

  private editCommand() { this.presentEditor(null); }

  private statusCommand(command: UIKeyCommand) {
    const input = command.input;
    const index = Number.parseInt(input, 10);
    const issue = this.issue;
    if (!input || Number.isNaN(index) || !issue) return;
    const status = IssueStatus.allCases[index - 1];
    this.store.setStatus(status, { forIssue: this.issueID, undoManager: this.undoManager });
    IssueMenu.announceMove(issue, { to: status, store: this.store });
  }

  private deleteCommand() {
    this.confirmDelete((this.navigationItem.rightBarButtonItems as UIBarButtonItem[])[0] ?? null, { sourceView: null });
  }
}
define('projects-issue-detail-view-controller', IssueDetailViewController);
