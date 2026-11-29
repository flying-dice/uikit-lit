import UIKit

/// Recently viewed issues and pages from any project (§4.6), by calendar bucket.
final class RecentViewController: UIViewController, UICollectionViewDelegate {
    enum Section: Int, Hashable, CaseIterable {
        case today, yesterday, previousSevenDays, earlier

        var title: String {
            switch self {
            case .today: return "Today"
            case .yesterday: return "Yesterday"
            case .previousSevenDays: return "Previous 7 Days"
            case .earlier: return "Earlier"
            }
        }

        static func bucket(for date: Date, today: Date = AppClock.now, calendar: Calendar = .current) -> Section {
            if calendar.isDate(date, inSameDayAs: today) { return .today }
            if let yesterday = calendar.date(byAdding: .day, value: -1, to: today), calendar.isDate(date, inSameDayAs: yesterday) {
                return .yesterday
            }
            let days = calendar.dateComponents([.day], from: calendar.startOfDay(for: date), to: calendar.startOfDay(for: today)).day ?? 0
            return days <= 7 ? .previousSevenDays : .earlier
        }
    }

    private let store = Store.shared
    private var collectionView: UICollectionView!
    private var dataSource: UICollectionViewDiffableDataSource<Section, UUID>!
    private var items: [UUID: RecentItem] = [:]
    /// Store changes while off screen are applied in `viewDidAppear`, so rows never move
    /// under a finger mid-transition.
    private var needsSnapshot = false

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Recent"
        // A tab root: `.automatic` (§7.3) resolves to inline on iPadOS 18 with `.tabSidebar`; see NOTES.md.
        navigationItem.largeTitleDisplayMode = .always
        configureNavigationItem()
        configureCollectionView()
        configureDataSource()
        applySnapshot(animatingDifferences: false)
        NotificationCenter.default.addObserver(self, selector: #selector(storeDidChange(_:)), name: Store.didChangeNotification, object: store)
    }

