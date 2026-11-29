import {
  NSCollectionLayoutDecorationItem, NSCollectionLayoutDimension, NSCollectionLayoutGroup, NSCollectionLayoutItem, NSCollectionLayoutSection,
  NSCollectionLayoutSize, NSDiffableDataSourceSnapshot, IndexPath, UIAction, UIAlertAction, UIAlertController, UIBarButtonItem,
  UICollectionLayoutListConfiguration, UICollectionView, UICollectionViewCompositionalLayout, UICollectionViewDiffableDataSource, UIColor,
  UIImageSymbolConfiguration, UIKeyCommand, UIListContentConfiguration, UIViewController, define,
  type NSCollectionLayoutEnvironment, type UIAdaptivePresentationControllerDelegate, type UICollectionViewDelegate,
  type UICollectionViewListCell, type UIPresentationController, type UITextField, type UITextFieldDelegate,
} from 'uikit-lit';
import { isEqual, type UUID } from '../../Model/StoreDocument.js';
import { Project } from '../../Model/Project.js';
import { ProjectColor } from '../../Model/ProjectColor.js';
import { ProjectSymbol } from '../../Model/ProjectSymbol.js';
import { Store } from '../../Store/Store.js';
import { ProjectTile } from '../../Shared/ProjectTile.js';
import { KeyCommands } from '../../Shared/KeyCommands.js';
import { GroupedBackgroundView } from './GroupedBackgroundView.js';
import { ProjectPreviewCell } from './ProjectPreviewCell.js';
import { SymbolGridCell } from './SymbolGridCell.js';
import { TextFieldCell } from '../../Shared/TextFieldCell.js';

type Section = 'preview' | 'details' | 'color' | 'icon' | 'actions';

/**
 * Swift's `enum Item { case preview, name, key, summary, color(ProjectColor), icon(String), archive }`, with the
 * associated values encoded into string identifiers (diffable identifiers are primitives here).
 */
type Item = 'preview' | 'name' | 'key' | 'summary' | `color:${string}` | `icon:${string}` | 'archive';
const Item = {
  color: (color: ProjectColor): Item => `color:${color.rawValue}`,
  icon: (symbolName: string): Item => `icon:${symbolName}`,
  /** The case name and its associated value (`case .color(let color)`). */
  match(item: Item): { case: string; value: string } {
    const [name, value = ''] = item.split(/:(.*)/);
    return { case: name, value };
  },
};

/** The editable fields. Dirty = differs from the initial values. */
interface Draft {
  name: string;
  key: string;
  summary: string;
  color: ProjectColor;
  symbolName: string;
}

/**
 * Create or edit a project's name, key, summary, colour and icon, and archive it (§4.4).
 * Presented as an editor sheet (§4.1.5) inside a `UINavigationController`.
 */
