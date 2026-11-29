import UIKit

/// The hub for one project (§4.5): status at a glance, and the way to Board, Backlog and Pages.
/// Each project tab's view controller. A plain view controller, never a navigation controller,
/// so it can be pushed onto the Projects group's managing navigation stack.
final class ProjectHomeViewController: UIViewController, UICollectionViewDelegate {
    enum Section: Hashable {
        case summary, work, dueSoon, inProgress, recentPages

        var headerTitle: String? {
            switch self {
            case .summary, .work: return nil
            case .dueSoon: return "Due Soon"
            case .inProgress: return "In Progress"
            case .recentPages: return "Recent Pages"
            }
        }
    }

    enum Item: Hashable {
        case summary
        case board, backlog, pages
        /// An issue can be both due soon and in progress, so rows carry their section.
        case dueSoonIssue(UUID)
        case inProgressIssue(UUID)
        case page(UUID)
    }

    let projectID: UUID
    private let store = Store.shared
    private var collectionView: UICollectionView!
    private var dataSource: UICollectionViewDiffableDataSource<Section, Item>!

    init(projectID: UUID) {
        self.projectID = projectID
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    /// The screen takes first responder when it appears, so its key commands and the root's
    /// ⌘Z / shake to undo (§4.1.7) have a responder chain to travel.
    override var canBecomeFirstResponder: Bool { true }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        becomeFirstResponder()
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        // A tab root: `.automatic` (§7.3) resolves to inline on iPadOS 18 with `.tabSidebar`; see NOTES.md.
        navigationItem.largeTitleDisplayMode = .always
        configureNavigationItem()
        configureCollectionView()
        configureDataSource()
        applySnapshot(animatingDifferences: false)
        NotificationCenter.default.addObserver(self, selector: #selector(storeDidChange(_:)), name: Store.didChangeNotification, object: store)
    }

    // MARK: - Setup

    private func configureNavigationItem() {
        title = store.project(projectID)?.name
        let addMenu = UIMenu(children: [
            UIAction(title: "New Issue", image: UIImage(systemName: "plus")) { [weak self] _ in
                self?.presentIssueEditor(issueID: nil)
            },
            UIAction(title: "New Page", image: UIImage(systemName: "doc.badge.plus")) { [weak self] _ in
                guard let self else { return }
                PageMenu.presentNewPageAlert(in: projectID, parentID: nil, from: self, store: store)
            },
        ])
        let addButton = UIBarButtonItem(image: UIImage(systemName: "plus"), menu: addMenu)
        addButton.accessibilityLabel = "Add"
        let moreMenu = UIMenu(children: [
            UIAction(title: "Edit Project…", image: UIImage(systemName: "pencil")) { [weak self] _ in
                self?.editProject()
            },
            UIAction(title: "Archive Project", image: UIImage(systemName: "archivebox")) { [weak self] _ in
                self?.archiveProject()
            },
        ])
        let moreButton = UIBarButtonItem(image: UIImage(systemName: "ellipsis.circle"), menu: moreMenu)
        moreButton.accessibilityLabel = "More"
        // Visual order left to right: Add, More.
        navigationItem.rightBarButtonItems = [moreButton, addButton]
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
        UICollectionViewCompositionalLayout { [weak self] sectionIndex, environment in
            let section = self?.dataSource?.sectionIdentifier(for: sectionIndex)
            var configuration = UICollectionLayoutListConfiguration(appearance: .insetGrouped)
            configuration.headerMode = section?.headerTitle == nil ? .none : .supplementary
            configuration.leadingSwipeActionsConfigurationProvider = { indexPath in
                self?.leadingSwipeActions(at: indexPath)
            }
            configuration.trailingSwipeActionsConfigurationProvider = { indexPath in
                self?.trailingSwipeActions(at: indexPath)
            }
            let layoutSection = NSCollectionLayoutSection.list(using: configuration, layoutEnvironment: environment)
            layoutSection.contentInsetsReference = .readableContent
            return layoutSection
        }
    }

    private func configureDataSource() {
        let summaryRegistration = UICollectionView.CellRegistration<ProjectSummaryCell, Item> { [weak self] cell, _, _ in
            self?.configureSummary(cell)
        }

        let workRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, Item> { [weak self] cell, _, item in
            guard let self, let project = store.project(projectID) else { return }
            var content = UIListContentConfiguration.valueCell()
            switch item {
            case .board:
                content.image = UIImage(systemName: "rectangle.split.3x1")
                content.text = "Board"
                content.secondaryText = String(store.issues(inProject: projectID).count)
            case .backlog:
                content.image = UIImage(systemName: "list.number")
                content.text = "Backlog"
                content.secondaryText = String(store.openIssueCount(inProject: projectID))
            case .pages:
                content.image = UIImage(systemName: "doc.on.doc")
                content.text = "Pages"
                content.secondaryText = String(store.pages(inProject: projectID).count)
            default:
                break
            }
            content.imageProperties.tintColor = project.color.uiColor
            cell.contentConfiguration = content
            cell.accessories = [.disclosureIndicator()]
        }

        let issueRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, UUID> { [weak self] cell, _, issueID in
            guard let self, let issue = store.issue(issueID) else { return }
            IssueRow.configure(cell, issue: issue, context: .projectHome, store: store)
        }

        let pageRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, UUID> { [weak self] cell, _, pageID in
            guard let self, let page = store.page(pageID) else { return }
            PageRow.configure(cell, page: page, context: .projectHome, store: store)
        }

        dataSource = UICollectionViewDiffableDataSource<Section, Item>(collectionView: collectionView) { collectionView, indexPath, item in
            switch item {
            case .summary:
                return collectionView.dequeueConfiguredReusableCell(using: summaryRegistration, for: indexPath, item: item)
            case .board, .backlog, .pages:
                return collectionView.dequeueConfiguredReusableCell(using: workRegistration, for: indexPath, item: item)
            case .dueSoonIssue(let id), .inProgressIssue(let id):
                return collectionView.dequeueConfiguredReusableCell(using: issueRegistration, for: indexPath, item: id)
            case .page(let id):
                return collectionView.dequeueConfiguredReusableCell(using: pageRegistration, for: indexPath, item: id)
            }
        }

        let headerRegistration = UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
            elementKind: UICollectionView.elementKindSectionHeader
        ) { [weak self] header, _, indexPath in
            var content = UIListContentConfiguration.header()
            content.text = self?.dataSource.sectionIdentifier(for: indexPath.section)?.headerTitle
            header.contentConfiguration = content
            header.accessibilityTraits = .header
        }
        dataSource.supplementaryViewProvider = { collectionView, _, indexPath in
            collectionView.dequeueConfiguredReusableSupplementary(using: headerRegistration, for: indexPath)
        }
    }

