import {
  NSCollectionLayoutSection, NSDiffableDataSourceSnapshot, NotificationCenter, UIAccessibility, UIAction, UIAlertAction, UIAlertController,
  UIBarButtonItem, UICellAccessory, UICollectionLayoutListConfiguration, UICollectionView, UICollectionViewCompositionalLayout,
  UICollectionViewDiffableDataSource, UIColor, UIDevice, UIKeyCommand, UIListContentConfiguration, UIPasteboard, UIViewController, define,
  type IndexPath, type NSNotification, type UICollectionViewDelegate, type UICollectionViewListCell,
} from 'uikit-lit';
import { Store } from '../../Store/Store.js';
import { KeyCommands } from '../../Shared/KeyCommands.js';
import { PeopleViewController } from '../People/PeopleViewController.js';
import { LabelsViewController } from '../Labels/LabelsViewController.js';
import { ArchivedProjectsViewController } from '../ArchivedProjects/ArchivedProjectsViewController.js';

type Section = 'library' | 'data' | 'about';

type Item = 'people' | 'labels' | 'archived' | 'export' | 'restore' | 'erase' | 'version';

/**
 * People, Labels, Archived Projects and data management (§4.7). The Settings tab on iPad with
 * the sidebar (no Done); a sheet with **Done** in compact, from the Projects list menu (D18).
 */
export class SettingsViewController extends UIViewController implements UICollectionViewDelegate {
  private readonly store = Store.shared;
  private readonly showsDoneButton: boolean;
  private collectionView!: UICollectionView;
  private dataSource!: UICollectionViewDiffableDataSource<Section, Item>;

  constructor(init: { showsDoneButton: boolean }) {
    super();
    this.showsDoneButton = init.showsDoneButton;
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
    this.title = 'Settings';
    // A tab root: `.automatic` (§7.3) resolves to inline on iPadOS 18 with `.tabSidebar`; see NOTES.md.
    this.navigationItem.largeTitleDisplayMode = 'always';
    if (this.showsDoneButton) {
      this.navigationItem.rightBarButtonItem = new UIBarButtonItem({ systemItem: 'done', primaryAction: new UIAction({ handler: () => {
        void this.dismiss(true);
      } }) });
    }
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
    return new UICollectionViewCompositionalLayout((sectionIndex, environment) => {
      const configuration = new UICollectionLayoutListConfiguration('insetGrouped');
      configuration.footerMode = this.dataSource?.sectionIdentifier(sectionIndex) === 'data' ? 'supplementary' : 'none';
      const section = NSCollectionLayoutSection.list(configuration, environment);
      section.contentInsetsReference = 'readableContent';
      return section;
    });
  }

