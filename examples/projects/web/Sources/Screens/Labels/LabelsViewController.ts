import {
  NSCollectionLayoutSection, NSDiffableDataSourceSnapshot, NotificationCenter, UIAction, UIBarButtonItem, UICollectionLayoutListConfiguration,
  UICollectionView, UICollectionViewCompositionalLayout, UICollectionViewDiffableDataSource, UIColor, UIContentUnavailableConfiguration,
  UIContextualAction, UIListContentConfiguration, UISwipeActionsConfiguration, UIViewController, define,
  type IndexPath, type NSNotification, type UICollectionViewDelegate, type UICollectionViewListCell,
  type UIContentUnavailableConfigurationState,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { Label } from '../../Model/Label.js';
import { Store } from '../../Store/Store.js';
import { TextInputAlert } from '../../Shared/TextInputAlert.js';

type Section = 'main';

/** Global labels: create, rename and delete (§4.7.2). Pushed from Settings. */
export class LabelsViewController extends UIViewController implements UICollectionViewDelegate {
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
    this.title = 'Labels';
    this.navigationItem.largeTitleDisplayMode = 'automatic';
    const addButton = new UIBarButtonItem({ systemItem: 'add', primaryAction: new UIAction({ handler: () => {
      this.addLabel();
    } }) });
    addButton.accessibilityLabel = 'New Label';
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
    const cellRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, UUID>((cell, _indexPath, labelID) => {
      const label = this.store.label(labelID);
      if (!label) return;
      const content = UIListContentConfiguration.valueCell();
      content.text = label.displayName;
      const count = this.store.issueCount(labelID);
      content.secondaryText = `${count} ${count === 1 ? 'issue' : 'issues'}`;
      cell.contentConfiguration = content;
    });
    this.dataSource = new UICollectionViewDiffableDataSource<Section, UUID>(this.collectionView, (collectionView, indexPath, labelID) =>
      collectionView.dequeueConfiguredReusableCell(cellRegistration, indexPath, labelID));
  }

  applySnapshot(animatingDifferences: boolean) {
    const snapshot = new NSDiffableDataSourceSnapshot<Section, UUID>();
    const labels = this.store.labels;
    if (labels.length) {
      snapshot.appendSections(['main']);
      snapshot.appendItems(labels.map((l) => l.id));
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
    if (this.store.document.labels.length) {
      this.contentUnavailableConfiguration = null;
      return;
    }
    const configuration = UIContentUnavailableConfiguration.empty();
    configuration.image = 'tag';
    configuration.text = 'No Labels';
    configuration.secondaryText = 'Add labels to issues to group related work.';
    this.contentUnavailableConfiguration = configuration;
  }

  // MARK: - Actions

  /** Valid when non-empty after normalising and not already used by another label. */
  private isAvailable(name: string, excluding: UUID | null = null): boolean {
    const normalized = Label.normalizedName(name);
    return normalized.length > 0 && this.store.labelNamed(normalized, { excluding }) === null;
  }

  private addLabel() {
    const alert = TextInputAlert.make({
      title: 'New Label', placeholder: 'Name', actionTitle: 'Add', autocapitalization: 'none',
      isValid: (name) => this.isAvailable(name),
      handler: (name) => {
        this.store.addLabel({ named: name, undoManager: this.undoManager });
      },
    });
    void this.present(alert, true);
  }

  private rename(labelID: UUID) {
    const label = this.store.label(labelID);
    if (!label) return;
    const alert = TextInputAlert.make({
      title: 'Rename', placeholder: 'Name', text: label.name, actionTitle: 'Save',
      autocapitalization: 'none',
      isValid: (name) => this.isAvailable(name, labelID),
      handler: (name) => {
        this.store.renameLabel(labelID, { to: name, undoManager: this.undoManager });
      },
    });
    void this.present(alert, true);
  }

  /** No confirmation; undoable. */
  private trailingSwipeActions(indexPath: IndexPath): UISwipeActionsConfiguration | null {
    const labelID = this.dataSource.itemIdentifier(indexPath);
    if (labelID === null) return null;
    const remove = new UIContextualAction('destructive', 'Delete', (_action, _view, completion) => {
      this.store.deleteLabel(labelID, { undoManager: this.undoManager });
      completion(true);
    });
    remove.image = 'trash';
    return new UISwipeActionsConfiguration([remove]);
  }

  // MARK: - UICollectionViewDelegate

  shouldSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return false;
  }

  performPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath) {
    const labelID = this.dataSource.itemIdentifier(indexPath);
    if (labelID === null) return;
    this.rename(labelID);
  }
}
define('projects-labels-view-controller', LabelsViewController);