    private func configureSummary(_ cell: ProjectSummaryCell) {
        guard let project = store.project(projectID) else { return }
        let issues = store.issues(inProject: projectID)
        let done = issues.filter { $0.status == .done }.count
        var content = UIListContentConfiguration.subtitleCell()
        content.image = ProjectTile.image(symbolName: project.symbolName, color: project.color,
                                          size: ProjectTile.scaledListSize(for: cell.traitCollection))
        if project.summary.isEmpty {
            content.text = "No summary"
            content.textProperties.color = .tertiaryLabel
        } else {
            content.text = project.summary
        }
        content.secondaryText = issues.isEmpty ? "No issues yet" : "\(done) of \(issues.count) done · \(dueSoonIssues().count) due soon"
        content.secondaryTextProperties.color = .secondaryLabel
        cell.listContentView.configuration = content
        cell.progressView.progressTintColor = project.color.uiColor
        cell.progressView.progress = issues.isEmpty ? 0 : Float(done) / Float(issues.count)
        cell.progressView.accessibilityLabel = "Progress"
        cell.progressView.accessibilityValue = "\(done) of \(issues.count) done"
        cell.backgroundConfiguration = .listCell()
    }

    // MARK: - Data

    /// Open issues overdue or due within 7 days, by due date (§4.5).
    private func dueSoonIssues(today: Date = Date(), calendar: Calendar = .current) -> [Issue] {
        let start = calendar.startOfDay(for: today)
        guard let limit = calendar.date(byAdding: .day, value: 7, to: start) else { return [] }
        return store.issues(inProject: projectID)
            .compactMap { issue -> (Issue, Date)? in
                guard issue.status.isOpen, let due = issue.dueDate.flatMap({ DateOnly.date(from: $0, calendar: calendar) }),
                      due <= limit else { return nil }
                return (issue, due)
            }
            .sorted { $0.1 < $1.1 }
            .map(\.0)
    }