  private configureDataSource() {
    const cellRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, Item>((cell, _indexPath, item) => {
      let content = UIListContentConfiguration.valueCell();
      let accessories: UICellAccessory[] = [];
      switch (item) {
        case 'people':
          content.image = 'person.2';
          content.text = 'People';
          content.secondaryText = String(this.store.document.people.length);
          accessories = [UICellAccessory.disclosureIndicator()];
          break;
        case 'labels':
          content.image = 'tag';
          content.text = 'Labels';
          content.secondaryText = String(this.store.document.labels.length);
          accessories = [UICellAccessory.disclosureIndicator()];
          break;
        case 'archived':
          content.image = 'archivebox';
          content.text = 'Archived Projects';
          content.secondaryText = String(this.store.archivedProjects.length);
          accessories = [UICellAccessory.disclosureIndicator()];
          break;
        case 'export':
          content.image = 'square.and.arrow.up';
          content.text = 'Export Data…';
          break;
        case 'restore':
          content.image = 'arrow.counterclockwise';
          content.text = 'Restore Sample Data…';
          break;
        case 'erase':
          content = UIListContentConfiguration.cell();
          content.text = 'Erase All Data…';
          content.textProperties.color = UIColor.systemRed;
          break;
        case 'version':
          content.text = 'Version';
          content.secondaryText = SettingsViewController.versionString;
          break;
      }
      cell.contentConfiguration = content;
      cell.accessories = accessories;
    });

    this.dataSource = new UICollectionViewDiffableDataSource<Section, Item>(this.collectionView, (collectionView, indexPath, item) =>
      collectionView.dequeueConfiguredReusableCell(cellRegistration, indexPath, item));

    const footerRegistration = new UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
      UICollectionView.elementKindSectionFooter,
      (footer) => {
        const content = UIListContentConfiguration.footer();
        const device = UIDevice.current.userInterfaceIdiom === 'pad' ? 'iPad' : 'iPhone';
        content.text = `Projects keeps everything on this ${device}. Nothing is synced or sent anywhere.`;
        footer.contentConfiguration = content;
      });
    this.dataSource.supplementaryViewProvider = (collectionView, _kind, indexPath) =>
      collectionView.dequeueConfiguredReusableSupplementary(footerRegistration, indexPath);
  }

  /** "1.0 (1)" (Swift reads CFBundleShortVersionString and CFBundleVersion; the web app has no bundle). */
  private static get versionString(): string {
    const version = '1.0';
    const build = '1';
    return `${version} (${build})`;
  }

  applySnapshot(animatingDifferences: boolean) {
    const snapshot = new NSDiffableDataSourceSnapshot<Section, Item>();
    snapshot.appendSections(['library', 'data', 'about']);
    snapshot.appendItems(['people', 'labels', 'archived'], 'library');
    snapshot.appendItems(['export', 'restore', 'erase'], 'data');
    snapshot.appendItems(['version'], 'about');
    snapshot.reconfigureItems(['people', 'labels', 'archived']);
    this.dataSource.apply(snapshot, animatingDifferences);
  }

  private storeDidChange(_notification: NSNotification) {
    this.applySnapshot(false);
  }

  // MARK: - Actions

  /** §0 defers the share sheet: Export Data copies the JSON document to the pasteboard. */
  private exportData() {
    UIPasteboard.general.string = this.store.exportedJSON();
    UIAccessibility.post('announcement', 'Data copied');
  }

  private confirmRestore() {
    const alert = new UIAlertController({
      title: 'Restore Sample Data?',
      message: 'This adds the three sample projects again. Your own projects aren’t changed.',
      preferredStyle: 'alert',
    });
    alert.addAction(new UIAlertAction({ title: 'Cancel', style: 'cancel' }));
    const restore = new UIAlertAction({ title: 'Restore', style: 'default', handler: () => {
      this.store.restoreSampleData({ undoManager: this.undoManager });
    } });
    alert.addAction(restore);
    alert.preferredAction = restore;
    void this.present(alert, true);
  }

  private confirmErase() {
    const alert = new UIAlertController({
      title: 'Erase All Data?',
      message: 'This deletes every project, issue, page, person and label on this device. You can’t undo this.',
      preferredStyle: 'alert',
    });
    alert.addAction(new UIAlertAction({ title: 'Cancel', style: 'cancel' }));
    alert.addAction(new UIAlertAction({ title: 'Erase', style: 'destructive', handler: () => {
      this.store.eraseAllData({ undoManager: this.undoManager });
    } }));
    void this.present(alert, true);
  }

  // MARK: - UICollectionViewDelegate

  shouldSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return false;
  }

  canPerformPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath): boolean {
    return this.dataSource.itemIdentifier(indexPath) !== 'version';
  }

  performPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath) {
    switch (this.dataSource.itemIdentifier(indexPath)) {
      case 'people': void this.navigationController?.pushViewController(new PeopleViewController(), true); break;
      case 'labels': void this.navigationController?.pushViewController(new LabelsViewController(), true); break;
      case 'archived': void this.navigationController?.pushViewController(new ArchivedProjectsViewController(), true); break;
      case 'export': this.exportData(); break;
      case 'restore': this.confirmRestore(); break;
      case 'erase': this.confirmErase(); break;
      case 'version': case null: break;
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
define('projects-settings-view-controller', SettingsViewController);
