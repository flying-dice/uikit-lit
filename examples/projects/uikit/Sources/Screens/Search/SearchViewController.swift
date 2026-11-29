import UIKit

/// Find any issue or page in any active project (§4.16). A plain list under a stacked search
/// bar with All / Issues / Pages scopes.
///
/// States: Recent Searches (no query, recents exist) · "Search Projects" (no query, no recents)
/// · Go To (a typed issue key) · Issues (n) and Pages (n), each capped at 20 in All with a
/// "Show All" row · one uncapped section in Issues or Pages · "No Results for …". Tokens and
/// suggestions are a cut line.
final class SearchViewController: UIViewController, UICollectionViewDelegate, UISearchResultsUpdating, UISearchBarDelegate {
    enum Section: Hashable {
        case recentSearches, goTo, issues, pages
    }

    enum Item: Hashable {
        case recentSearch(String)
        case clearRecentSearches
        case goTo(UUID)
        case issue(UUID)
        case page(UUID)
        case showAll(SearchEngine.Scope, Int)
    }

    private static let cap = 20

    private let store = Store.shared
    private let searchController = UISearchController(searchResultsController: nil)
    private var collectionView: UICollectionView!
    private var dataSource: UICollectionViewDiffableDataSource<Section, Item>!
    private var results = SearchEngine.Results()
    private var query = ""
    private var pendingSearch: DispatchWorkItem?

    private var scope: SearchEngine.Scope {
        SearchEngine.Scope(rawValue: searchController.searchBar.selectedScopeButtonIndex) ?? .all
    }

    override var canBecomeFirstResponder: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Search"
        // A tab root: `.automatic` (§7.3) resolves to inline on iPadOS 18 with `.tabSidebar`; see NOTES.md.
        navigationItem.largeTitleDisplayMode = .always
        view.backgroundColor = .systemBackground
        searchController.obscuresBackgroundDuringPresentation = false
        searchController.searchResultsUpdater = self
        searchController.searchBar.delegate = self
        searchController.searchBar.placeholder = "Issues and Pages"
        searchController.searchBar.scopeButtonTitles = SearchEngine.Scope.allCases.map(\.title)
        searchController.scopeBarActivation = .onSearchActivation
        navigationItem.searchController = searchController
        navigationItem.hidesSearchBarWhenScrolling = false
        navigationItem.preferredSearchBarPlacement = .stacked
        configureCollectionView()
        configureDataSource()
        applySnapshot(animatingDifferences: false)
        NotificationCenter.default.addObserver(self, selector: #selector(storeDidChange(_:)), name: Store.didChangeNotification, object: store)
    }

