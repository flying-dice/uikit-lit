import {
  Calendar, NSCollectionLayoutSection, NSDiffableDataSourceSnapshot, NotificationCenter, UIAction, UIBarButtonItem,
  UICollectionLayoutListConfiguration, UICollectionView, UICollectionViewCompositionalLayout, UICollectionViewDiffableDataSource, UIColor,
  UIContentUnavailableConfiguration, UIContextualAction, UIListContentConfiguration, UIMenu, UISwipeActionsConfiguration, UIViewController,
  define, type IndexPath, type NSNotification, type UICollectionViewDelegate, type UICollectionViewListCell,
  type UIContentUnavailableConfigurationState,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import type { RecentItem } from '../../Model/RecentItem.js';
import { Store } from '../../Store/Store.js';
import { IssueRow } from '../../Shared/IssueRow.js';
import { PageRow } from '../../Shared/PageRow.js';
import { IssueDetailViewController } from '../IssueDetail/IssueDetailViewController.js';
import { PageViewController } from '../Page/PageViewController.js';

type Section = 'today' | 'yesterday' | 'previousSevenDays' | 'earlier';
const Section = {
  allCases: ['today', 'yesterday', 'previousSevenDays', 'earlier'] as Section[],

  title(section: Section): string {
    switch (section) {
      case 'today': return 'Today';
      case 'yesterday': return 'Yesterday';
      case 'previousSevenDays': return 'Previous 7 Days';
      case 'earlier': return 'Earlier';
    }
  },

  bucket(date: Date, today: Date = new Date(), calendar: Calendar = Calendar.current): Section {
    if (calendar.isDate(date, { inSameDayAs: today })) return 'today';
    const yesterday = calendar.date({ byAdding: 'day', value: -1, to: today });
    if (yesterday && calendar.isDate(date, { inSameDayAs: yesterday })) {
      return 'yesterday';
    }
    const days = calendar.dateComponents(['day'], { from: calendar.startOfDay(date), to: calendar.startOfDay(today) }).day ?? 0;
    return days <= 7 ? 'previousSevenDays' : 'earlier';
  },
};

/** Recently viewed issues and pages from any project (§4.6), by calendar bucket. */
export class RecentViewController extends UIViewController implements UICollectionViewDelegate {
  private readonly store = Store.shared;
  private collectionView!: UICollectionView;
  private dataSource!: UICollectionViewDiffableDataSource<Section, UUID>;
  private items = new Map<UUID, RecentItem>();
  /**
   * Store changes while off screen are applied in `viewDidAppear`, so rows never move
   * under a finger mid-transition.
   */
  private needsSnapshot = false;

  override viewDidLoad() {
    super.viewDidLoad();
    this.title = 'Recent';
    // A tab root: `.automatic` (§7.3) resolves to inline on iPadOS 18 with `.tabSidebar`; see NOTES.md.
    this.navigationItem.largeTitleDisplayMode = 'always';
    this.configureNavigationItem();
    this.configureCollectionView();
    this.configureDataSource();
    this.applySnapshot(false);
    NotificationCenter.default.addObserver(this, { selector: this.storeDidChange, name: Store.didChangeNotification, object: this.store });
  }

  override viewDidAppear(animated: boolean) {
    super.viewDidAppear(animated);
    if (this.needsSnapshot) {
      this.applySnapshot(true);
    }
  }

  // MARK: - Setup

  private configureNavigationItem() {
    const menu = new UIMenu({ children: [
      new UIAction({ title: 'Clear Recents', image: 'xmark.circle', attributes: ['destructive'], handler: () => {
        this.store.clearRecents({ undoManager: this.undoManager });
      } }),
    ] });
    const moreButton = new UIBarButtonItem({ image: 'ellipsis.circle', menu });
    moreButton.accessibilityLabel = 'More';
    this.navigationItem.rightBarButtonItem = moreButton;
  }

  private configureCollectionView() {
    this.collectionView = new UICollectionView({ collectionViewLayout: this.makeLayout() });
    this.collectionView.backgroundColor = UIColor.systemGroupedBackground;
    this.collectionView.delegate = this;
    this.view.addSubview(this.collectionView);
  }

  private makeLayout(): UICollectionViewCompositionalLayout {
    return new UICollectionViewCompositionalLayout((_sectionIndex, environment) => {
      const configuration = new UICollectionLayoutListConfiguration('insetGrouped');
      configuration.headerMode = 'supplementary';
      configuration.trailingSwipeActionsConfigurationProvider = (indexPath) => this.trailingSwipeActions(indexPath);
      const section = NSCollectionLayoutSection.list(configuration, environment);
      section.contentInsetsReference = 'readableContent';
      return section;
    });
  }

  private configureDataSource() {
    const cellRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, UUID>((cell, _indexPath, id) => {
      const item = this.items.get(id);
      if (!item) return;
      switch (item.kind) {
        case 'issue': {
          const issue = this.store.issue(id);
          if (!issue) return;
          IssueRow.configure(cell, { issue, context: { recent: { viewedAt: item.viewedAt } }, store: this.store });
          break;
        }
        case 'page': {
          const page = this.store.page(id);
          if (!page) return;
          PageRow.configure(cell, { page, context: { recent: { viewedAt: item.viewedAt } }, store: this.store });
          break;
        }
      }
    });

    this.dataSource = new UICollectionViewDiffableDataSource<Section, UUID>(this.collectionView, (collectionView, indexPath, id) =>
      collectionView.dequeueConfiguredReusableCell(cellRegistration, indexPath, id));

    const headerRegistration = new UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
      UICollectionView.elementKindSectionHeader,
      (header, _kind, indexPath) => {
        const content = UIListContentConfiguration.header();
        const section = this.dataSource.sectionIdentifier(indexPath.section);
        content.text = section === null ? null : Section.title(section);
        header.contentConfiguration = content;
        header.accessibilityTraits = ['header'];
      });
    this.dataSource.supplementaryViewProvider = (collectionView, _kind, indexPath) =>
      collectionView.dequeueConfiguredReusableSupplementary(headerRegistration, indexPath);
  }

  applySnapshot(animatingDifferences: boolean) {
    this.needsSnapshot = false;
    const recent = this.store.recentItems({ limit: 50 });
    this.items = new Map(recent.map((item) => [item.id, item]));
    const snapshot = new NSDiffableDataSourceSnapshot<Section, UUID>();
    for (const section of Section.allCases) {
      const ids = recent.filter((item) => Section.bucket(item.viewedAt) === section).map((item) => item.id);
      if (!ids.length) continue;
      snapshot.appendSections([section]);
      snapshot.appendItems(ids, section);
    }
    const existing = new Set(this.dataSource.snapshot().itemIdentifiers);
    snapshot.reconfigureItems(snapshot.itemIdentifiers.filter((id) => existing.has(id)));
    this.dataSource.apply(snapshot, animatingDifferences);
    this.setNeedsUpdateContentUnavailableConfiguration();
  }

  private storeDidChange(_notification: NSNotification) {
    if (this.view.window !== null) {
      this.applySnapshot(true);
    } else {
      this.needsSnapshot = true;
    }
  }

  // MARK: - Empty state

  override updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState) {
    if (this.items.size) {
      this.contentUnavailableConfiguration = null;
      return;
    }
    const configuration = UIContentUnavailableConfiguration.empty();
    configuration.image = 'clock';
    configuration.text = 'No Recent Items';
    configuration.secondaryText = 'Issues and pages you open will appear here.';
    this.contentUnavailableConfiguration = configuration;
  }

  // MARK: - Actions

  private trailingSwipeActions(indexPath: IndexPath): UISwipeActionsConfiguration | null {
    const id = this.dataSource.itemIdentifier(indexPath);
    const item = id === null ? undefined : this.items.get(id);
    if (!item) return null;
    const remove = new UIContextualAction('normal', 'Remove', (_action, _view, completion) => {
      this.store.removeFromRecent(item, { undoManager: this.undoManager });
      completion(true);
    });
    remove.image = 'xmark';
    remove.backgroundColor = UIColor.systemGray;
    return new UISwipeActionsConfiguration([remove]);
  }

  // MARK: - UICollectionViewDelegate

  shouldSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return false;
  }

  /** Pushes the item onto this tab's stack. */
  performPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath) {
    const id = this.dataSource.itemIdentifier(indexPath);
    const item = id === null ? undefined : this.items.get(id);
    if (!item || id === null) return;
    let destination: UIViewController;
    switch (item.kind) {
      case 'issue': destination = new IssueDetailViewController(id); break;
      case 'page': destination = new PageViewController(id); break;
    }
    void this.navigationController?.pushViewController(destination, true);
  }
}
define('projects-recent-view-controller', RecentViewController);