export class ProjectEditorViewController extends UIViewController
  implements UICollectionViewDelegate, UITextFieldDelegate, UIAdaptivePresentationControllerDelegate {
  private readonly store = Store.shared;
  private readonly projectID: UUID | null;
  private readonly initialDraft: Draft;
  private draft: Draft;
  /** While creating, the key follows the name until the user touches Key. */
  private keyWasEdited: boolean;

  private collectionView!: UICollectionView;
  private dataSource!: UICollectionViewDiffableDataSource<Section, Item>;
  private saveButton!: UIBarButtonItem;

  constructor(projectID: UUID | null) {
    super();
    this.projectID = projectID;
    let draft: Draft = { name: '', key: '', summary: '', color: ProjectColor.blue, symbolName: 'iphone' };
    const project = projectID ? Store.shared.project(projectID) : null;
    if (project) {
      draft = { name: project.name, key: project.key, summary: project.summary, color: project.color, symbolName: project.symbolName };
    }
    this.initialDraft = draft;
    this.draft = { ...draft };
    this.keyWasEdited = projectID !== null;
  }

  private get isCreating(): boolean { return this.projectID === null; }

  override viewDidLoad() {
    super.viewDidLoad();
    this.title = this.isCreating ? 'New Project' : 'Edit Project';
    this.navigationItem.largeTitleDisplayMode = 'never';
    this.configureNavigationItem();
    this.configureCollectionView();
    this.configureDataSource();
    this.applySnapshot(false);
    if (this.navigationController) this.navigationController.presentationController.delegate = this;
    this.updateSaveState();
  }

  override viewDidAppear(animated: boolean) {
    super.viewDidAppear(animated);
    const cell = this.isCreating ? this.cell('name') : null;
    if (cell) {
      cell.textField.becomeFirstResponder();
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
    const layout = this.makeLayout();
    layout.register(GroupedBackgroundView, GroupedBackgroundView.elementKind);
    this.collectionView = new UICollectionView({ collectionViewLayout: layout });
    this.collectionView.backgroundColor = UIColor.systemGroupedBackground;
    this.collectionView.delegate = this;
    this.view.addSubview(this.collectionView);
  }

  private makeLayout(): UICollectionViewCompositionalLayout {
    return new UICollectionViewCompositionalLayout((sectionIndex, environment) => {
      const section = this.dataSource?.sectionIdentifier(sectionIndex) ?? null;
      switch (section) {
        case 'preview': {
          const size = new NSCollectionLayoutSize(NSCollectionLayoutDimension.fractionalWidth(1), NSCollectionLayoutDimension.estimated(140));
          const group = NSCollectionLayoutGroup.vertical(size, [new NSCollectionLayoutItem(size)]);
          const layoutSection = new NSCollectionLayoutSection(group);
          layoutSection.contentInsetsReference = 'readableContent';
          layoutSection.contentInsets = { top: 8, leading: 0, bottom: 0, trailing: 0 };
          return layoutSection;
        }
        case 'details': case 'actions': {
          const configuration = new UICollectionLayoutListConfiguration('insetGrouped');
          configuration.footerMode = section === 'details' ? 'supplementary' : 'none';
          const layoutSection = NSCollectionLayoutSection.list(configuration, environment);
          layoutSection.contentInsetsReference = 'readableContent';
          return layoutSection;
        }
        case 'color': case 'icon':
          return this.makeGridSection(environment);
        default:
          return null;
      }
    });
  }

  /**
   * 6 columns (4 at accessibility sizes), items at least 44 × 44 pt, on a grouped-style background.
   * The background lines up with the inset-grouped cards by taking the horizontal insets an
   * inset-grouped list section computes for the same environment.
   */
  private makeGridSection(environment: NSCollectionLayoutEnvironment): NSCollectionLayoutSection {
    const columns = environment.traitCollection.isAccessibilityCategory ? 4 : 6;
    const item = new NSCollectionLayoutItem(new NSCollectionLayoutSize(
      NSCollectionLayoutDimension.fractionalWidth(1 / columns), NSCollectionLayoutDimension.fractionalHeight(1)));
    const group = NSCollectionLayoutGroup.horizontalRepeating(
      new NSCollectionLayoutSize(NSCollectionLayoutDimension.fractionalWidth(1), NSCollectionLayoutDimension.absolute(52)),
      item, columns);
    const section = new NSCollectionLayoutSection(group);
    const listInsets = NSCollectionLayoutSection.list(new UICollectionLayoutListConfiguration('insetGrouped'), environment).contentInsets;
    section.contentInsetsReference = 'readableContent';
    section.contentInsets = { top: 35 + 8, leading: listInsets.leading + 8, bottom: 8, trailing: listInsets.trailing + 8 };
    const background = NSCollectionLayoutDecorationItem.background(GroupedBackgroundView.elementKind);
    background.contentInsets = { top: 35, leading: listInsets.leading, bottom: 0, trailing: listInsets.trailing };
    section.decorationItems = [background];
    return section;
  }

  private configureDataSource() {
    const previewRegistration = new UICollectionView.CellRegistration<ProjectPreviewCell, Item>((cell) => {
      cell.tileView.image = ProjectTile.image(this.draft.symbolName, this.draft.color, ProjectTile.editorSize);
      const name = this.draft.name.trim();
      cell.nameLabel.text = name ? name : 'New Project';
      cell.nameLabel.textColor = name ? UIColor.label : UIColor.tertiaryLabel;
    }, ProjectPreviewCell);

    const textFieldRegistration = new UICollectionView.CellRegistration<TextFieldCell, Item>((cell, _indexPath, item) => {
      this.configureTextField(cell, item);
    }, TextFieldCell);

    const gridRegistration = new UICollectionView.CellRegistration<SymbolGridCell, Item>((cell, _indexPath, item) => {
      const { case: name, value } = Item.match(item);
      switch (name) {
        case 'color': {
          const color = ProjectColor.fromRawValue(value) ?? ProjectColor.blue;
          const isSelected = color === this.draft.color;
          cell.configure('circle.fill', {
            symbolConfiguration: UIImageSymbolConfiguration.withPointSize(30),
            tintColor: color.uiColor,
            backingSymbolName: isSelected ? 'circle' : null,
            backingTintColor: UIColor.label,
            accessibilityLabel: color.title,
            isSelected,
          });
          break;
        }
        case 'icon': {
          const isSelected = value === this.draft.symbolName;
          cell.configure(value, {
            symbolConfiguration: UIImageSymbolConfiguration.withTextStyle('title3'),
            tintColor: isSelected ? this.draft.color.uiColor : UIColor.secondaryLabel,
            backingSymbolName: isSelected ? 'circle.fill' : null,
            backingTintColor: UIColor.tertiarySystemFill,
            accessibilityLabel: value.replaceAll('.', ' '),
            isSelected,
          });
          break;
        }
        default:
          break;
      }
    }, SymbolGridCell);

    const actionRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, Item>((cell) => {
      const content = UIListContentConfiguration.cell();
      content.text = 'Archive Project';
      content.textProperties.color = UIColor.tintColor;
      cell.contentConfiguration = content;
      cell.accessibilityTraits = ['button'];
    });

    this.dataSource = new UICollectionViewDiffableDataSource<Section, Item>(this.collectionView, (collectionView, indexPath, item) => {
      switch (Item.match(item).case) {
        case 'preview':
          return collectionView.dequeueConfiguredReusableCell(previewRegistration, indexPath, item);
        case 'name': case 'key': case 'summary':
          return collectionView.dequeueConfiguredReusableCell(textFieldRegistration, indexPath, item);
        case 'color': case 'icon':
          return collectionView.dequeueConfiguredReusableCell(gridRegistration, indexPath, item);
        default:
          return collectionView.dequeueConfiguredReusableCell(actionRegistration, indexPath, item);
      }
    });

    const footerRegistration = new UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
      UICollectionView.elementKindSectionFooter,
      (footer) => {
        this.configureKeyFooter(footer);
      });
    this.dataSource.supplementaryViewProvider = (collectionView, _kind, indexPath) =>
      collectionView.dequeueConfiguredReusableSupplementary(footerRegistration, indexPath);
  }

  private configureTextField(cell: TextFieldCell, item: Item) {
    const textField = cell.textField;
    textField.delegate = this;
    textField.removeTarget(null, { action: null, for: 'allEvents' });
    switch (item) {
      case 'name':
        textField.placeholder = 'Name';
        textField.text = this.draft.name;
        textField.autocapitalizationType = 'words';
        textField.autocorrectionType = 'default';
        textField.returnKeyType = 'next';
        textField.addTarget(this, { action: this.nameChanged, for: 'editingChanged' });
        break;
      case 'key':
        textField.placeholder = 'KEY';
        textField.text = this.draft.key;
        textField.autocapitalizationType = 'allCharacters';
        textField.autocorrectionType = 'no';
        textField.spellCheckingType = 'no';
        textField.returnKeyType = 'next';
        textField.addTarget(this, { action: this.keyChanged, for: 'editingChanged' });
        break;
      case 'summary':
        textField.placeholder = 'Summary (Optional)';
        textField.text = this.draft.summary;
        textField.autocapitalizationType = 'sentences';
        textField.autocorrectionType = 'default';
        textField.returnKeyType = 'done';
        textField.addTarget(this, { action: this.summaryChanged, for: 'editingChanged' });
        break;
      default:
        break;
    }
    textField.accessibilityLabel = textField.placeholder;
  }

  applySnapshot(animatingDifferences: boolean) {
    const snapshot = new NSDiffableDataSourceSnapshot<Section, Item>();
    snapshot.appendSections(['preview', 'details', 'color', 'icon']);
    snapshot.appendItems(['preview'], 'preview');
    snapshot.appendItems(['name', 'key', 'summary'], 'details');
    snapshot.appendItems(ProjectColor.allCases.map(Item.color), 'color');
    snapshot.appendItems(ProjectSymbol.all.map(Item.icon), 'icon');
    if (!this.isCreating) {
      snapshot.appendSections(['actions']);
      snapshot.appendItems(['archive'], 'actions');
    }
    this.dataSource.apply(snapshot, animatingDifferences);
  }

  private reconfigure(items: Item[]) {
    const snapshot = this.dataSource.snapshot();
    snapshot.reconfigureItems(items);
    this.dataSource.apply(snapshot, false);
  }

  private cell(item: Item): TextFieldCell | null {
    const indexPath = this.dataSource.indexPath(item);
    const cell = indexPath ? this.collectionView.cellForItemAt(indexPath) : null;
    return cell instanceof TextFieldCell ? cell : null;
  }

  // MARK: - Validation

  private get trimmedName(): string { return this.draft.name.trim(); }

  private get keyError(): string | null {
    if (!Project.isValidKey(this.draft.key)) {
      return 'Use 2–5 letters or digits, starting with a letter.';
    }
    const other = this.store.projectUsingKey(this.draft.key, { excluding: this.projectID });
    if (other) {
      return `${this.draft.key} is already used by ${other.name}.`;
    }
    return null;
  }

  private get isValid(): boolean {
    return this.trimmedName.length > 0 && [...this.trimmedName].length <= Project.nameLimit && this.keyError === null;
  }

  private get isDirty(): boolean { return !isEqual(this.draft, this.initialDraft); }

  private updateSaveState() {
    this.saveButton.isEnabled = this.isValid;
    this.isModalInPresentation = this.isDirty;
  }

  private configureKeyFooter(footer: UICollectionViewListCell) {
    const content = UIListContentConfiguration.footer();
    const error = this.keyError;
    if ((this.draft.key || this.keyWasEdited) && error) {
      content.text = error;
      content.textProperties.color = UIColor.systemRed;
    } else if (this.projectID && this.draft.key !== this.initialDraft.key) {
      const count = this.store.issues(this.projectID).length;
      content.text = `Changing the key relabels all ${count} ${count === 1 ? 'issue' : 'issues'}.`;
    } else {
      content.text = `Issue IDs look like ${Project.isValidKey(this.draft.key) ? this.draft.key : 'MOB'}-12.`;
    }
    footer.contentConfiguration = content;
  }

  private updateKeyFooter() {
    const indexPath = this.dataSource.indexPath('name');
    if (!indexPath) return;
    const footerIndexPath = new IndexPath(indexPath.section, 0);
    const footer = this.collectionView.supplementaryView(UICollectionView.elementKindSectionFooter, footerIndexPath) as UICollectionViewListCell | null;
    if (footer) {
      this.configureKeyFooter(footer);
    }
  }

  private draftDidChange() {
    this.updateSaveState();
    this.updateKeyFooter();
  }

  // MARK: - Text input

  private nameChanged(textField: UITextField) {
    this.draft.name = [...(textField.text ?? '')].slice(0, Project.nameLimit).join('');
    const items: Item[] = ['preview'];
    if (this.isCreating && !this.keyWasEdited) {
      this.draft.key = Project.suggestedKey(this.draft.name);
      items.push('key');
    }
    this.reconfigure(items);
    this.draftDidChange();
  }

  private keyChanged(textField: UITextField) {
    const key = [...(textField.text ?? '').toUpperCase()].filter((ch) => /[\p{L}\p{N}]/u.test(ch)).slice(0, 5).join('');
    if (textField.text !== key) textField.text = key;
    this.keyWasEdited = true;
    this.draft.key = key;
    this.draftDidChange();
  }

  private summaryChanged(textField: UITextField) {
    this.draft.summary = [...(textField.text ?? '')].slice(0, Project.summaryLimit).join('');
    this.draftDidChange();
  }

  textFieldShouldReturn(textField: UITextField): boolean {
    if (textField === this.cell('name')?.textField) {
      this.cell('key')?.textField.becomeFirstResponder();
    } else if (textField === this.cell('key')?.textField) {
      this.cell('summary')?.textField.becomeFirstResponder();
    } else {
      textField.resignFirstResponder();
    }
    return false;
  }

  // MARK: - UICollectionViewDelegate

  shouldSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return false;
  }

  canPerformPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath): boolean {
    const item = this.dataSource.itemIdentifier(indexPath);
    if (item === null) return false;
    switch (Item.match(item).case) {
      case 'color': case 'icon': case 'archive': return true;
      default: return false;
    }
  }

  performPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath) {
    const item = this.dataSource.itemIdentifier(indexPath);
    if (item === null) return;
    const { case: name, value } = Item.match(item);
    switch (name) {
      case 'color': {
        const color = ProjectColor.fromRawValue(value);
        if (!color || color === this.draft.color) return;
        this.draft.color = color;
        this.reconfigure(['preview', ...ProjectColor.allCases.map(Item.color), Item.icon(this.draft.symbolName)]);
        this.draftDidChange();
        break;
      }
      case 'icon': {
        if (value === this.draft.symbolName) return;
        const previous = this.draft.symbolName;
        this.draft.symbolName = value;
        this.reconfigure(['preview', Item.icon(previous), Item.icon(value)]);
        this.draftDidChange();
        break;
      }
      case 'archive':
        this.archive();
        break;
      default:
        break;
    }
  }

  // MARK: - Actions

  private save() {
    if (!this.isValid) return;
    const undoManager = this.presentingViewController?.undoManager ?? null;
    const summary = this.draft.summary.trim();
    const fields = { name: this.trimmedName, key: this.draft.key, summary, symbolName: this.draft.symbolName, color: this.draft.color, undoManager };
    if (this.projectID) {
      this.store.updateProject(this.projectID, fields);
    } else {
      this.store.createProject(fields);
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

  /** Dismisses the sheet, archives with undo; the root then selects another tab (§3.6). */
  private archive() {
    const projectID = this.projectID;
    if (!projectID) return;
    const undoManager = this.presentingViewController?.undoManager ?? null;
    const store = this.store;
    void this.dismiss(true).then(() => {
      store.archiveProject(projectID, { undoManager });
    });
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
define('projects-project-editor-view-controller', ProjectEditorViewController);
