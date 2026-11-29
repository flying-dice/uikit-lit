import {
  Calendar, NSCollectionLayoutSection, NSDiffableDataSourceSnapshot, NSLayoutConstraint, UIAccessibility, UIAction, UIAlertAction,
  UIAlertController, UIBarButtonItem, UICellAccessory, UICollectionLayoutListConfiguration, UICollectionView,
  UICollectionViewCompositionalLayout, UICollectionViewDiffableDataSource, UIColor, UIKeyCommand, UIListContentConfiguration, UIMenu,
  UISwitch, UIViewController, UserDefaults, define,
  type IndexPath, type NSRange, type UIAdaptivePresentationControllerDelegate, type UICollectionViewDelegate,
  type UICollectionViewListCell, type UIDatePicker, type UIMenuElement, type UIPresentationController, type UITextField,
  type UITextFieldDelegate, type UITextView, type UITextViewDelegate,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { DateOnly } from '../../Model/DateOnly.js';
import { IssueDraft } from '../../Model/IssueDraft.js';
import { IssuePriority } from '../../Model/IssuePriority.js';
import { IssueStatus } from '../../Model/IssueStatus.js';
import { IssueType } from '../../Model/IssueType.js';
import { Store } from '../../Store/Store.js';
import { DateText } from '../../Shared/DateText.js';
import { InsertIssueLinkMenu } from '../../Shared/InsertIssueLinkMenu.js';
import { IssueMenu } from '../../Shared/IssueMenu.js';
import { KeyCommands } from '../../Shared/KeyCommands.js';
import { ProjectTile } from '../../Shared/ProjectTile.js';
import { TextFieldCell } from '../../Shared/TextFieldCell.js';
import { LabelsPickerViewController } from '../LabelsPicker/LabelsPickerViewController.js';
import { DatePickerCell } from './DatePickerCell.js';
import { SegmentedControlCell } from './SegmentedControlCell.js';
import { TextViewCell } from './TextViewCell.js';
import { AppClock } from '../../App/AppClock.js';

/** Swift's `enum Section { case project, main, description, details }`. */
type Section = 'project' | 'main' | 'description' | 'details';

/**
 * Swift's `enum Item { case project, title, typeSegments, typePopUp, description, statusSegments, statusPopUp, priority,
 * assignee, labels, dueDate, dueDatePicker }`.
 */
type Item =
  | 'project'
  | 'title'
  | 'typeSegments' | 'typePopUp'
  | 'description'
  | 'statusSegments' | 'statusPopUp'
  | 'priority' | 'assignee' | 'labels' | 'dueDate' | 'dueDatePicker';

/**
 * Create an issue, or edit every field of one (§4.11). An editor sheet (§4.1.5). Add creates
 * the issue at the bottom of the backlog; Done saves every change as one "Edit Issue" step.
 *
 * §0 defers the formatting bar: the description is plain markdown editing.
 */
export class IssueEditorViewController extends UIViewController
  implements UICollectionViewDelegate, UITextFieldDelegate, UITextViewDelegate, UIAdaptivePresentationControllerDelegate {
  private readonly store = Store.shared;
  #projectID: UUID;
  get projectID(): UUID { return this.#projectID; }
  readonly issueID: UUID | null;
  /** Opened outside a project (the global ⌘N): a Project row picks where the issue goes. */
  private readonly choosesProject: boolean;
  private static readonly lastProjectKey = 'issueEditor.lastProject';
  /** `#focus`: an element's `focus` is `HTMLElement.focus()`. */
  readonly #focus: IssueEditorViewController.Focus | null;
  private readonly initialDraft: IssueDraft;
  private draft: IssueDraft;

  private collectionView!: UICollectionView;
  private dataSource!: UICollectionViewDiffableDataSource<Section, Item>;
  private saveButton!: UIBarButtonItem;

  /**
   * @param options.projectID where a new issue goes. `null` (create only) shows the Project row, which
   *   defaults to the last project used (§4.11).
   * @param options.issueID the issue to edit, or `null` to create one in `projectID`.
   * @param options.draft initial fields for a new issue (title from quick add, status from a board column).
   */
  constructor(options: { projectID: UUID | null; issueID?: UUID | null; draft?: IssueDraft | null; focus?: IssueEditorViewController.Focus | null }) {
    super();
    const active = Store.shared.activeProjects;
    const lastUsed = UserDefaults.standard.string(IssueEditorViewController.lastProjectKey);
    this.choosesProject = options.projectID === null && (options.issueID ?? null) === null;
    this.#projectID = options.projectID ?? active.find((project) => project.id === lastUsed)?.id ?? active[0]?.id ?? crypto.randomUUID();
    this.issueID = options.issueID ?? null;
    const issue = this.issueID !== null ? Store.shared.issue(this.issueID) : null;
    const initial = issue ? new IssueDraft({ issue }) : options.draft ?? new IssueDraft();
    this.initialDraft = initial;
    this.draft = initial.copy();
    this.#focus = options.focus ?? (this.issueID === null ? 'title' : null);
  }

  private get isCreating(): boolean { return this.issueID === null; }

  override viewDidLoad() {
    super.viewDidLoad();
    const issue = this.issueID !== null ? this.store.issue(this.issueID) : null;
    if (issue) {
      this.title = `Edit ${this.store.key(issue)}`;
    } else {
      this.title = 'New Issue';
    }
    this.navigationItem.largeTitleDisplayMode = 'never';
    this.view.backgroundColor = UIColor.systemGroupedBackground;
    this.configureNavigationItem();
    this.configureCollectionView();
    this.configureDataSource();
    this.applySnapshot(false);
    if (this.navigationController) this.navigationController.presentationController.delegate = this;
    this.updateSaveState();
    this.registerForTraitChanges(['preferredContentSizeCategory'], (self) => {
      self.applySnapshot(false);
    });
  }

  override viewDidAppear(animated: boolean) {
    super.viewDidAppear(animated);
    switch (this.#focus) {
      case 'title': this.textFieldCell()?.textField.becomeFirstResponder(); break;
      case 'description': this.textViewCell()?.textView.becomeFirstResponder(); break;
      case null: break;
    }
  }

  override viewWillAppear(animated: boolean) {
    super.viewWillAppear(animated);
    // Back from the Labels Picker pushed inside this sheet.
    if (this.dataSource) {
      this.reconfigure(['labels']);
    }
  }

  // MARK: - Setup

  private configureNavigationItem() {
    this.navigationItem.leftBarButtonItem = new UIBarButtonItem({ systemItem: 'cancel', primaryAction: new UIAction({ handler: () => {
      this.cancel();
    } }) });
    this.saveButton = new UIBarButtonItem({ title: this.isCreating ? 'Add' : 'Done', primaryAction: new UIAction({ handler: () => {
      this.save();
    } }) });
    this.saveButton.itemStyle = 'done';
    this.navigationItem.rightBarButtonItem = this.saveButton;
  }

  private configureCollectionView() {
    this.collectionView = new UICollectionView({ collectionViewLayout: this.makeLayout() });
    this.collectionView.backgroundColor = UIColor.systemGroupedBackground;
    this.collectionView.selfSizingInvalidation = 'enabledIncludingConstraints';
    this.collectionView.delegate = this;
    this.collectionView.translatesAutoresizingMaskIntoConstraints = false;
    this.view.addSubview(this.collectionView);
    NSLayoutConstraint.activate([
      this.collectionView.topAnchor.constraint({ equalTo: this.view.topAnchor }),
      this.collectionView.leadingAnchor.constraint({ equalTo: this.view.leadingAnchor }),
      this.collectionView.trailingAnchor.constraint({ equalTo: this.view.trailingAnchor }),
      this.collectionView.bottomAnchor.constraint({ equalTo: this.view.keyboardLayoutGuide.topAnchor }),
    ]);
  }

  private makeLayout(): UICollectionViewCompositionalLayout {
    return new UICollectionViewCompositionalLayout((sectionIndex, environment) => {
      const section = this.dataSource?.sectionIdentifier(sectionIndex) ?? null;
      const configuration = new UICollectionLayoutListConfiguration('insetGrouped');
      configuration.headerMode = section === 'main' || section === 'project' ? 'none' : 'supplementary';
      configuration.footerMode = section === 'description' || (section === 'details' && !this.isCreating) ? 'supplementary' : 'none';
      const layoutSection = NSCollectionLayoutSection.list(configuration, environment);
      layoutSection.contentInsetsReference = 'readableContent';
      return layoutSection;
    });
  }

  private configureDataSource() {
    const titleRegistration = new UICollectionView.CellRegistration<TextFieldCell, Item>((cell) => {
      const textField = cell.textField;
      textField.placeholder = 'Title';
      textField.accessibilityLabel = 'Title';
      textField.text = this.draft.title;
      textField.autocapitalizationType = 'sentences';
      textField.returnKeyType = 'next';
      textField.delegate = this;
      textField.removeTarget(null, { action: null, for: 'allEvents' });
      textField.addTarget(this, { action: this.titleChanged, for: 'editingChanged' });
    }, TextFieldCell);

    const segmentsRegistration = new UICollectionView.CellRegistration<SegmentedControlCell, Item>((cell, _indexPath, item) => {
      if (item === 'typeSegments') {
        const index = IssueType.allCases.indexOf(this.draft.type);
        cell.configure(IssueType.allCases.map((type) =>
          new UIAction({ title: type.title, handler: () => { this.setType(type); } }),
        ), { selectedIndex: index >= 0 ? index : 0 });
        cell.segmentedControl.accessibilityLabel = 'Type';
      } else {
        const index = IssueStatus.allCases.indexOf(this.draft.status);
        cell.configure(IssueStatus.allCases.map((status) =>
          new UIAction({ title: status.title, handler: () => { this.setStatus(status); } }),
        ), { selectedIndex: index >= 0 ? index : 0 });
        cell.segmentedControl.accessibilityLabel = 'Status';
      }
    }, SegmentedControlCell);

    const descriptionRegistration = new UICollectionView.CellRegistration<TextViewCell, Item>((cell) => {
      cell.textView.text = this.draft.descriptionMarkdown;
      cell.textView.delegate = this;
      cell.textView.accessibilityLabel = 'Description';
      cell.placeholderLabel.text = 'Add a description';
      cell.updatePlaceholder();
    }, TextViewCell);

    const rowRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, Item>((cell, _indexPath, item) => {
      this.configureRow(cell, item);
    });

    const datePickerRegistration = new UICollectionView.CellRegistration<DatePickerCell, Item>((cell) => {
      const picker = cell.datePicker;
      picker.date = (this.draft.dueDate !== null ? DateOnly.date(this.draft.dueDate) : null) ?? AppClock.now;
      picker.removeTarget(null, { action: null, for: 'allEvents' });
      picker.addTarget(this, { action: this.dueDatePicked, for: 'valueChanged' });
    }, DatePickerCell);

    this.dataSource = new UICollectionViewDiffableDataSource<Section, Item>(this.collectionView, (collectionView, indexPath, item) => {
      switch (item) {
        case 'title':
          return collectionView.dequeueConfiguredReusableCell(titleRegistration, indexPath, item);
        case 'typeSegments': case 'statusSegments':
          return collectionView.dequeueConfiguredReusableCell(segmentsRegistration, indexPath, item);
        case 'description':
          return collectionView.dequeueConfiguredReusableCell(descriptionRegistration, indexPath, item);
        case 'dueDatePicker':
          return collectionView.dequeueConfiguredReusableCell(datePickerRegistration, indexPath, item);
        default:
          return collectionView.dequeueConfiguredReusableCell(rowRegistration, indexPath, item);
      }
    });

    const headerRegistration = new UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
      UICollectionView.elementKindSectionHeader,
      (header, _kind, indexPath) => {
        const content = UIListContentConfiguration.header();
        content.text = this.dataSource.sectionIdentifier(indexPath.section) === 'description' ? 'Description' : 'Details';
        header.contentConfiguration = content;
        header.accessibilityTraits = ['header'];
      });
    const footerRegistration = new UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
      UICollectionView.elementKindSectionFooter,
      (footer, _kind, indexPath) => {
        const content = UIListContentConfiguration.footer();
        if (this.dataSource.sectionIdentifier(indexPath.section) === 'description') {
          const project = this.store.project(this.projectID);
          const key = project ? `${project.key}-4` : 'MOB-4';
          content.text = `Markdown supported: **bold**, _italic_, \`code\`, lists, links. Type an issue key like ${key} to link it.`;
        } else {
          const issue = this.issueID !== null ? this.store.issue(this.issueID) : null;
          if (issue) content.text = DateText.issueFooter(issue, { includesCompleted: false });
        }
        footer.contentConfiguration = content;
      });
    this.dataSource.supplementaryViewProvider = (collectionView, kind, indexPath) => {
      if (kind === UICollectionView.elementKindSectionHeader) {
        return collectionView.dequeueConfiguredReusableSupplementary(headerRegistration, indexPath);
      }
      return collectionView.dequeueConfiguredReusableSupplementary(footerRegistration, indexPath);
    };
  }

  private configureRow(cell: UICollectionViewListCell, item: Item) {
    const content = UIListContentConfiguration.valueCell();
    let accessories: UICellAccessory[] = [];
    switch (item) {
      case 'project':
        content.text = 'Project';
        content.secondaryText = this.store.project(this.projectID)?.name ?? null;
        accessories = [UICellAccessory.popUpMenu(new UIMenu({ options: ['singleSelection'], children: this.store.activeProjects.map((project) =>
          new UIAction({ title: project.name, image: ProjectTile.image(project.symbolName, project.color, 22),
            state: project.id === this.projectID ? 'on' : 'off', handler: () => {
              this.#projectID = project.id;
              this.reconfigure(['project']);
            } }),
        ) }))];
        break;
      case 'typePopUp':
        content.text = 'Type';
        content.secondaryText = this.draft.type.title;
        accessories = [UICellAccessory.popUpMenu(new UIMenu({ options: ['singleSelection'], children: IssueType.allCases.map((type) =>
          new UIAction({ title: type.title, state: this.draft.type === type ? 'on' : 'off', handler: () => { this.setType(type); } }),
        ) }))];
        break;
      case 'statusPopUp':
        content.text = 'Status';
        content.secondaryText = this.draft.status.title;
        accessories = [UICellAccessory.popUpMenu(new UIMenu({ options: ['singleSelection'], children: IssueStatus.allCases.map((status) =>
          new UIAction({ title: status.title, state: this.draft.status === status ? 'on' : 'off', handler: () => { this.setStatus(status); } }),
        ) }))];
        break;
      case 'priority':
        content.text = 'Priority';
        content.secondaryText = this.draft.priority.title;
        accessories = [UICellAccessory.popUpMenu(new UIMenu({ options: ['singleSelection'], children: IssuePriority.allCases.map((priority) =>
          new UIAction({ title: priority.title, state: this.draft.priority === priority ? 'on' : 'off', handler: () => {
            this.draft.priority = priority;
            this.draftDidChange();
            this.reconfigure(['priority']);
          } }),
        ) }))];
        break;
      case 'assignee':
        content.text = 'Assignee';
        content.secondaryText = (this.draft.assigneeId !== null ? this.store.person(this.draft.assigneeId) : null)?.name ?? 'Unassigned';
        accessories = [UICellAccessory.popUpMenu(new UIMenu({ options: ['singleSelection'], children: IssueMenu.assigneeActions(this.draft.assigneeId, { onSelect: (personID) => {
          this.draft.assigneeId = personID;
          this.draftDidChange();
          this.reconfigure(['assignee']);
        }, store: this.store }) }))];
        break;
      case 'labels': {
        content.text = 'Labels';
        const names = this.draft.labelIds.flatMap((id) => this.store.label(id) ?? []).map((label) => label.displayName).sort();
        content.secondaryText = names.length === 0 ? 'None' : names.join(' ');
        accessories = [UICellAccessory.disclosureIndicator()];
        break;
      }
      case 'dueDate': {
        content.text = 'Due Date';
        const due = this.draft.dueDate !== null ? DateOnly.date(this.draft.dueDate) : null;
        if (due) {
          // .formatted(date: .abbreviated, time: .omitted)
          content.secondaryText = due.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
        }
        const toggle = new UISwitch();
        toggle.isOn = this.draft.dueDate !== null;
        toggle.accessibilityLabel = 'Due Date';
        toggle.addAction(new UIAction({ handler: () => {
          this.setHasDueDate(toggle.isOn);
        } }), { for: 'valueChanged' });
        accessories = [UICellAccessory.customView(toggle, { placement: 'trailing' })];
        break;
      }
      default:
        break;
    }
    cell.contentConfiguration = content;
    cell.accessories = accessories;
  }

  applySnapshot(animatingDifferences: boolean) {
    const isAccessibilitySize = this.traitCollection.isAccessibilityCategory;
    const snapshot = new NSDiffableDataSourceSnapshot<Section, Item>();
    if (this.choosesProject) {
      snapshot.appendSections(['project']);
      snapshot.appendItems(['project'], 'project');
    }
    snapshot.appendSections(['main', 'description', 'details']);
    // Segmented controls can't wrap, so accessibility sizes use pop-up rows instead.
    snapshot.appendItems(['title', isAccessibilitySize ? 'typePopUp' : 'typeSegments'], 'main');
    snapshot.appendItems(['description'], 'description');
    const details: Item[] = [isAccessibilitySize ? 'statusPopUp' : 'statusSegments', 'priority', 'assignee', 'labels', 'dueDate'];
    if (this.draft.dueDate !== null) details.push('dueDatePicker');
    snapshot.appendItems(details, 'details');
    this.dataSource.apply(snapshot, animatingDifferences);
  }

  private reconfigure(items: Item[]) {
    const snapshot = this.dataSource.snapshot();
    snapshot.reconfigureItems(items.filter((item) => snapshot.indexOfItem(item) !== null));
    this.dataSource.apply(snapshot, false);
  }

  private textFieldCell(): TextFieldCell | null {
    const indexPath = this.dataSource.indexPath('title');
    const cell = indexPath ? this.collectionView.cellForItemAt(indexPath) : null;
    return cell instanceof TextFieldCell ? cell : null;
  }

  private textViewCell(): TextViewCell | null {
    const indexPath = this.dataSource.indexPath('description');
    const cell = indexPath ? this.collectionView.cellForItemAt(indexPath) : null;
    return cell instanceof TextViewCell ? cell : null;
  }

  // MARK: - Draft

  private get isDirty(): boolean { return !this.draft.isEqual(this.initialDraft); }

  private updateSaveState() {
    this.saveButton.isEnabled = this.draft.isValid;
    this.isModalInPresentation = this.isDirty;
  }

  private draftDidChange() {
    this.updateSaveState();
  }

  private setType(type: IssueType) {
    this.draft.type = type;
    this.draftDidChange();
    this.reconfigure(['typePopUp']);
  }

  private setStatus(status: IssueStatus) {
    this.draft.status = status;
    this.draftDidChange();
    this.reconfigure(['statusPopUp']);
  }

  /** Turning the switch on inserts an inline date picker row, defaulting to tomorrow. */
  private setHasDueDate(hasDueDate: boolean) {
    if (hasDueDate) {
      const tomorrow = Calendar.current.date({ byAdding: 'day', value: 1, to: AppClock.now }) ?? AppClock.now;
      this.draft.dueDate = DateOnly.string(tomorrow);
    } else {
      this.draft.dueDate = null;
    }
    this.draftDidChange();
    const snapshot = this.dataSource.snapshot();
    if (hasDueDate && snapshot.indexOfItem('dueDatePicker') === null) {
      snapshot.insertItems(['dueDatePicker'], { afterItem: 'dueDate' });
    } else if (!hasDueDate) {
      snapshot.deleteItems(['dueDatePicker']);
    }
    snapshot.reconfigureItems(['dueDate']);
    this.dataSource.apply(snapshot, true);
  }

  private dueDatePicked(picker: UIDatePicker) {
    this.draft.dueDate = DateOnly.string(picker.date);
    this.draftDidChange();
    this.reconfigure(['dueDate']);
  }

  private titleChanged(textField: UITextField) {
    this.draft.title = [...(textField.text ?? '')].slice(0, IssueDraft.titleLimit).join('');
    this.draftDidChange();
  }

  /** Newlines are stripped on paste (titles are single line). */
  shouldChangeCharactersIn(textField: UITextField, range: NSRange, string: string): boolean {
    const newlines = /[\n\u000B\u000C\r\u0085\u2028\u2029]/;
    if (!newlines.test(string)) return true;
    const cleaned = string.split(newlines).join(' ');
    const text = textField.text;
    if (range.location + range.length <= text.length) {
      textField.text = text.slice(0, range.location) + cleaned + text.slice(range.location + range.length);
      this.titleChanged(textField);
    }
    return false;
  }

  /** Return in Title moves to Description. */
  textFieldShouldReturn(_textField: UITextField): boolean {
    this.textViewCell()?.textView.becomeFirstResponder();
    return false;
  }

  textViewDidChange(textView: UITextView) {
    this.draft.descriptionMarkdown = [...textView.text].slice(0, IssueDraft.descriptionLimit).join('');
    this.textViewCell()?.updatePlaceholder();
    this.draftDidChange();
  }

  /** The edit menu gains Insert Issue Link ▸ (§4.11). */
  editMenuForTextIn(textView: UITextView, range: NSRange, suggestedActions: UIMenuElement[]): UIMenu | null {
    return new UIMenu({ children: [...suggestedActions, InsertIssueLinkMenu.menu(textView, { range, store: this.store })] });
  }

  // MARK: - UICollectionViewDelegate

  shouldSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return false;
  }

  canPerformPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath): boolean {
    return this.dataSource.itemIdentifier(indexPath) === 'labels';
  }

  /** Labels › pushes the Labels Picker inside this sheet's navigation controller. */
  performPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath) {
    if (this.dataSource.itemIdentifier(indexPath) !== 'labels') return;
    const picker = new LabelsPickerViewController({ selectedLabelIDs: this.draft.labelIds, showsDoneButton: false, onChange: (ids) => {
      this.draft.labelIds = ids;
      this.draftDidChange();
    } });
    void this.navigationController?.pushViewController(picker, true);
  }

  // MARK: - Actions

  private save() {
    if (!this.draft.isValid) return;
    const undoManager = this.presentingViewController?.undoManager ?? null;
    if (this.issueID !== null) {
      this.store.updateIssue(this.issueID, { with: this.draft, undoManager });
    } else {
      const id = this.store.createIssue({ in: this.projectID, draft: this.draft, undoManager });
      const issue = id !== null ? this.store.issue(id) : null;
      if (issue) {
        if (this.choosesProject) {
          UserDefaults.standard.set(this.projectID, { forKey: IssueEditorViewController.lastProjectKey });
        }
        UIAccessibility.post('announcement', `${this.store.key(issue)} created`);
      }
    }
    void this.dismiss(true);
  }

  private cancel() {
    if (this.isDirty) {
      this.confirmDiscard();
    } else {
      void this.dismiss(true);
    }
  }

  private confirmDiscard() {
    const sheet = new UIAlertController({ title: null, message: null, preferredStyle: 'actionSheet' });
    sheet.addAction(new UIAlertAction({ title: 'Discard Changes', style: 'destructive', handler: () => {
      void this.dismiss(true);
    } }));
    sheet.addAction(new UIAlertAction({ title: 'Keep Editing', style: 'cancel' }));
    sheet.popoverPresentationController.sourceItem = this.navigationItem.leftBarButtonItem;
    void this.present(sheet, true);
  }

  // MARK: - UIAdaptivePresentationControllerDelegate

  presentationControllerDidAttemptToDismiss(_presentationController: UIPresentationController) {
    this.confirmDiscard();
  }

  // MARK: - Keyboard

  override get keyCommands(): UIKeyCommand[] {
    return [
      new UIKeyCommand({ title: this.isCreating ? 'Add' : 'Done', action: () => this.saveCommand(), input: '\r', modifierFlags: ['command'] }),
      KeyCommands.escape({ title: 'Cancel', action: () => this.cancelCommand() }),
    ];
  }

  private saveCommand() { this.save(); }
  private cancelCommand() { this.cancel(); }
}

export declare namespace IssueEditorViewController {
  /** Which field gets the cursor when the sheet appears. */
  type Focus = 'title' | 'description';
}
define('projects-issue-editor-view-controller', IssueEditorViewController);