    func applySnapshot(animatingDifferences: Bool) {
        guard store.project(projectID) != nil else { return }
        var snapshot = NSDiffableDataSourceSnapshot<Section, Item>()
        snapshot.appendSections([.summary, .work])
        snapshot.appendItems([.summary], toSection: .summary)
        snapshot.appendItems([.board, .backlog, .pages], toSection: .work)

        let dueSoon = dueSoonIssues().prefix(5)
        if !dueSoon.isEmpty {
            snapshot.appendSections([.dueSoon])
            snapshot.appendItems(dueSoon.map { .dueSoonIssue($0.id) }, toSection: .dueSoon)
        }
        let inProgress = store.issues(inProject: projectID).filter { $0.status == .inProgress }.prefix(5)
        if !inProgress.isEmpty {
            snapshot.appendSections([.inProgress])
            snapshot.appendItems(inProgress.map { .inProgressIssue($0.id) }, toSection: .inProgress)
        }
        let pages = store.pages(inProject: projectID)
            .sorted { ($0.lastViewedAt ?? $0.updatedAt) > ($1.lastViewedAt ?? $1.updatedAt) }
            .prefix(3)
        if !pages.isEmpty {
            snapshot.appendSections([.recentPages])
            snapshot.appendItems(pages.map { .page($0.id) }, toSection: .recentPages)
        }

        let existing = Set(dataSource.snapshot().itemIdentifiers)
        snapshot.reconfigureItems(snapshot.itemIdentifiers.filter(existing.contains))
        dataSource.apply(snapshot, animatingDifferences: animatingDifferences)
    }

    @objc private func storeDidChange(_ notification: Notification) {
        title = store.project(projectID)?.name
        applySnapshot(animatingDifferences: view.window != nil)
    }

    // MARK: - Actions

    private func editProject() {
        SheetPresentation.present(ProjectEditorViewController(projectID: projectID), from: self)
    }

    private func presentIssueEditor(issueID: UUID?) {
        SheetPresentation.present(IssueEditorViewController(projectID: projectID, issueID: issueID), from: self)
    }

    private func archiveProject() {
        store.archiveProject(projectID, undoManager: undoManager)
    }

    /// The issue menu without Move to Top / Bottom, and the page menu, with previews (§4.5).
    func collectionView(_ collectionView: UICollectionView, contextMenuConfigurationForItemsAt indexPaths: [IndexPath],
                        point: CGPoint) -> UIContextMenuConfiguration? {
        guard indexPaths.count == 1 else { return nil }
        if case .page(let pageID) = dataSource.itemIdentifier(for: indexPaths[0]) {
            return pageContextMenu(for: pageID, sourceView: collectionView.cellForItem(at: indexPaths[0]))
        }
        guard let id = issueID(at: indexPaths[0]) else { return nil }
        return UIContextMenuConfiguration(identifier: id.uuidString as NSString, previewProvider: {
            IssuePreviewViewController(issueID: id)
        }, actionProvider: { [weak self] _ in
            guard let self, let issue = store.issue(id) else { return nil }
            return IssueMenu.make(for: issue, store: store, undoManager: undoManager, includesMove: false, handlers: .init(
                open: { [weak self] in self?.navigationController?.pushViewController(IssueDetailViewController(issueID: id), animated: true) },
                edit: { [weak self] in self?.presentIssueEditor(issueID: id) },
                managePeople: { [weak self] in self?.navigationController?.pushViewController(PeopleViewController(), animated: true) }))
        })
    }

    private func pageContextMenu(for pageID: UUID, sourceView: UIView?) -> UIContextMenuConfiguration {
        UIContextMenuConfiguration(identifier: "page:\(pageID.uuidString)" as NSString, previewProvider: {
            PagePreviewViewController(pageID: pageID)
        }, actionProvider: { [weak self] _ in
            guard let self, let page = store.page(pageID) else { return nil }
            return PageMenu.make(for: page, store: store, undoManager: undoManager, handlers: .init(
                open: { [weak self] in self?.navigationController?.pushViewController(PageViewController(pageID: pageID), animated: true) },
                rename: nil,
                newChild: { [weak self] in
                    guard let self else { return }
                    PageMenu.presentNewPageAlert(in: projectID, parentID: pageID, from: self, store: store)
                },
                move: { [weak self] in self.map { PageMenu.presentMoveSheet(pageID, from: $0) } },
                delete: { [weak self] in
                    guard let self else { return }
                    PageMenu.confirmDelete(pageID, from: self, sourceView: sourceView, store: store)
                }))
        })
    }

