import UIKit

/// A project's work by status (§4.9). The one custom layout (D15, §1.6 #1): a compositional
/// layout whose three items are column cells, each hosting its own vertical collection view.
/// - compact: one column paged into view (`.groupPagingCentered`), a segmented title control;
/// - regular, three 260 pt columns fit: side by side;
/// - regular, they don't fit: 260 pt columns scrolling horizontally.
///
/// Every move route gives the same data result: drag and drop (status and rank from the drop
/// position), the Status menu, VoiceOver custom actions and ⌥⌘← / ⌥⌘→ (status, keeping rank).
final class BoardViewController: UIViewController, UICollectionViewDelegate, UICollectionViewDragDelegate,
    UICollectionViewDropDelegate {
    let projectID: UUID
    private let store = Store.shared
    private var boardView: UICollectionView!
    private var dataSource: UICollectionViewDiffableDataSource<Int, IssueStatus>!
    private var filter: IssueFilter
    private var columnCells: [IssueStatus: BoardColumnCell] = [:]
    /// The anchor column: the one centred in compact, kept across width changes (§3.4).
    private var centeredStatus: IssueStatus = .todo {
        didSet { updateScrollsToTop() }
    }
    private var focusedIssueID: UUID?
    private var filterButton: UIBarButtonItem!
    private var addButton: UIBarButtonItem!
    private lazy var segmentedControl = UISegmentedControl(frame: .zero, actions: IssueStatus.allCases.map { status in
        UIAction(title: status.title) { [weak self] _ in self?.showColumn(status, animated: true) }
    })

    private var dragContext: String { "board.\(projectID.uuidString)" }
    private static let minimumColumnWidth: CGFloat = 260
    private static let accessibilityColumnWidth: CGFloat = 340

    init(projectID: UUID) {
        self.projectID = projectID
        self.filter = IssueFilter.load(key: Self.filterKey(projectID))
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    private static func filterKey(_ projectID: UUID) -> String { "board.filter.\(projectID.uuidString)" }

    /// The screen takes first responder when it appears, so its key commands and the root's
    /// ⌘Z / shake to undo (§4.1.7) have a responder chain to travel.
    override var canBecomeFirstResponder: Bool { true }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        becomeFirstResponder()
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Board"
        navigationItem.largeTitleDisplayMode = .never
        view.backgroundColor = .systemGroupedBackground
        filterButton = IssueFilterMenu.makeButton(store: store, current: { [weak self] in self?.filter ?? IssueFilter() }) { [weak self] filter in
            self?.setFilter(filter)
        }
        addButton = UIBarButtonItem(systemItem: .add, primaryAction: UIAction { [weak self] _ in
            self?.presentEditor(status: .todo)
        })
        addButton.accessibilityLabel = "New Issue"
        configureBoardView()
        configureDataSource()
        updateNavigationItem()
        applySnapshot(animatingDifferences: false)
        NotificationCenter.default.addObserver(self, selector: #selector(storeDidChange(_:)), name: Store.didChangeNotification, object: store)
        registerForTraitChanges([UITraitHorizontalSizeClass.self]) { (self: Self, _: UITraitCollection) in
            self.updateNavigationItem()
            // Keep the anchor column in view when the layout switches between paging and side by side.
            DispatchQueue.main.async { self.showColumn(self.centeredStatus, animated: false) }
        }
    }

    // MARK: - Setup

    /// Compact: the segmented control as the title, then the filter. Regular: "Board", plus and filter.
    private func updateNavigationItem() {
        if traitCollection.horizontalSizeClass == .compact {
            navigationItem.titleView = segmentedControl
            segmentedControl.selectedSegmentIndex = IssueStatus.allCases.firstIndex(of: centeredStatus) ?? 0
            navigationItem.rightBarButtonItems = [filterButton]
        } else {
            navigationItem.titleView = nil
            // Visual order left to right: plus, filter.
            navigationItem.rightBarButtonItems = [filterButton, addButton]
        }
    }

    private func configureBoardView() {
        boardView = UICollectionView(frame: .zero, collectionViewLayout: makeLayout())
        boardView.backgroundColor = .clear
        boardView.alwaysBounceVertical = false
        boardView.contentInsetAdjustmentBehavior = .never
        boardView.delegate = self
        boardView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(boardView)
        let safeArea = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            boardView.topAnchor.constraint(equalTo: safeArea.topAnchor),
            boardView.leadingAnchor.constraint(equalTo: safeArea.leadingAnchor),
            boardView.trailingAnchor.constraint(equalTo: safeArea.trailingAnchor),
            boardView.bottomAnchor.constraint(equalTo: safeArea.bottomAnchor),
        ])
    }

    /// THE custom layout (§4.9): one section of three column items.
    private func makeLayout() -> UICollectionViewLayout {
        UICollectionViewCompositionalLayout { [weak self] _, environment in
            let traits = environment.traitCollection
            let minimumWidth = traits.preferredContentSizeCategory.isAccessibilityCategory ? Self.accessibilityColumnWidth : Self.minimumColumnWidth
            var insets = NSDirectionalEdgeInsets(top: 8, leading: 16, bottom: 8, trailing: 16)
            let spacing: CGFloat = 12
            let width = environment.container.effectiveContentSize.width
            let fullHeight = NSCollectionLayoutDimension.fractionalHeight(1)
            let section: NSCollectionLayoutSection
            if traits.horizontalSizeClass == .compact {
                // One column, min(container − 48, 360) wide, paged into the centre.
                let columnWidth = min(width - 48, 360)
                let item = NSCollectionLayoutItem(layoutSize: NSCollectionLayoutSize(widthDimension: .fractionalWidth(1), heightDimension: fullHeight))
                let group = NSCollectionLayoutGroup.horizontal(
                    layoutSize: NSCollectionLayoutSize(widthDimension: .absolute(columnWidth), heightDimension: fullHeight), subitems: [item])
                section = NSCollectionLayoutSection(group: group)
                section.orthogonalScrollingBehavior = .groupPagingCentered
                section.interGroupSpacing = spacing
                insets.leading = max(16, (width - columnWidth) / 2)
                insets.trailing = insets.leading
                section.visibleItemsInvalidationHandler = { items, offset, environment in
                    self?.updateCenteredColumn(items: items, offset: offset, environment: environment)
                }
            } else if width - insets.leading - insets.trailing >= 3 * minimumWidth + 2 * spacing {
                // Three columns side by side, a third each; the 12 pt gaps come from the items' insets.
                let item = NSCollectionLayoutItem(layoutSize: NSCollectionLayoutSize(widthDimension: .fractionalWidth(1 / 3), heightDimension: fullHeight))
                item.contentInsets = NSDirectionalEdgeInsets(top: 0, leading: spacing / 2, bottom: 0, trailing: spacing / 2)
                let group = NSCollectionLayoutGroup.horizontal(
                    layoutSize: NSCollectionLayoutSize(widthDimension: .fractionalWidth(1), heightDimension: fullHeight), subitems: [item])
                section = NSCollectionLayoutSection(group: group)
                insets.leading -= spacing / 2
                insets.trailing -= spacing / 2
            } else {
                // Doesn't fit: 260 pt columns scrolling horizontally.
                let item = NSCollectionLayoutItem(layoutSize: NSCollectionLayoutSize(widthDimension: .fractionalWidth(1), heightDimension: fullHeight))
                let group = NSCollectionLayoutGroup.horizontal(
                    layoutSize: NSCollectionLayoutSize(widthDimension: .absolute(minimumWidth), heightDimension: fullHeight), subitems: [item])
                section = NSCollectionLayoutSection(group: group)
                section.orthogonalScrollingBehavior = .continuous
                section.interGroupSpacing = spacing
            }
            section.contentInsets = insets
            return section
        }
    }

    private func configureDataSource() {
        let columnRegistration = UICollectionView.CellRegistration<BoardColumnCell, IssueStatus> { [weak self] cell, _, status in
            self?.configureColumn(cell, status: status)
        }
        dataSource = UICollectionViewDiffableDataSource<Int, IssueStatus>(collectionView: boardView) { collectionView, indexPath, status in
            collectionView.dequeueConfiguredReusableCell(using: columnRegistration, for: indexPath, item: status)
        }
    }

    private func configureColumn(_ cell: BoardColumnCell, status: IssueStatus) {
        columnCells = columnCells.filter { $0.value !== cell }
        columnCells[status] = cell
        cell.configure(status: status)
        cell.configureCard = { [weak self] card, issueID in self?.configureCard(card, issueID: issueID) }
        cell.addIssue = { [weak self] status in self?.presentEditor(status: status) }
        cell.columnView.delegate = self
        cell.columnView.dragDelegate = self
        updateScrollsToTop()
        cell.columnView.dropDelegate = self
        cell.applySnapshot(issueIDs: issueIDs(in: status), isFiltered: filter.isActive, animatingDifferences: false)
    }

    private func configureCard(_ card: IssueCardCell, issueID: UUID) {
        guard let issue = store.issue(issueID) else { return }
        card.contentConfiguration = IssueCardContentConfiguration.make(for: issue, store: store)
        card.accessibilityLabel = "\(store.key(for: issue)), \(issue.type.title), \(issue.title)"
        var value = [issue.status.title]
        if issue.priority != .none { value.append("\(issue.priority.title) priority") }
        if let person = issue.assigneeId.flatMap(store.person) { value.append("assigned to \(person.name)") }
        card.accessibilityValue = value.joined(separator: ", ")
        card.accessibilityCustomActions = accessibilityActions(for: issue)
    }

    /// The column's cards by rank, through the filter.
    private func issueIDs(in status: IssueStatus) -> [UUID] {
        store.issues(inProject: projectID).filter { $0.status == status && filter.matches($0) }.map(\.id)
    }

    func applySnapshot(animatingDifferences: Bool) {
        var snapshot = NSDiffableDataSourceSnapshot<Int, IssueStatus>()
        snapshot.appendSections([0])
        snapshot.appendItems(IssueStatus.allCases)
        dataSource.apply(snapshot, animatingDifferences: animatingDifferences)
        applyColumnSnapshots(animatingDifferences: animatingDifferences)
    }

    private func applyColumnSnapshots(animatingDifferences: Bool) {
        for (status, cell) in columnCells {
            cell.applySnapshot(issueIDs: issueIDs(in: status), isFiltered: filter.isActive, animatingDifferences: animatingDifferences)
        }
        let isEmpty = store.issues(inProject: projectID).isEmpty
        boardView.isHidden = isEmpty
        setNeedsUpdateContentUnavailableConfiguration()
    }

    @objc private func storeDidChange(_ notification: Notification) {
        applyColumnSnapshots(animatingDifferences: view.window != nil)
    }

    private func setFilter(_ filter: IssueFilter) {
        self.filter = filter
        filter.save(key: Self.filterKey(projectID))
        IssueFilterMenu.update(filterButton, filter: filter)
        applyColumnSnapshots(animatingDifferences: true)
    }

    override func updateContentUnavailableConfiguration(using state: UIContentUnavailableConfigurationState) {
        guard store.issues(inProject: projectID).isEmpty else {
            contentUnavailableConfiguration = nil
            return
        }
        var configuration = UIContentUnavailableConfiguration.empty()
        configuration.image = UIImage(systemName: "rectangle.split.3x1")
        configuration.text = "No Issues"
        configuration.secondaryText = "Create an issue and it appears in To Do."
        var button = UIButton.Configuration.filled()
        button.title = "New Issue"
        configuration.button = button
        configuration.buttonProperties.primaryAction = UIAction { [weak self] _ in self?.presentEditor(status: .todo) }
        contentUnavailableConfiguration = configuration
    }

    // MARK: - Columns (compact paging)

    /// Tracks the centred column for the segmented title (`visibleItemsInvalidationHandler`).
    private func updateCenteredColumn(items: [any NSCollectionLayoutVisibleItem], offset: CGPoint, environment: any NSCollectionLayoutEnvironment) {
        let center = offset.x + environment.container.contentSize.width / 2
        guard let nearest = items.min(by: { abs($0.frame.midX - center) < abs($1.frame.midX - center) }),
              IssueStatus.allCases.indices.contains(nearest.indexPath.item) else { return }
        let status = IssueStatus.allCases[nearest.indexPath.item]
        guard status != centeredStatus else { return }
        centeredStatus = status
        DispatchQueue.main.async { [weak self] in
            self?.segmentedControl.selectedSegmentIndex = nearest.indexPath.item
        }
    }

    /// A status-bar tap scrolls one scroll view only when exactly one has `scrollsToTop` (§6 row 38):
    /// the centred column's.
    private func updateScrollsToTop() {
        boardView?.scrollsToTop = false
        for (status, cell) in columnCells {
            cell.columnView.scrollsToTop = status == centeredStatus
        }
    }

    /// Pages to a column (tapping a segment, after a move). Not animated with Reduce Motion.
    private func showColumn(_ status: IssueStatus, animated: Bool) {
        guard let item = IssueStatus.allCases.firstIndex(of: status), dataSource.snapshot().numberOfItems > item else { return }
        centeredStatus = status
        boardView.scrollToItem(at: IndexPath(item: item, section: 0), at: .centeredHorizontally,
                               animated: animated && !UIAccessibility.isReduceMotionEnabled)
    }

    private func status(of columnView: UICollectionView) -> IssueStatus? {
        columnCells.first { $0.value.columnView === columnView }?.key
    }

    private func issueID(in columnView: UICollectionView, at indexPath: IndexPath) -> UUID? {
        columnCells.first { $0.value.columnView === columnView }?.value.dataSource.itemIdentifier(for: indexPath)
    }

    // MARK: - Moves (every route, §4.9)

    /// Status by menu, VoiceOver or keyboard: keeps rank (D8).
    private func move(_ issueID: UUID, to status: IssueStatus) {
        guard let issue = store.issue(issueID), issue.status != status else { return }
        store.setStatus(status, forIssue: issueID, undoManager: undoManager)
        didMove(issueID)
    }

    /// Move Up / Move Down swap with the visible neighbour in the column.
    private func moveWithinColumn(_ issueID: UUID, by offset: Int) {
        guard let issue = store.issue(issueID) else { return }
        var ids = issueIDs(in: issue.status)
        guard let index = ids.firstIndex(of: issueID), ids.indices.contains(index + offset) else { return }
        ids.remove(at: index)
        let newIndex = index + offset
        store.moveIssues([issueID], after: newIndex > 0 ? ids[newIndex - 1] : nil, before: newIndex < ids.count ? ids[newIndex] : nil,
                         actionName: "Move Issue", undoManager: undoManager)
        didMove(issueID)
    }

    /// Pages to the card in compact and announces "MOB-4 moved to In Progress, position 1 of 3".
    private func didMove(_ issueID: UUID) {
        guard let issue = store.issue(issueID) else { return }
        let ids = issueIDs(in: issue.status)
        if traitCollection.horizontalSizeClass == .compact && issue.status != centeredStatus {
            showColumn(issue.status, animated: true)
        }
        if let position = ids.firstIndex(of: issueID) {
            UIAccessibility.post(notification: .announcement,
                                 argument: "\(store.key(for: issue)) moved to \(issue.status.title), position \(position + 1) of \(ids.count)")
        }
    }

    /// VoiceOver: "Move to To Do / In Progress / Done" (the two that apply), Move Up, Move Down, Open.
    private func accessibilityActions(for issue: Issue) -> [UIAccessibilityCustomAction] {
        let issueID = issue.id
        var actions = IssueStatus.allCases.filter { $0 != issue.status }.map { status in
            UIAccessibilityCustomAction(name: "Move to \(status.title)") { [weak self] _ in
                self?.move(issueID, to: status)
                return true
            }
        }
        actions.append(UIAccessibilityCustomAction(name: "Move Up") { [weak self] _ in
            self?.moveWithinColumn(issueID, by: -1)
            return true
        })
        actions.append(UIAccessibilityCustomAction(name: "Move Down") { [weak self] _ in
            self?.moveWithinColumn(issueID, by: 1)
            return true
        })
        actions.append(UIAccessibilityCustomAction(name: "Open") { [weak self] _ in
            self?.openIssue(issueID)
            return true
        })
        return actions
    }

    // MARK: - Actions

    private func presentEditor(status: IssueStatus) {
        SheetPresentation.present(IssueEditorViewController(projectID: projectID, draft: IssueDraft(status: status)), from: self)
    }

    private func openIssue(_ issueID: UUID) {
        navigationController?.pushViewController(IssueDetailViewController(issueID: issueID), animated: true)
    }

    // MARK: - UICollectionViewDelegate (column views)

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        false
    }

    func collectionView(_ collectionView: UICollectionView, canPerformPrimaryActionForItemAt indexPath: IndexPath) -> Bool {
        collectionView !== boardView
    }

    /// Tapping a card pushes Issue Detail.
    func collectionView(_ collectionView: UICollectionView, performPrimaryActionForItemAt indexPath: IndexPath) {
        guard collectionView !== boardView, let id = issueID(in: collectionView, at: indexPath) else { return }
        openIssue(id)
    }

    func collectionView(_ collectionView: UICollectionView, didUpdateFocusIn context: UICollectionViewFocusUpdateContext,
                        with coordinator: UIFocusAnimationCoordinator) {
        guard collectionView !== boardView else { return }
        focusedIssueID = context.nextFocusedIndexPath.flatMap { issueID(in: collectionView, at: $0) }
    }

    /// The issue menu with preview; its **Status ▸** is the menu route between columns.
    func collectionView(_ collectionView: UICollectionView, contextMenuConfigurationForItemsAt indexPaths: [IndexPath],
                        point: CGPoint) -> UIContextMenuConfiguration? {
        guard collectionView !== boardView, indexPaths.count == 1, let id = issueID(in: collectionView, at: indexPaths[0]) else { return nil }
        return UIContextMenuConfiguration(identifier: id.uuidString as NSString, previewProvider: {
            IssuePreviewViewController(issueID: id)
        }, actionProvider: { [weak self] _ in
            guard let self, let issue = store.issue(id) else { return nil }
            return IssueMenu.make(for: issue, store: store, undoManager: undoManager, includesMove: true, handlers: .init(
                open: { [weak self] in self?.openIssue(id) },
                edit: { [weak self] in
                    guard let self else { return }
                    SheetPresentation.present(IssueEditorViewController(projectID: projectID, issueID: id), from: self)
                },
                managePeople: { [weak self] in self?.navigationController?.pushViewController(PeopleViewController(), animated: true) },
                statusChanged: { [weak self] _ in self?.didMove(id) }))
        })
    }

    func collectionView(_ collectionView: UICollectionView, willPerformPreviewActionForMenuWith configuration: UIContextMenuConfiguration,
                        animator: any UIContextMenuInteractionCommitAnimating) {
        guard let identifier = configuration.identifier as? String, let id = UUID(uuidString: identifier) else { return }
        animator.addCompletion { [weak self] in self?.openIssue(id) }
    }

    // MARK: - Drag and drop (the core interaction)

    private func dragItem(in collectionView: UICollectionView, at indexPath: IndexPath, session: UIDragSession) -> UIDragItem? {
        guard let id = issueID(in: collectionView, at: indexPath), let issue = store.issue(id) else { return nil }
        let item = UIDragItem(itemProvider: NSItemProvider(object: "\(store.key(for: issue)) \(issue.title)" as NSString))
        item.localObject = id
        session.localContext = dragContext
        return item
    }

    func collectionView(_ collectionView: UICollectionView, itemsForBeginning session: UIDragSession, at indexPath: IndexPath) -> [UIDragItem] {
        dragItem(in: collectionView, at: indexPath, session: session).map { [$0] } ?? []
    }

    /// Tapping other cards during a drag adds them.
    func collectionView(_ collectionView: UICollectionView, itemsForAddingTo session: UIDragSession, at indexPath: IndexPath,
                        point: CGPoint) -> [UIDragItem] {
        guard let id = issueID(in: collectionView, at: indexPath),
              !session.items.contains(where: { $0.localObject as? UUID == id }) else { return [] }
        return dragItem(in: collectionView, at: indexPath, session: session).map { [$0] } ?? []
    }

    func collectionView(_ collectionView: UICollectionView, dragPreviewParametersForItemAt indexPath: IndexPath) -> UIDragPreviewParameters? {
        roundedPreviewParameters(in: collectionView, at: indexPath)
    }

    func collectionView(_ collectionView: UICollectionView, dropPreviewParametersForItemAt indexPath: IndexPath) -> UIDragPreviewParameters? {
        roundedPreviewParameters(in: collectionView, at: indexPath)
    }

    /// A 10 pt rounded `visiblePath`.
    private func roundedPreviewParameters(in collectionView: UICollectionView, at indexPath: IndexPath) -> UIDragPreviewParameters? {
        guard let cell = collectionView.cellForItem(at: indexPath) else { return nil }
        let parameters = UIDragPreviewParameters()
        parameters.visiblePath = UIBezierPath(roundedRect: cell.bounds, cornerRadius: 10)
        return parameters
    }

    /// Only the board's own cards: `.move` into position; anything else is forbidden.
    func collectionView(_ collectionView: UICollectionView, dropSessionDidUpdate session: UIDropSession,
                        withDestinationIndexPath destinationIndexPath: IndexPath?) -> UICollectionViewDropProposal {
        guard session.localDragSession?.localContext as? String == dragContext else {
            return UICollectionViewDropProposal(operation: .forbidden)
        }
        return UICollectionViewDropProposal(operation: .move, intent: .insertAtDestinationIndexPath)
    }

    func collectionView(_ collectionView: UICollectionView, dropSessionDidEnter session: UIDropSession) {
        guard let status = status(of: collectionView) else { return }
        columnCells[status]?.setDropHighlighted(true)
    }

    func collectionView(_ collectionView: UICollectionView, dropSessionDidExit session: UIDropSession) {
        guard let status = status(of: collectionView) else { return }
        columnCells[status]?.setDropHighlighted(false)
    }

    func collectionView(_ collectionView: UICollectionView, dropSessionDidEnd session: UIDropSession) {
        columnCells.values.forEach { $0.setDropHighlighted(false) }
    }

    /// New status = the column's status. New rank = the midpoint of the destination neighbours,
    /// moved cards excluded. One undoable "Move Issue".
    func collectionView(_ collectionView: UICollectionView, performDropWith coordinator: UICollectionViewDropCoordinator) {
        guard let status = status(of: collectionView), let column = columnCells[status] else { return }
        let ids = coordinator.items.compactMap { $0.dragItem.localObject as? UUID }
        guard !ids.isEmpty else { return }
        let order = column.dataSource.snapshot().itemIdentifiers.filter { !ids.contains($0) }
        let destination = min(coordinator.destinationIndexPath?.item ?? order.count, order.count)
        store.moveIssues(ids, after: destination > 0 ? order[destination - 1] : nil,
                         before: destination < order.count ? order[destination] : nil,
                         status: status, actionName: "Move Issue", undoManager: undoManager)
        for (offset, item) in coordinator.items.enumerated() {
            coordinator.drop(item.dragItem, toItemAt: IndexPath(item: destination + offset, section: 0))
        }
        column.setDropHighlighted(false)
        if let first = ids.first { didMove(first) }
    }

    // MARK: - Keyboard (iPad)

    override var keyCommands: [UIKeyCommand]? {
        var commands = [UIKeyCommand(title: "New Issue", action: #selector(newIssueCommand), input: "n", modifierFlags: .command)]
        if focusedIssueID != nil {
            commands += [
                UIKeyCommand(title: "Move to Previous Status", action: #selector(previousStatusCommand), input: UIKeyCommand.inputLeftArrow, modifierFlags: [.alternate, .command]),
                UIKeyCommand(title: "Move to Next Status", action: #selector(nextStatusCommand), input: UIKeyCommand.inputRightArrow, modifierFlags: [.alternate, .command]),
                UIKeyCommand(title: "Move Up", action: #selector(moveUpCommand), input: UIKeyCommand.inputUpArrow, modifierFlags: [.alternate, .command]),
                UIKeyCommand(title: "Move Down", action: #selector(moveDownCommand), input: UIKeyCommand.inputDownArrow, modifierFlags: [.alternate, .command]),
                UIKeyCommand(title: "Move to Top", action: #selector(moveToTopCommand), input: UIKeyCommand.inputUpArrow, modifierFlags: [.shift, .alternate, .command]),
                UIKeyCommand(title: "Move to Bottom", action: #selector(moveToBottomCommand), input: UIKeyCommand.inputDownArrow, modifierFlags: [.shift, .alternate, .command]),
                UIKeyCommand(title: "To Do", action: #selector(statusCommand(_:)), input: "1", modifierFlags: [.alternate, .command]),
                UIKeyCommand(title: "In Progress", action: #selector(statusCommand(_:)), input: "2", modifierFlags: [.alternate, .command]),
                UIKeyCommand(title: "Done", action: #selector(statusCommand(_:)), input: "3", modifierFlags: [.alternate, .command]),
                UIKeyCommand(title: "Edit…", action: #selector(editCommand), input: "e", modifierFlags: .command),
                UIKeyCommand(title: "Delete", action: #selector(deleteCommand), input: "\u{8}", modifierFlags: .command),
            ]
        }
        return commands
    }

    @objc private func newIssueCommand() { presentEditor(status: .todo) }

    @objc private func statusCommand(_ command: UIKeyCommand) {
        guard let id = focusedIssueID, let input = command.input, let index = Int(input) else { return }
        move(id, to: IssueStatus.allCases[index - 1])
    }

    @objc private func editCommand() {
        guard let id = focusedIssueID else { return }
        SheetPresentation.present(IssueEditorViewController(projectID: projectID, issueID: id), from: self)
    }

    @objc private func deleteCommand() {
        guard let id = focusedIssueID else { return }
        store.deleteIssue(id, undoManager: undoManager)
        UIAccessibility.post(notification: .announcement, argument: "Issue deleted. Shake or press Command-Z to undo.")
    }

    private func moveFocusedStatus(by offset: Int) {
        guard let id = focusedIssueID, let issue = store.issue(id),
              let index = IssueStatus.allCases.firstIndex(of: issue.status),
              IssueStatus.allCases.indices.contains(index + offset) else { return }
        move(id, to: IssueStatus.allCases[index + offset])
    }

    @objc private func previousStatusCommand() { moveFocusedStatus(by: -1) }
    @objc private func nextStatusCommand() { moveFocusedStatus(by: 1) }
    @objc private func moveUpCommand() { focusedIssueID.map { moveWithinColumn($0, by: -1) } }
    @objc private func moveDownCommand() { focusedIssueID.map { moveWithinColumn($0, by: 1) } }
    @objc private func moveToTopCommand() {
        guard let id = focusedIssueID else { return }
        store.moveIssueToTop(id, undoManager: undoManager)
        didMove(id)
    }

    @objc private func moveToBottomCommand() {
        guard let id = focusedIssueID else { return }
        store.moveIssueToBottom(id, undoManager: undoManager)
        didMove(id)
    }
}
