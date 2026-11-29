import {
  NSCollectionLayoutSection, NSDiffableDataSourceSnapshot, NotificationCenter, UICollectionLayoutListConfiguration, UICollectionView,
  UICollectionViewCompositionalLayout, UICollectionViewDiffableDataSource, UICollectionViewListCell, UIColor, UIContentUnavailableConfiguration,
  UIContextMenuConfiguration, UIContextualAction, UIImage, UIListContentConfiguration, UISearchController, UISwipeActionsConfiguration,
  UIViewController, define,
  type IndexPath, type NSNotification, type UICollectionViewDelegate, type UIContentUnavailableConfigurationState,
  type UIContextMenuInteractionCommitAnimator, type UISearchBar, type UISearchBarDelegate, type UISearchResultsUpdating,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { Store } from '../../Store/Store.js';
import { SearchEngine, SearchScope } from '../../Store/SearchEngine.js';
import { IssueRow } from '../../Shared/IssueRow.js';
import { PageRow } from '../../Shared/PageRow.js';
import { IssueSwipeActions } from '../../Shared/IssueSwipeActions.js';
import { IssueMenu } from '../../Shared/IssueMenu.js';
import { PageMenu } from '../../Shared/PageMenu.js';
import { RecentSearches } from '../../Shared/RecentSearches.js';
import { SheetPresentation } from '../../Shared/SheetPresentation.js';
import { IssueDetailViewController } from '../IssueDetail/IssueDetailViewController.js';
import { IssueEditorViewController } from '../IssueEditor/IssueEditorViewController.js';
import { IssuePreviewViewController } from '../IssuePreview/IssuePreviewViewController.js';
import { PageViewController } from '../Page/PageViewController.js';
import { PagePreviewViewController } from '../PagePreview/PagePreviewViewController.js';
import { PeopleViewController } from '../People/PeopleViewController.js';

type Section = 'recentSearches' | 'goTo' | 'issues' | 'pages';

/**
 * Swift's `enum Item { case recentSearch(String), clearRecentSearches, goTo(UUID), issue(UUID), page(UUID),
 * showAll(SearchEngine.Scope, Int) }`, as `case:value` strings (diffable identifiers are primitives).
 */
type Item = `recentSearch:${string}` | 'clearRecentSearches' | `goTo:${UUID}` | `issue:${UUID}` | `page:${UUID}`
  | `showAll:${SearchEngine.Scope}:${number}`;
/** An `Item`'s case and its associated values (`case .showAll(let scope, let count)`). */
type ItemCase = { case: 'recentSearch'; query: string } | { case: 'clearRecentSearches' } | { case: 'goTo' | 'issue' | 'page'; id: UUID }
  | { case: 'showAll'; scope: SearchEngine.Scope; count: number };
const Item = {
  recentSearch: (query: string): Item => `recentSearch:${query}`,
  clearRecentSearches: 'clearRecentSearches' as Item,
  goTo: (id: UUID): Item => `goTo:${id}`,
  issue: (id: UUID): Item => `issue:${id}`,
  page: (id: UUID): Item => `page:${id}`,
  showAll: (scope: SearchEngine.Scope, count: number): Item => `showAll:${scope}:${count}`,
  match(item: Item): ItemCase {
    const [name, value = ''] = item.split(/:(.*)/s);
    switch (name) {
      case 'recentSearch': return { case: 'recentSearch', query: value };
      case 'goTo': case 'issue': case 'page': return { case: name, id: value };
      case 'showAll': {
        const [scope, count] = value.split(':');
        return { case: 'showAll', scope: scope as SearchEngine.Scope, count: Number(count) };
      }
      default: return { case: 'clearRecentSearches' };
    }
  },
};

/**
 * Find any issue or page in any active project (§4.16). A plain list under a stacked search
 * bar with All / Issues / Pages scopes.
 *
 * States: Recent Searches (no query, recents exist) · "Search Projects" (no query, no recents)
 * · Go To (a typed issue key) · Issues (n) and Pages (n), each capped at 20 in All with a
 * "Show All" row · one uncapped section in Issues or Pages · "No Results for …". Tokens and
 * suggestions are a cut line.
 */
export class SearchViewController extends UIViewController implements UICollectionViewDelegate, UISearchResultsUpdating, UISearchBarDelegate {
  private static readonly cap = 20;

  private readonly store = Store.shared;
  private readonly searchController = new UISearchController(null);
  private collectionView!: UICollectionView;
  private dataSource!: UICollectionViewDiffableDataSource<Section, Item>;
  private results = new SearchEngine.Results();
  private query = '';
  /** `DispatchWorkItem?`: the debounced search, as its timer. */
  private pendingSearch: ReturnType<typeof setTimeout> | null = null;

  private get scope(): SearchEngine.Scope {
    return SearchScope.fromRawValue(this.searchController.searchBar.selectedScopeButtonIndex) ?? 'all';
  }

  override get canBecomeFirstResponder(): boolean { return true; }

  override viewDidLoad() {
    super.viewDidLoad();
    this.title = 'Search';
    // A tab root: `.automatic` (§7.3) resolves to inline on iPadOS 18 with `.tabSidebar`; see NOTES.md.
    this.navigationItem.largeTitleDisplayMode = 'always';
    this.view.backgroundColor = UIColor.systemBackground;
    this.searchController.obscuresBackgroundDuringPresentation = false;
    this.searchController.searchResultsUpdater = this;
    this.searchController.searchBar.delegate = this;
    this.searchController.searchBar.placeholder = 'Issues and Pages';
    this.searchController.searchBar.scopeButtonTitles = SearchScope.allCases.map((scope) => SearchScope.title(scope));
    this.searchController.scopeBarActivation = 'onSearchActivation';
    this.navigationItem.searchController = this.searchController;
    this.navigationItem.hidesSearchBarWhenScrolling = false;
    this.navigationItem.preferredSearchBarPlacement = 'stacked';
    this.configureCollectionView();
    this.configureDataSource();
    this.applySnapshot(false);
    NotificationCenter.default.addObserver(this, { selector: this.storeDidChange, name: Store.didChangeNotification, object: this.store });
  }

  /** Selecting the tab with an empty query activates the search field. */
  override viewDidAppear(animated: boolean) {
    super.viewDidAppear(animated);
    if (this.query.length === 0 && !this.searchController.isActive) {
      this.searchController.isActive = true;
      setTimeout(() => { this.searchController.searchBar.becomeFirstResponder(); });
    } else if (!this.searchController.isActive) {
      this.becomeFirstResponder();
    }
  }

  /** Focuses the field with its text selected (⌘F from anywhere). */
  focusSearchField() {
    this.searchController.isActive = true;
    setTimeout(() => {
      const field = this.searchController.searchBar.searchTextField;
      if (!field) return;
      field.becomeFirstResponder();
      field.selectAll(null);
    });
  }

  // MARK: - Setup

  private configureCollectionView() {
    this.collectionView = new UICollectionView({ collectionViewLayout: this.makeLayout() });
    this.collectionView.backgroundColor = UIColor.systemBackground;
    this.collectionView.delegate = this;
    this.view.addSubview(this.collectionView);
  }

  private makeLayout(): UICollectionViewCompositionalLayout {
    return new UICollectionViewCompositionalLayout((_sectionIndex, environment) => {
      const configuration = new UICollectionLayoutListConfiguration('plain');
      configuration.headerMode = 'supplementary';
      configuration.trailingSwipeActionsConfigurationProvider = (indexPath) => this.trailingSwipeActions(indexPath);
      configuration.leadingSwipeActionsConfigurationProvider = (indexPath) => this.leadingSwipeActions(indexPath);
      return NSCollectionLayoutSection.list(configuration, environment);
    });
  }

  private configureDataSource() {
    const recentRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, string>((cell, _indexPath, query) => {
      const content = UIListContentConfiguration.cell();
      content.image = UIImage.systemImage('magnifyingglass');
      content.imageProperties.tintColor = UIColor.secondaryLabel;
      content.text = query;
      cell.contentConfiguration = content;
    });
    const actionRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, Item>((cell, _indexPath, item) => {
      const content = UIListContentConfiguration.cell();
      const match = Item.match(item);
      switch (match.case) {
        case 'clearRecentSearches':
          content.text = 'Clear Recent Searches';
          break;
        case 'showAll':
          content.text = `Show All ${match.count} ${SearchScope.title(match.scope)}`;
          break;
        default:
          break;
      }
      content.textProperties.color = UIColor.tintColor;
      cell.contentConfiguration = content;
      cell.accessibilityTraits = ['button'];
    });
    const issueRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, UUID>((cell, _indexPath, issueID) => {
      const issue = this.store.issue(issueID);
      if (!issue) return;
      const snippet = this.results.issues.find((hit) => hit.id === issueID)?.snippet ?? null;
      IssueRow.configure(cell, { issue, context: { search: { words: this.results.words, snippet } }, store: this.store });
    });
    const pageRegistration = new UICollectionView.CellRegistration<UICollectionViewListCell, UUID>((cell, _indexPath, pageID) => {
      const page = this.store.page(pageID);
      if (!page) return;
      const snippet = this.results.pages.find((hit) => hit.id === pageID)?.snippet ?? null;
      PageRow.configure(cell, { page, context: { search: { words: this.results.words, snippet } }, store: this.store });
    });
    this.dataSource = new UICollectionViewDiffableDataSource<Section, Item>(this.collectionView, (collectionView, indexPath, item) => {
      const match = Item.match(item);
      switch (match.case) {
        case 'recentSearch':
          return collectionView.dequeueConfiguredReusableCell(recentRegistration, indexPath, match.query);
        case 'clearRecentSearches': case 'showAll':
          return collectionView.dequeueConfiguredReusableCell(actionRegistration, indexPath, item);
        case 'goTo': case 'issue':
          return collectionView.dequeueConfiguredReusableCell(issueRegistration, indexPath, match.id);
        case 'page':
          return collectionView.dequeueConfiguredReusableCell(pageRegistration, indexPath, match.id);
      }
    });
    const headerRegistration = new UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
      UICollectionView.elementKindSectionHeader,
      (header, _kind, indexPath) => {
        const content = UIListContentConfiguration.header();
        content.text = this.headerText(this.dataSource.sectionIdentifier(indexPath.section));
        header.contentConfiguration = content;
        header.accessibilityTraits = ['header'];
      });
    this.dataSource.supplementaryViewProvider = (collectionView, _kind, indexPath) =>
      collectionView.dequeueConfiguredReusableSupplementary(headerRegistration, indexPath);
  }

  applySnapshot(animatingDifferences: boolean) {
    const snapshot = new NSDiffableDataSourceSnapshot<Section, Item>();
    if (this.query.replace(/^[ \t]+|[ \t]+$/g, '').length === 0) {
      const recents = RecentSearches.all;
      if (recents.length) {
        snapshot.appendSections(['recentSearches']);
        snapshot.appendItems([...recents.map((query) => Item.recentSearch(query)), Item.clearRecentSearches], 'recentSearches');
      }
    } else {
      const goTo = this.results.goTo;
      if (goTo !== null) {
        snapshot.appendSections(['goTo']);
        snapshot.appendItems([Item.goTo(goTo)], 'goTo');
      }
      const capped = this.scope === 'all';
      if (this.scope !== 'pages' && this.results.issues.length) {
        snapshot.appendSections(['issues']);
        const shown = capped ? this.results.issues.slice(0, SearchViewController.cap) : this.results.issues;
        snapshot.appendItems(shown.map((hit) => Item.issue(hit.id)), 'issues');
        if (capped && this.results.issues.length > SearchViewController.cap) {
          snapshot.appendItems([Item.showAll('issues', this.results.issues.length)], 'issues');
        }
      }
      if (this.scope !== 'issues' && this.results.pages.length) {
        snapshot.appendSections(['pages']);
        const shown = capped ? this.results.pages.slice(0, SearchViewController.cap) : this.results.pages;
        snapshot.appendItems(shown.map((hit) => Item.page(hit.id)), 'pages');
        if (capped && this.results.pages.length > SearchViewController.cap) {
          snapshot.appendItems([Item.showAll('pages', this.results.pages.length)], 'pages');
        }
      }
    }
    // Rows and headers carry the query's highlighting and counts, so they always refresh.
    snapshot.reconfigureItems(snapshot.itemIdentifiers.filter((item) => this.dataSource.snapshot().indexOfItem(item) !== null));
    this.dataSource.apply(snapshot, animatingDifferences);
    // Headers show counts ("Issues (2)"), so visible ones refresh too.
    for (const header of this.collectionView.visibleSupplementaryViews(UICollectionView.elementKindSectionHeader)) {
      if (!(header instanceof UICollectionViewListCell)) continue;
      const indexPath = this.collectionView.indexPathForSupplementaryView(header);
      if (!indexPath) continue;
      const content = UIListContentConfiguration.header();
      content.text = this.headerText(this.dataSource.sectionIdentifier(indexPath.section));
      header.contentConfiguration = content;
    }
    this.setNeedsUpdateContentUnavailableConfiguration();
  }

  private headerText(section: Section | null): string | null {
    switch (section) {
      case 'recentSearches': return 'Recent Searches';
      case 'goTo': return 'Go To';
      case 'issues': return `Issues (${this.results.issues.length})`;
      case 'pages': return `Pages (${this.results.pages.length})`;
      case null: return null;
    }
  }

  private runSearch() {
    if (this.pendingSearch !== null) clearTimeout(this.pendingSearch);
    this.results = SearchEngine.search(this.query, { in: this.store });
    this.applySnapshot(false);
  }

  private storeDidChange(_notification: NSNotification) {
    if (this.query.length === 0) return;
    this.runSearch();
  }

  override updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState) {
    const trimmed = this.query.replace(/^[ \t]+|[ \t]+$/g, '');
    if (trimmed.length === 0) {
      if (RecentSearches.all.length) {
        this.contentUnavailableConfiguration = null;
        return;
      }
      const configuration = UIContentUnavailableConfiguration.empty();
      configuration.image = 'magnifyingglass';
      configuration.text = 'Search Projects';
      configuration.secondaryText = 'Find issues and pages across all your projects.';
      this.contentUnavailableConfiguration = configuration;
    } else if (this.dataSource.snapshot().numberOfItems === 0) {
      // "No Results for “…”" (system text).
      const configuration = UIContentUnavailableConfiguration.search();
      configuration.text = `No Results for “${trimmed}”`;
      this.contentUnavailableConfiguration = configuration;
    } else {
      this.contentUnavailableConfiguration = null;
    }
  }

  // MARK: - UISearchResultsUpdating / UISearchBarDelegate

  /** Typing is debounced by 150 ms; scope changes apply at once. */
  updateSearchResults(searchController: UISearchController) {
    const text = searchController.searchBar.text ?? '';
    if (text === this.query) {
      this.applySnapshot(false);
      return;
    }
    this.query = text;
    if (this.pendingSearch !== null) clearTimeout(this.pendingSearch);
    this.pendingSearch = setTimeout(() => { this.runSearch(); }, 0.15 * 1000);
  }

  selectedScopeButtonIndexDidChange(_searchBar: UISearchBar, _selectedScope: number) {
    this.applySnapshot(false);
  }

  /** Return runs at once, saves the search, and opens the Go To or sole result. */
  searchBarSearchButtonClicked(_searchBar: UISearchBar) {
    this.runSearch();
    RecentSearches.add(this.query);
    const issues = this.scope === 'pages' ? [] : this.results.issues;
    const pages = this.scope === 'issues' ? [] : this.results.pages;
    const goTo = this.results.goTo;
    if (goTo !== null) {
      this.open(Item.goTo(goTo));
    } else if (issues.length + pages.length === 1) {
      this.open(issues.length ? Item.issue(issues[0].id) : Item.page(pages[0].id));
    }
  }

  // MARK: - Actions

  private open(item: Item) {
    let destination: UIViewController;
    const match = Item.match(item);
    switch (match.case) {
      case 'goTo': case 'issue': destination = new IssueDetailViewController(match.id); break;
      case 'page': destination = new PageViewController({ pageID: match.id }); break;
      default: return;
    }
    RecentSearches.add(this.query);
    void this.navigationController?.pushViewController(destination, true);
  }

  private issueID(indexPath: IndexPath): UUID | null {
    const item = this.dataSource.itemIdentifier(indexPath);
    if (item === null) return null;
    const match = Item.match(item);
    switch (match.case) {
      case 'goTo': case 'issue': return match.id;
      default: return null;
    }
  }

  /** IssueRow swipes as in §4.1.3, without Top; recent searches swipe to Delete. */
  private trailingSwipeActions(indexPath: IndexPath): UISwipeActionsConfiguration | null {
    const item = this.dataSource.itemIdentifier(indexPath);
    const match = item === null ? null : Item.match(item);
    if (match?.case === 'recentSearch') {
      const query = match.query;
      const remove = new UIContextualAction('destructive', 'Delete', (_action, _view, completion) => {
        RecentSearches.remove(query);
        this.applySnapshot(true);
        completion(true);
      });
      remove.image = 'trash';
      return new UISwipeActionsConfiguration([remove]);
    }
    const id = this.issueID(indexPath);
    const issue = id === null ? null : this.store.issue(id);
    if (!issue) return null;
    return IssueSwipeActions.trailing(issue, { undoManager: this.undoManager, store: this.store });
  }

  private leadingSwipeActions(indexPath: IndexPath): UISwipeActionsConfiguration | null {
    const id = this.issueID(indexPath);
    const issue = id === null ? null : this.store.issue(id);
    if (!issue) return null;
    return IssueSwipeActions.leading(issue, { undoManager: this.undoManager, store: this.store });
  }

  // MARK: - UICollectionViewDelegate

  shouldSelectItemAt(_collectionView: UICollectionView, _indexPath: IndexPath): boolean {
    return false;
  }

  performPrimaryActionForItemAt(_collectionView: UICollectionView, indexPath: IndexPath) {
    const item = this.dataSource.itemIdentifier(indexPath);
    if (item === null) return;
    const match = Item.match(item);
    switch (match.case) {
      case 'recentSearch': {
        // Tapping a recent search runs it again.
        const recent = match.query;
        this.searchController.isActive = true;
        this.searchController.searchBar.text = recent;
        this.query = recent;
        RecentSearches.add(recent);
        this.runSearch();
        break;
      }
      case 'clearRecentSearches':
        RecentSearches.clear();
        this.applySnapshot(true);
        break;
      case 'showAll':
        this.searchController.searchBar.selectedScopeButtonIndex = SearchScope.rawValue(match.scope);
        this.applySnapshot(true);
        break;
      default:
        this.open(item);
    }
  }

  /** Issue and page menus with previews. */
  contextMenuConfigurationForItemsAt(collectionView: UICollectionView, indexPaths: IndexPath[], _point: { x: number; y: number } | null): UIContextMenuConfiguration | null {
    const item = indexPaths.length === 1 ? this.dataSource.itemIdentifier(indexPaths[0]) : null;
    if (item === null) return null;
    const cell = collectionView.cellForItem(indexPaths[0]);
    const match = Item.match(item);
    switch (match.case) {
      case 'goTo': case 'issue': {
        const id = match.id;
        return new UIContextMenuConfiguration({ identifier: id, previewProvider: () => new IssuePreviewViewController(id), actionProvider: () => {
          const issue = this.store.issue(id);
          if (!issue) return null;
          return IssueMenu.make(issue, { store: this.store, undoManager: this.undoManager, includesMove: false, handlers: {
            open: () => { this.open(Item.issue(id)); },
            edit: () => {
              SheetPresentation.present(new IssueEditorViewController({ projectID: issue.projectId, issueID: id }), { from: this });
            },
            managePeople: () => { void this.navigationController?.pushViewController(new PeopleViewController(), true); },
          } });
        } });
      }
      case 'page': {
        const id = match.id;
        return new UIContextMenuConfiguration({ identifier: `page:${id}`, previewProvider: () => new PagePreviewViewController(id), actionProvider: () => {
          const page = this.store.page(id);
          if (!page) return null;
          return PageMenu.make(page, { store: this.store, undoManager: this.undoManager, handlers: {
            open: () => { this.open(Item.page(id)); },
            rename: null,
            newChild: () => {
              PageMenu.presentNewPageAlert({ in: page.projectId, parentID: id, from: this, store: this.store });
            },
            move: () => { PageMenu.presentMoveSheet(id, { from: this }); },
            delete: () => {
              PageMenu.confirmDelete(id, { from: this, sourceView: cell, store: this.store });
            },
          } });
        } });
      }
      default:
        return null;
    }
  }

  willPerformPreviewActionForMenuWith(_collectionView: UICollectionView, configuration: UIContextMenuConfiguration, animator: UIContextMenuInteractionCommitAnimator) {
    const identifier = configuration.identifier;
    if (!identifier) return;
    let item: Item;
    if (identifier.startsWith('page:')) {
      item = Item.page(identifier.slice(5));
    } else {
      item = Item.issue(identifier);
    }
    animator.addCompletion(() => { this.open(item); });
  }
}
define('projects-search-view-controller', SearchViewController);