    /// Selecting the tab with an empty query activates the search field.
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        if query.isEmpty && !searchController.isActive {
            searchController.isActive = true
            DispatchQueue.main.async { [weak self] in self?.searchController.searchBar.becomeFirstResponder() }
        } else if !searchController.isActive {
            becomeFirstResponder()
        }
    }

    /// Focuses the field with its text selected (⌘F from anywhere).
    func focusSearchField() {
        searchController.isActive = true
        DispatchQueue.main.async { [weak self] in
            guard let field = self?.searchController.searchBar.searchTextField else { return }
            field.becomeFirstResponder()
            field.selectAll(nil)
        }
    }

    // MARK: - Setup

    private func configureCollectionView() {
        collectionView = UICollectionView(frame: view.bounds, collectionViewLayout: makeLayout())
        collectionView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        collectionView.backgroundColor = .systemBackground
        collectionView.keyboardDismissMode = .onDrag
        collectionView.delegate = self
        collectionView.allowsFocus = true
        collectionView.selectionFollowsFocus = false
        view.addSubview(collectionView)
    }

    private func makeLayout() -> UICollectionViewLayout {
        UICollectionViewCompositionalLayout { [weak self] _, environment in
            var configuration = UICollectionLayoutListConfiguration(appearance: .plain)
            configuration.headerMode = .supplementary
            configuration.trailingSwipeActionsConfigurationProvider = { indexPath in self?.trailingSwipeActions(at: indexPath) }
            configuration.leadingSwipeActionsConfigurationProvider = { indexPath in self?.leadingSwipeActions(at: indexPath) }
            return NSCollectionLayoutSection.list(using: configuration, layoutEnvironment: environment)
        }
    }

    private func configureDataSource() {
        let recentRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, String> { cell, _, query in
            var content = UIListContentConfiguration.cell()
            content.image = UIImage(systemName: "magnifyingglass")
            content.imageProperties.tintColor = .secondaryLabel
            content.text = query
            cell.contentConfiguration = content
        }
        let actionRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, Item> { cell, _, item in
            var content = UIListContentConfiguration.cell()
            switch item {
            case .clearRecentSearches:
                content.text = "Clear Recent Searches"
            case .showAll(let scope, let count):
                content.text = "Show All \(count) \(scope.title)"
            default:
                break
            }
            content.textProperties.color = .tintColor
            cell.contentConfiguration = content
            cell.accessibilityTraits = .button
        }
        let issueRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, UUID> { [weak self] cell, _, issueID in
            guard let self, let issue = store.issue(issueID) else { return }
            let snippet = results.issues.first { $0.id == issueID }?.snippet
            IssueRow.configure(cell, issue: issue, context: .search(words: results.words, snippet: snippet), store: store)
        }
        let pageRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, UUID> { [weak self] cell, _, pageID in
            guard let self, let page = store.page(pageID) else { return }
            let snippet = results.pages.first { $0.id == pageID }?.snippet
            PageRow.configure(cell, page: page, context: .search(words: results.words, snippet: snippet), store: store)
        }
        dataSource = UICollectionViewDiffableDataSource<Section, Item>(collectionView: collectionView) { collectionView, indexPath, item in
            switch item {
            case .recentSearch(let query):
                return collectionView.dequeueConfiguredReusableCell(using: recentRegistration, for: indexPath, item: query)
            case .clearRecentSearches, .showAll:
                return collectionView.dequeueConfiguredReusableCell(using: actionRegistration, for: indexPath, item: item)
            case .goTo(let id), .issue(let id):
                return collectionView.dequeueConfiguredReusableCell(using: issueRegistration, for: indexPath, item: id)
            case .page(let id):
                return collectionView.dequeueConfiguredReusableCell(using: pageRegistration, for: indexPath, item: id)
            }
        }
        let headerRegistration = UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
            elementKind: UICollectionView.elementKindSectionHeader
        ) { [weak self] header, _, indexPath in
            guard let self else { return }
            var content = UIListContentConfiguration.header()
            content.text = headerText(for: dataSource.sectionIdentifier(for: indexPath.section))
            header.contentConfiguration = content
            header.accessibilityTraits = .header
        }
        dataSource.supplementaryViewProvider = { collectionView, _, indexPath in
            collectionView.dequeueConfiguredReusableSupplementary(using: headerRegistration, for: indexPath)
        }
    }

    func applySnapshot(animatingDifferences: Bool) {
        var snapshot = NSDiffableDataSourceSnapshot<Section, Item>()
        if query.trimmingCharacters(in: .whitespaces).isEmpty {
            let recents = RecentSearches.all
            if !recents.isEmpty {
                snapshot.appendSections([.recentSearches])
                snapshot.appendItems(recents.map(Item.recentSearch) + [.clearRecentSearches], toSection: .recentSearches)
            }
        } else {
            if let goTo = results.goTo {
                snapshot.appendSections([.goTo])
                snapshot.appendItems([.goTo(goTo)], toSection: .goTo)
            }
            let capped = scope == .all
            if scope != .pages, !results.issues.isEmpty {
                snapshot.appendSections([.issues])
                let shown = capped ? Array(results.issues.prefix(Self.cap)) : results.issues
                snapshot.appendItems(shown.map { .issue($0.id) }, toSection: .issues)
                if capped && results.issues.count > Self.cap {
                    snapshot.appendItems([.showAll(.issues, results.issues.count)], toSection: .issues)
                }
            }
            if scope != .issues, !results.pages.isEmpty {
                snapshot.appendSections([.pages])
                let shown = capped ? Array(results.pages.prefix(Self.cap)) : results.pages
                snapshot.appendItems(shown.map { .page($0.id) }, toSection: .pages)
                if capped && results.pages.count > Self.cap {
                    snapshot.appendItems([.showAll(.pages, results.pages.count)], toSection: .pages)
                }
            }
        }
        // Rows and headers carry the query's highlighting and counts, so they always refresh.
        snapshot.reconfigureItems(snapshot.itemIdentifiers.filter { dataSource.snapshot().indexOfItem($0) != nil })
        dataSource.apply(snapshot, animatingDifferences: animatingDifferences)
        // Headers show counts ("Issues (2)"), so visible ones refresh too.
        for case let header as UICollectionViewListCell in collectionView.visibleSupplementaryViews(ofKind: UICollectionView.elementKindSectionHeader) {
            guard let indexPath = collectionView.indexPath(forSupplementaryView: header) else { continue }
            var content = UIListContentConfiguration.header()
            content.text = headerText(for: dataSource.sectionIdentifier(for: indexPath.section))
            header.contentConfiguration = content
        }
        setNeedsUpdateContentUnavailableConfiguration()
    }

    private func headerText(for section: Section?) -> String? {
        switch section {
        case .recentSearches: return "Recent Searches"
        case .goTo: return "Go To"
        case .issues: return "Issues (\(results.issues.count))"
        case .pages: return "Pages (\(results.pages.count))"
        case nil: return nil
        }
    }

    private func runSearch() {
        pendingSearch?.cancel()
        results = SearchEngine.search(query, in: store)
        applySnapshot(animatingDifferences: false)
    }

    @objc private func storeDidChange(_ notification: Notification) {
        guard !query.isEmpty else { return }
        runSearch()
    }

    override func updateContentUnavailableConfiguration(using state: UIContentUnavailableConfigurationState) {
        let trimmed = query.trimmingCharacters(in: .whitespaces)
        if trimmed.isEmpty {
            guard RecentSearches.all.isEmpty else {
                contentUnavailableConfiguration = nil
                return
            }
            var configuration = UIContentUnavailableConfiguration.empty()
            configuration.image = UIImage(systemName: "magnifyingglass")
            configuration.text = "Search Projects"
            configuration.secondaryText = "Find issues and pages across all your projects."
            contentUnavailableConfiguration = configuration
        } else if dataSource.snapshot().numberOfItems == 0 {
            // "No Results for “…”" (system text).
            var configuration = UIContentUnavailableConfiguration.search()
            configuration.text = "No Results for “\(trimmed)”"
            contentUnavailableConfiguration = configuration
        } else {
            contentUnavailableConfiguration = nil
        }
    }

    // MARK: - UISearchResultsUpdating / UISearchBarDelegate

    /// Typing is debounced by 150 ms; scope changes apply at once.
    func updateSearchResults(for searchController: UISearchController) {
        let text = searchController.searchBar.text ?? ""
        guard text != query else {
            applySnapshot(animatingDifferences: false)
            return
        }
        query = text
        pendingSearch?.cancel()
        let work = DispatchWorkItem { [weak self] in self?.runSearch() }
        pendingSearch = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15, execute: work)
    }

    func searchBar(_ searchBar: UISearchBar, selectedScopeButtonIndexDidChange selectedScope: Int) {
        applySnapshot(animatingDifferences: false)
    }

    /// Return runs at once, saves the search, and opens the Go To or sole result.
    func searchBarSearchButtonClicked(_ searchBar: UISearchBar) {
        runSearch()
        RecentSearches.add(query)
        let issues = scope == .pages ? [] : results.issues
        let pages = scope == .issues ? [] : results.pages
        if let goTo = results.goTo {
            open(.goTo(goTo))
        } else if issues.count + pages.count == 1 {
            open(issues.first.map { .issue($0.id) } ?? .page(pages[0].id))
        }
    }

    // MARK: - Actions

    private func open(_ item: Item) {
        let destination: UIViewController
        switch item {
        case .goTo(let id), .issue(let id): destination = IssueDetailViewController(issueID: id)
        case .page(let id): destination = PageViewController(pageID: id)
        default: return
        }
        RecentSearches.add(query)
        navigationController?.pushViewController(destination, animated: true)
    }

    private func issueID(at indexPath: IndexPath) -> UUID? {
        switch dataSource.itemIdentifier(for: indexPath) {
        case .goTo(let id), .issue(let id): return id
        default: return nil
        }
    }

    /// IssueRow swipes as in §4.1.3, without Top; recent searches swipe to Delete.
    private func trailingSwipeActions(at indexPath: IndexPath) -> UISwipeActionsConfiguration? {
        if case .recentSearch(let query) = dataSource.itemIdentifier(for: indexPath) {
            let delete = UIContextualAction(style: .destructive, title: "Delete") { [weak self] _, _, completion in
                RecentSearches.remove(query)
                self?.applySnapshot(animatingDifferences: true)
                completion(true)
            }
            delete.image = UIImage(systemName: "trash")
            return UISwipeActionsConfiguration(actions: [delete])
        }
        guard let issue = issueID(at: indexPath).flatMap(store.issue) else { return nil }
        return IssueSwipeActions.trailing(for: issue, undoManager: undoManager, store: store)
    }

    private func leadingSwipeActions(at indexPath: IndexPath) -> UISwipeActionsConfiguration? {
        guard let issue = issueID(at: indexPath).flatMap(store.issue) else { return nil }
        return IssueSwipeActions.leading(for: issue, undoManager: undoManager, store: store)
    }

    // MARK: - UICollectionViewDelegate

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        false
    }

    func collectionView(_ collectionView: UICollectionView, performPrimaryActionForItemAt indexPath: IndexPath) {
        guard let item = dataSource.itemIdentifier(for: indexPath) else { return }
        switch item {
        case .recentSearch(let recent):
            // Tapping a recent search runs it again.
            searchController.isActive = true
            searchController.searchBar.text = recent
            query = recent
            RecentSearches.add(recent)
            runSearch()
        case .clearRecentSearches:
            RecentSearches.clear()
            applySnapshot(animatingDifferences: true)
        case .showAll(let scope, _):
            searchController.searchBar.selectedScopeButtonIndex = scope.rawValue
            applySnapshot(animatingDifferences: true)
        default:
            open(item)
        }
    }

    /// Issue and page menus with previews.
    func collectionView(_ collectionView: UICollectionView, contextMenuConfigurationForItemsAt indexPaths: [IndexPath],
                        point: CGPoint) -> UIContextMenuConfiguration? {
        guard indexPaths.count == 1, let item = dataSource.itemIdentifier(for: indexPaths[0]) else { return nil }
        let cell = collectionView.cellForItem(at: indexPaths[0])
        switch item {
        case .goTo(let id), .issue(let id):
            return UIContextMenuConfiguration(identifier: id.uuidString as NSString, previewProvider: {
                IssuePreviewViewController(issueID: id)
            }, actionProvider: { [weak self] _ in
                guard let self, let issue = store.issue(id) else { return nil }
                return IssueMenu.make(for: issue, store: store, undoManager: undoManager, includesMove: false, handlers: .init(
                    open: { [weak self] in self?.open(.issue(id)) },
                    edit: { [weak self] in
                        guard let self else { return }
                        SheetPresentation.present(IssueEditorViewController(projectID: issue.projectId, issueID: id), from: self)
                    },
                    managePeople: { [weak self] in self?.navigationController?.pushViewController(PeopleViewController(), animated: true) }))
            })
        case .page(let id):
            return UIContextMenuConfiguration(identifier: "page:\(id.uuidString)" as NSString, previewProvider: {
                PagePreviewViewController(pageID: id)
            }, actionProvider: { [weak self] _ in
                guard let self, let page = store.page(id) else { return nil }
                return PageMenu.make(for: page, store: store, undoManager: undoManager, handlers: .init(
                    open: { [weak self] in self?.open(.page(id)) },
                    rename: nil,
                    newChild: { [weak self] in
                        guard let self else { return }
                        PageMenu.presentNewPageAlert(in: page.projectId, parentID: id, from: self, store: store)
                    },
                    move: { [weak self] in self.map { PageMenu.presentMoveSheet(id, from: $0) } },
                    delete: { [weak self] in
                        guard let self else { return }
                        PageMenu.confirmDelete(id, from: self, sourceView: cell, store: store)
                    }))
            })
        default:
            return nil
        }
    }

    func collectionView(_ collectionView: UICollectionView, willPerformPreviewActionForMenuWith configuration: UIContextMenuConfiguration,
                        animator: any UIContextMenuInteractionCommitAnimating) {
        guard let identifier = configuration.identifier as? String else { return }
        let item: Item
        if identifier.hasPrefix("page:"), let id = UUID(uuidString: String(identifier.dropFirst(5))) {
            item = .page(id)
        } else if let id = UUID(uuidString: identifier) {
            item = .issue(id)
        } else {
            return
        }
        animator.addCompletion { [weak self] in self?.open(item) }
    }
}