    func collectionView(_ collectionView: UICollectionView, willPerformPreviewActionForMenuWith configuration: UIContextMenuConfiguration,
                        animator: any UIContextMenuInteractionCommitAnimating) {
        guard let identifier = configuration.identifier as? String else { return }
        let destination: UIViewController
        if identifier.hasPrefix("page:"), let id = UUID(uuidString: String(identifier.dropFirst(5))) {
            destination = PageViewController(pageID: id)
        } else if let id = UUID(uuidString: identifier) {
            destination = IssueDetailViewController(issueID: id)
        } else {
            return
        }
        animator.addCompletion { [weak self] in
            self?.navigationController?.pushViewController(destination, animated: true)
        }
    }

    private func issueID(at indexPath: IndexPath) -> UUID? {
        switch dataSource.itemIdentifier(for: indexPath) {
        case .dueSoonIssue(let id), .inProgressIssue(let id): return id
        default: return nil
        }
    }

    private func leadingSwipeActions(at indexPath: IndexPath) -> UISwipeActionsConfiguration? {
        guard let issue = issueID(at: indexPath).flatMap(store.issue) else { return nil }
        return IssueSwipeActions.leading(for: issue, undoManager: undoManager, store: store)
    }

    private func trailingSwipeActions(at indexPath: IndexPath) -> UISwipeActionsConfiguration? {
        guard let issue = issueID(at: indexPath).flatMap(store.issue) else { return nil }
        return IssueSwipeActions.trailing(for: issue, undoManager: undoManager, store: store)
    }

    // MARK: - UICollectionViewDelegate

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        false
    }

    func collectionView(_ collectionView: UICollectionView, canPerformPrimaryActionForItemAt indexPath: IndexPath) -> Bool {
        dataSource.itemIdentifier(for: indexPath) != .summary
    }

    func collectionView(_ collectionView: UICollectionView, performPrimaryActionForItemAt indexPath: IndexPath) {
        let destination: UIViewController
        switch dataSource.itemIdentifier(for: indexPath) {
        case .board: destination = BoardViewController(projectID: projectID)
        case .backlog: destination = BacklogViewController(projectID: projectID)
        case .pages: destination = PagesViewController(projectID: projectID)
        case .dueSoonIssue(let id), .inProgressIssue(let id): destination = IssueDetailViewController(issueID: id)
        case .page(let id): destination = PageViewController(pageID: id)
        case .summary, nil: return
        }
        navigationController?.pushViewController(destination, animated: true)
    }

    // MARK: - Keyboard (iPad)

    override var keyCommands: [UIKeyCommand]? {
        [
            UIKeyCommand(title: "Board", action: #selector(showBoardCommand), input: "1", modifierFlags: .command),
            UIKeyCommand(title: "Backlog", action: #selector(showBacklogCommand), input: "2", modifierFlags: .command),
            UIKeyCommand(title: "Pages", action: #selector(showPagesCommand), input: "3", modifierFlags: .command),
            UIKeyCommand(title: "New Issue", action: #selector(newIssueCommand), input: "n", modifierFlags: .command),
            UIKeyCommand(title: "Edit Project…", action: #selector(editProjectCommand), input: "e", modifierFlags: .command),
        ]
    }

    @objc private func showBoardCommand() { navigationController?.pushViewController(BoardViewController(projectID: projectID), animated: true) }
    @objc private func showBacklogCommand() { navigationController?.pushViewController(BacklogViewController(projectID: projectID), animated: true) }
    @objc private func showPagesCommand() { navigationController?.pushViewController(PagesViewController(projectID: projectID), animated: true) }
    @objc private func newIssueCommand() { presentIssueEditor(issueID: nil) }
    @objc private func editProjectCommand() { editProject() }
}
