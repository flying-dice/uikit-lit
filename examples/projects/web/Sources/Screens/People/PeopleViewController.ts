import {
  NSCollectionLayoutSection, NSDiffableDataSourceSnapshot, NotificationCenter, UIAction, UIAlertAction, UIAlertController, UIBarButtonItem,
  UIButton, UICollectionLayoutListConfiguration, UICollectionView, UICollectionViewCompositionalLayout, UICollectionViewDiffableDataSource,
  UIColor, UIContentUnavailableConfiguration, UIContextualAction, UIListContentConfiguration, UISwipeActionsConfiguration, UIViewController,
  define, type IndexPath, type NSNotification, type UICollectionViewDelegate, type UICollectionViewListCell,
  type UIContentUnavailableConfigurationState,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { Person } from '../../Model/Person.js';
import { Store } from '../../Store/Store.js';
import { InitialsAvatar } from '../../Shared/InitialsAvatar.js';
import { TextInputAlert } from '../../Shared/TextInputAlert.js';

type Section = 'main';

/** The local list of names used for assignees (§4.7.1). Pushed from Settings. */
export class PeopleViewController extends UIViewController implements UICollectionViewDelegate {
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
    this.title = 'People';
    this.navigationItem.largeTitleDisplayMode = 'automatic';
    const addButton = new UIBarButtonItem({ systemItem: 'add', primaryAction: new UIAction({ handler: () => {
      this.addPerson();
    } }) });
    addButton.accessibilityLabel = 'Add Person';
    this.navigationItem.rightBarButtonItem = addButton;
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
      configuration.trailingSwipeActionsConfigurationProvider = (indexPath) => this.trailingSwipeActions(indexPath);
      const section = NSCollectionLayoutSection.list(configuration, environment);
      section.contentInsetsReference = 'readableContent';
      return section;
    });
  }

  private configureDataSource() {
    const cellRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, UUID>((cell, _indexPath, personID) => {
      const person = this.store.person(personID);
      if (!person) return;
      const content = UIListContentConfiguration.subtitleCell();
      content.image = InitialsAvatar.image(person.initials, InitialsAvatar.scaledSize(cell.traitCollection));
      content.text = person.name;
      const count = this.store.assignedIssueCount(personID);
      content.secondaryText = count === 0 ? 'No assigned issues' : `${count} assigned ${count === 1 ? 'issue' : 'issues'}`;
      content.secondaryTextProperties.color = UIColor.secondaryLabel;
      cell.contentConfiguration = content;
    });
    this.dataSource = new UICollectionViewDiffableDataSource<Section, UUID>(this.collectionView, (collectionView, indexPath, personID) =>
      collectionView.dequeueConfiguredReusableCell(cellRegistration, indexPath, personID));
  }

  applySnapshot(animatingDifferences: boolean) {
    const snapshot = new NSDiffableDataSourceSnapshot<Section, UUID>();
    const people = this.store.people;
    if (people.length) {
      snapshot.appendSections(['main']);
      snapshot.appendItems(people.map((p) => p.id));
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
    if (this.store.document.people.length) {
      this.contentUnavailableConfiguration = null;
      return;
    }
    const configuration = UIContentUnavailableConfiguration.empty();
    configuration.image = 'person.2';
    configuration.text = 'No People';
    configuration.secondaryText = 'Add people so you can assign issues to them.';
    const button = UIButton.Configuration.filled();
    button.title = 'Add Person';
    configuration.button = button;
    configuration.buttonProperties.primaryAction = new UIAction({ handler: () => {
      this.addPerson();
    } });
    this.contentUnavailableConfiguration = configuration;
  }

  // MARK: - Actions

  private addPerson() {
    const alert = TextInputAlert.make({
      title: 'Add Person', placeholder: 'Name', actionTitle: 'Add',
      isValid: (name) => name.length > 0 && name.length <= Person.nameLimit,
      handler: (name) => {
        this.store.addPerson({ named: name, undoManager: this.undoManager });
      },
    });
    void this.present(alert, true);
  }

  private rename(personID: UUID) {
    const person = this.store.person(personID);
    if (!person) return;
    const alert = TextInputAlert.make({
      title: 'Rename', placeholder: 'Name', text: person.name, actionTitle: 'Save',
      isValid: (name) => name.length > 0 && name.length <= Person.nameLimit,
      handler: (name) => {
        this.store.renamePerson(personID, { to: name, undoManager: this.undoManager });
      },
    });
    void this.present(alert, true);
  }

  /** If the person has assignments, confirm first. Undoable either way. */
  private delete(personID: UUID, options: { sourceView: HTMLElement | null; completion: (actionPerformed: boolean) => void }) {
    const { sourceView, completion } = options;
    const person = this.store.person(personID);
    if (!person) return completion(false);
    const count = this.store.assignedIssueCount(personID);
    if (count === 0) {
      this.store.deletePerson(personID, { undoManager: this.undoManager });
      return completion(true);
    }
    const sheet = new UIAlertController({
      title: `Delete ${person.name}?`,
      message: `${count} ${count === 1 ? 'issue' : 'issues'} will become unassigned.`,
      preferredStyle: 'actionSheet',
    });
    sheet.addAction(new UIAlertAction({ title: 'Delete', style: 'destructive', handler: () => {
      this.store.deletePerson(personID, { undoManager: this.undoManager });
      completion(true);
    } }));
    sheet.addAction(new UIAlertAction({ title: 'Cancel', style: 'cancel', handler: () => completion(false) }));
    sheet.popoverPresentationController.sourceView = sourceView;
    void this.present(sheet, true);
  }

  private trailingSwipeActions(indexPath: IndexPath): UISwipeActionsConfiguration | null {
    const personID = this.dataSource.itemIdentifier(indexPath);
    if (personID === null) return null;
    const remove = new UIContextualAction('destructive', 'Delete', (_action, view, completion) => {
      this.delete(personID, { sourceView: view, completion });
    });
    remove.image = 'trash';
    return new UISwipeActionsConfiguration([remove]);
  }

  // MARK: - UICollectionViewDelegate

  shouldSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return false;
  }

  performPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath) {
    const personID = this.dataSource.itemIdentifier(indexPath);
    if (personID === null) return;
    this.rename(personID);
  }
}
define('projects-people-view-controller', PeopleViewController);
