import {
  NSCollectionLayoutSection, NSDiffableDataSourceSnapshot, UIAction, UIBarButtonItem, UICellAccessory, UICollectionLayoutListConfiguration,
  UICollectionView, UICollectionViewCompositionalLayout, UICollectionViewDiffableDataSource, UIColor, UIContentUnavailableConfiguration,
  UIKeyCommand, UIListContentConfiguration, UISearchController, UIViewController, define,
  type IndexPath, type UICollectionViewDelegate, type UICollectionViewListCell, type UIContentUnavailableConfigurationState,
  type UISearchBar, type UISearchBarDelegate, type UISearchResultsUpdating,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { IssueDraft } from '../../Model/IssueDraft.js';
import { Label } from '../../Model/Label.js';
import { Store } from '../../Store/Store.js';
import { KeyCommands } from '../../Shared/KeyCommands.js';

type Section = 'create' | 'labels';

/** Swift's `enum Item { case create(String), label(UUID) }`, as `case:value` strings. */
type Item = `create:${string}` | `label:${UUID}`;
const Item = {
  create: (name: string): Item => `create:${name}`,
  label: (id: UUID): Item => `label:${id}`,
  match(item: Item): { case: 'create' | 'label'; value: string } {
    const [name, value = ''] = item.split(/:(.*)/s);
    return { case: name as 'create' | 'label', value };
  },
};

/** `String.localizedStandardContains(_:)`: case- and diacritic-insensitive. */
function localizedStandardContains(text: string, other: string): boolean {
  const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();
  return fold(text).includes(fold(other));
}

/**
 * Choose an issue's labels and create new ones on the spot (§4.12). Changes apply live through
 * `onChange`: to the issue from Issue Detail (undoable), or to the draft in the Issue Editor.
 * A popover on iPad, a sheet with medium and large detents on iPhone, a push inside the editor.
 */
export class LabelsPickerViewController extends UIViewController implements UICollectionViewDelegate, UISearchResultsUpdating, UISearchBarDelegate {
  private readonly store = Store.shared;
  private readonly showsDoneButton: boolean;
  private readonly onChange: (labelIDs: UUID[]) => void;
  private selected: UUID[];
  private query = '';
  private readonly searchController = new UISearchController(null);
  private collectionView!: UICollectionView;
  private dataSource!: UICollectionViewDiffableDataSource<Section, Item>;

  constructor(options: { selectedLabelIDs: UUID[]; showsDoneButton: boolean; onChange: (labelIDs: UUID[]) => void }) {
    super();
    this.selected = [...options.selectedLabelIDs];
    this.showsDoneButton = options.showsDoneButton;
    this.onChange = options.onChange;
  }

  override viewDidLoad() {
    super.viewDidLoad();
    this.title = 'Labels';
    this.navigationItem.largeTitleDisplayMode = 'never';
    if (this.showsDoneButton) {
      this.navigationItem.rightBarButtonItem = new UIBarButtonItem({ systemItem: 'done', primaryAction: new UIAction({ handler: () => {
        void this.dismiss(true);
      } }) });
    }
    this.searchController.obscuresBackgroundDuringPresentation = false;
    this.searchController.searchResultsUpdater = this;
    this.searchController.searchBar.placeholder = 'Search or Create Label';
    this.searchController.searchBar.autocapitalizationType = 'none';
    this.searchController.searchBar.delegate = this;
    this.navigationItem.searchController = this.searchController;
    this.navigationItem.hidesSearchBarWhenScrolling = false;
    this.configureCollectionView();
    this.configureDataSource();
    this.applySnapshot(false);
  }

  override viewDidAppear(animated: boolean) {
    super.viewDidAppear(animated);
    // The search field is focused on appear on iPad.
    if (this.traitCollection.userInterfaceIdiom === 'pad') {
      this.searchController.searchBar.becomeFirstResponder();
    }
  }

  // MARK: - Setup

  private configureCollectionView() {
    this.collectionView = new UICollectionView({ collectionViewLayout: this.makeLayout() });
    this.collectionView.backgroundColor = UIColor.systemGroupedBackground;
    this.collectionView.delegate = this;
    this.view.addSubview(this.collectionView);
  }

  private makeLayout(): UICollectionViewCompositionalLayout {
    return new UICollectionViewCompositionalLayout((sectionIndex, environment) => {
      const configuration = new UICollectionLayoutListConfiguration('insetGrouped');
      const section = this.dataSource?.sectionIdentifier(sectionIndex) ?? null;
      configuration.footerMode = section === 'labels' && this.isAtLimit ? 'supplementary' : 'none';
      const layoutSection = NSCollectionLayoutSection.list(configuration, environment);
      layoutSection.contentInsetsReference = 'readableContent';
      return layoutSection;
    });
  }

  private configureDataSource() {
    const createRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, string>((cell, _indexPath, name) => {
      const content = UIListContentConfiguration.cell();
      content.image = 'plus.circle.fill';
      content.text = `Create “#${name}”`;
      content.textProperties.color = UIColor.tintColor;
      cell.contentConfiguration = content;
      cell.accessibilityTraits = ['button'];
    });
    const labelRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, UUID>((cell, _indexPath, labelID) => {
      const label = this.store.label(labelID);
      if (!label) return;
      const content = UIListContentConfiguration.cell();
      content.text = label.displayName;
      const isSelected = this.selected.includes(labelID);
      if (!isSelected && this.isAtLimit) {
        content.textProperties.color = UIColor.secondaryLabel;
      }
      cell.contentConfiguration = content;
      cell.accessories = isSelected ? [UICellAccessory.checkmark()] : [];
      cell.accessibilityTraits = isSelected ? ['button', 'selected'] : ['button'];
    });
    this.dataSource = new UICollectionViewDiffableDataSource<Section, Item>(this.collectionView, (collectionView, indexPath, item) => {
      const { case: name, value } = Item.match(item);
      switch (name) {
        case 'create':
          return collectionView.dequeueConfiguredReusableCell(createRegistration, indexPath, value);
        case 'label':
          return collectionView.dequeueConfiguredReusableCell(labelRegistration, indexPath, value);
      }
    });
    const footerRegistration = new UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
      UICollectionView.elementKindSectionFooter,
      (footer) => {
        const content = UIListContentConfiguration.footer();
        content.text = 'Up to 10 labels per issue.';
        footer.contentConfiguration = content;
      });
    this.dataSource.supplementaryViewProvider = (collectionView, _kind, indexPath) =>
      collectionView.dequeueConfiguredReusableSupplementary(footerRegistration, indexPath);
  }

  private get isAtLimit(): boolean { return this.selected.length >= IssueDraft.labelLimit; }

  private get normalizedQuery(): string { return Label.normalizedName(this.query); }

  private get matchingLabels(): Label[] {
    const labels = this.store.labels;
    if (this.normalizedQuery.length === 0) return labels;
    return labels.filter((label) => localizedStandardContains(label.name, this.normalizedQuery));
  }

  applySnapshot(animatingDifferences: boolean) {
    const snapshot = new NSDiffableDataSourceSnapshot<Section, Item>();
    if (this.normalizedQuery.length > 0 && this.store.labelNamed(this.normalizedQuery) === null) {
      snapshot.appendSections(['create']);
      snapshot.appendItems([Item.create(this.normalizedQuery)], 'create');
    }
    const labels = this.matchingLabels;
    if (labels.length) {
      snapshot.appendSections(['labels']);
      snapshot.appendItems(labels.map((label) => Item.label(label.id)), 'labels');
    }
    const existing = this.dataSource.snapshot();
    snapshot.reconfigureItems(snapshot.itemIdentifiers.filter((item) => existing.indexOfItem(item) !== null));
    this.dataSource.apply(snapshot, animatingDifferences);
    this.setNeedsUpdateContentUnavailableConfiguration();
  }

  override updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState) {
    if (!(this.store.document.labels.length === 0 && this.normalizedQuery.length === 0)) {
      this.contentUnavailableConfiguration = null;
      return;
    }
    const configuration = UIContentUnavailableConfiguration.empty();
    configuration.image = 'tag';
    configuration.text = 'No Labels';
    configuration.secondaryText = 'Type a name above to create one.';
    this.contentUnavailableConfiguration = configuration;
  }

  // MARK: - Actions

  private toggle(labelID: UUID) {
    const index = this.selected.indexOf(labelID);
    if (index >= 0) {
      this.selected.splice(index, 1);
    } else {
      if (this.isAtLimit) return;
      this.selected.push(labelID);
    }
    this.onChange([...this.selected]);
    this.collectionView.collectionViewLayout?.invalidateLayout();
    this.applySnapshot(false);
  }

  private create(name: string) {
    if (this.isAtLimit) return;
    const id = this.store.addLabel({ named: name, undoManager: this.undoManager });
    this.searchController.searchBar.text = '';
    this.query = '';
    this.toggle(id);
  }

  // MARK: - UISearchResultsUpdating / UISearchBarDelegate

  updateSearchResults(searchController: UISearchController) {
    this.query = searchController.searchBar.text ?? '';
    this.applySnapshot(false);
  }

  /** Return creates the label when there's no exact match, otherwise toggles the first match. */
  searchBarSearchButtonClicked(_searchBar: UISearchBar) {
    const name = this.normalizedQuery;
    if (name.length === 0) return;
    const existing = this.store.labelNamed(name);
    if (existing) {
      this.toggle(existing.id);
    } else {
      this.create(name);
    }
  }

  // MARK: - UICollectionViewDelegate

  shouldSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return false;
  }

  performPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath) {
    const item = this.dataSource.itemIdentifier(indexPath);
    if (!item) return;
    const { case: name, value } = Item.match(item);
    switch (name) {
      case 'create': this.create(value); break;
      case 'label': this.toggle(value); break;
    }
  }

  // MARK: - Keyboard

  override get keyCommands(): UIKeyCommand[] {
    if (!this.showsDoneButton) return [];
    return [KeyCommands.escape({ title: 'Done', action: () => this.doneCommand() })];
  }

  private doneCommand() {
    void this.dismiss(true);
  }
}
define('projects-labels-picker-view-controller', LabelsPickerViewController);