    /// The screen takes first responder when it appears, so its key commands and the root's
    /// ⌘Z / shake to undo (§4.1.7) have a responder chain to travel.
    override var canBecomeFirstResponder: Bool { true }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        becomeFirstResponder()
        if needsSnapshot {
            applySnapshot(animatingDifferences: true)
        }
    }

    // MARK: - Setup

    private func configureNavigationItem() {
        let menu = UIMenu(children: [
            UIAction(title: "Clear Recents", image: UIImage(systemName: "xmark.circle"), attributes: .destructive) { [weak self] _ in
                guard let self else { return }
                store.clearRecents(undoManager: undoManager)
            },
        ])
        let moreButton = UIBarButtonItem(image: UIImage(systemName: "ellipsis.circle"), menu: menu)
        moreButton.accessibilityLabel = "More"
        navigationItem.rightBarButtonItem = moreButton
    }

    private func configureCollectionView() {
        collectionView = UICollectionView(frame: view.bounds, collectionViewLayout: makeLayout())
        collectionView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        collectionView.backgroundColor = .systemGroupedBackground
        collectionView.delegate = self
        collectionView.allowsFocus = true
        collectionView.selectionFollowsFocus = false
        collectionView.remembersLastFocusedIndexPath = true
        view.addSubview(collectionView)
    }

    private func makeLayout() -> UICollectionViewLayout {
        UICollectionViewCompositionalLayout { [weak self] _, environment in
            var configuration = UICollectionLayoutListConfiguration(appearance: .insetGrouped)
            configuration.headerMode = .supplementary
            configuration.trailingSwipeActionsConfigurationProvider = { indexPath in
                self?.trailingSwipeActions(at: indexPath)
            }
            let section = NSCollectionLayoutSection.list(using: configuration, layoutEnvironment: environment)
            section.contentInsetsReference = .readableContent
            return section
        }
    }

    private func configureDataSource() {
        let cellRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, UUID> { [weak self] cell, _, id in
            guard let self, let item = items[id] else { return }
            switch item.kind {
            case .issue:
                guard let issue = store.issue(id) else { return }
                IssueRow.configure(cell, issue: issue, context: .recent(viewedAt: item.viewedAt), store: store)
            case .page:
                guard let page = store.page(id) else { return }
                PageRow.configure(cell, page: page, context: .recent(viewedAt: item.viewedAt), store: store)
            }
        }

        dataSource = UICollectionViewDiffableDataSource<Section, UUID>(collectionView: collectionView) { collectionView, indexPath, id in
            collectionView.dequeueConfiguredReusableCell(using: cellRegistration, for: indexPath, item: id)
        }

        let headerRegistration = UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
            elementKind: UICollectionView.elementKindSectionHeader
        ) { [weak self] header, _, indexPath in
            var content = UIListContentConfiguration.header()
            content.text = self?.dataSource.sectionIdentifier(for: indexPath.section)?.title
            header.contentConfiguration = content
            header.accessibilityTraits = .header
        }
        dataSource.supplementaryViewProvider = { collectionView, _, indexPath in
            collectionView.dequeueConfiguredReusableSupplementary(using: headerRegistration, for: indexPath)
        }
    }

    func applySnapshot(animatingDifferences: Bool) {
        needsSnapshot = false
        let recent = store.recentItems(limit: 50)
        items = Dictionary(uniqueKeysWithValues: recent.map { ($0.id, $0) })
        var snapshot = NSDiffableDataSourceSnapshot<Section, UUID>()
        for section in Section.allCases {
            let ids = recent.filter { Section.bucket(for: $0.viewedAt) == section }.map(\.id)
            guard !ids.isEmpty else { continue }
            snapshot.appendSections([section])
            snapshot.appendItems(ids, toSection: section)
        }
        let existing = Set(dataSource.snapshot().itemIdentifiers)
        snapshot.reconfigureItems(snapshot.itemIdentifiers.filter(existing.contains))
        dataSource.apply(snapshot, animatingDifferences: animatingDifferences)
        setNeedsUpdateContentUnavailableConfiguration()
    }

    @objc private func storeDidChange(_ notification: Notification) {
        if view.window != nil {
            applySnapshot(animatingDifferences: true)
        } else {
            needsSnapshot = true
        }
    }

    // MARK: - Empty state

    override func updateContentUnavailableConfiguration(using state: UIContentUnavailableConfigurationState) {
        guard items.isEmpty else {
            contentUnavailableConfiguration = nil
            return
        }
        var configuration = UIContentUnavailableConfiguration.empty()
        configuration.image = UIImage(systemName: "clock")
        configuration.text = "No Recent Items"
        configuration.secondaryText = "Issues and pages you open will appear here."
        contentUnavailableConfiguration = configuration
    }

    // MARK: - Actions

    private func trailingSwipeActions(at indexPath: IndexPath) -> UISwipeActionsConfiguration? {
        guard let id = dataSource.itemIdentifier(for: indexPath), let item = items[id] else { return nil }
        let remove = UIContextualAction(style: .normal, title: "Remove") { [weak self] _, _, completion in
            guard let self else { return completion(false) }
            store.removeFromRecent(item, undoManager: undoManager)
            completion(true)
        }
        remove.image = UIImage(systemName: "xmark")
        remove.backgroundColor = .systemGray
        return UISwipeActionsConfiguration(actions: [remove])
    }

    // MARK: - UICollectionViewDelegate

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        false
    }

    /// The issue or page menu plus **Remove from Recent** (§4.6), with previews.
    func collectionView(_ collectionView: UICollectionView, contextMenuConfigurationForItemsAt indexPaths: [IndexPath],
                        point: CGPoint) -> UIContextMenuConfiguration? {
        guard indexPaths.count == 1, let id = dataSource.itemIdentifier(for: indexPaths[0]), let item = items[id] else { return nil }
        let remove = UIAction(title: "Remove from Recent", image: UIImage(systemName: "xmark")) { [weak self] _ in
            guard let self else { return }
            store.removeFromRecent(item, undoManager: undoManager)
        }
        switch item.kind {
        case .issue:
            return UIContextMenuConfiguration(identifier: id.uuidString as NSString, previewProvider: {
                IssuePreviewViewController(issueID: id)
            }, actionProvider: { [weak self] _ in
                guard let self, let issue = store.issue(id) else { return nil }
                let menu = IssueMenu.make(for: issue, store: store, undoManager: undoManager, includesMove: false, handlers: .init(
                    open: { [weak self] in self?.open(item) },
                    edit: { [weak self] in
                        guard let self else { return }
                        SheetPresentation.present(IssueEditorViewController(projectID: issue.projectId, issueID: id), from: self)
                    },
                    managePeople: { [weak self] in self?.navigationController?.pushViewController(PeopleViewController(), animated: true) }))
                return menu.replacingChildren(menu.children + [UIMenu(options: .displayInline, children: [remove])])
            })
        case .page:
            let cell = collectionView.cellForItem(at: indexPaths[0])
            return UIContextMenuConfiguration(identifier: id.uuidString as NSString, previewProvider: {
                PagePreviewViewController(pageID: id)
            }, actionProvider: { [weak self] _ in
                guard let self, let page = store.page(id) else { return nil }
                let menu = PageMenu.make(for: page, store: store, undoManager: undoManager, handlers: .init(
                    open: { [weak self] in self?.open(item) },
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
                return menu.replacingChildren(menu.children + [UIMenu(options: .displayInline, children: [remove])])
            })
        }
    }

    func collectionView(_ collectionView: UICollectionView, willPerformPreviewActionForMenuWith configuration: UIContextMenuConfiguration,
                        animator: any UIContextMenuInteractionCommitAnimating) {
        guard let identifier = configuration.identifier as? String, let id = UUID(uuidString: identifier), let item = items[id] else { return }
        animator.addCompletion { [weak self] in self?.open(item) }
    }

    private func open(_ item: RecentItem) {
        let destination: UIViewController
        switch item.kind {
        case .issue: destination = IssueDetailViewController(issueID: item.id)
        case .page: destination = PageViewController(pageID: item.id)
        }
        navigationController?.pushViewController(destination, animated: true)
    }

    /// Pushes the item onto this tab's stack.
    func collectionView(_ collectionView: UICollectionView, performPrimaryActionForItemAt indexPath: IndexPath) {
        guard let id = dataSource.itemIdentifier(for: indexPath), let item = items[id] else { return }
        open(item)
    }
}
