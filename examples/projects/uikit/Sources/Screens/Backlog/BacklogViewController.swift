import UIKit

/// Rank everything that isn't done, triage it fast, and capture new issues without leaving the
/// list (§4.8). A plain, full-width list of IssueRows by rank, with a quick-add row, swipes,
/// context menus with previews, a filter, drag to reorder, and a multi-select edit mode whose
/// toolbar replaces the tab bar in compact.
final class BacklogViewController: UIViewController, UICollectionViewDelegate, UICollectionViewDragDelegate,
    UICollectionViewDropDelegate, UITextFieldDelegate {
    enum Section: Hashable {
        case main
    }

    enum Item: Hashable {
        case issue(UUID)
        case quickAdd
    }

    let projectID: UUID
    private let store = Store.shared
    private var collectionView: UICollectionView!
    private var dataSource: UICollectionViewDiffableDataSource<Section, Item>!
    private var filter: IssueFilter
    private var isQuickAdding = false
    private var focusedIssueID: UUID?

    private var selectButton: UIBarButtonItem!
    private var filterButton: UIBarButtonItem!
    private var addButton: UIBarButtonItem!
    private lazy var doneButton = UIBarButtonItem(systemItem: .done, primaryAction: UIAction { [weak self] _ in
        self?.setEditing(false, animated: true)
    })
    private lazy var selectAllButton = UIBarButtonItem(title: "Select All", primaryAction: UIAction { [weak self] _ in
        self?.toggleSelectAll()
    })

    init(projectID: UUID) {
        self.projectID = projectID
        self.filter = IssueFilter.load(key: Self.filterKey(projectID))
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    private static func filterKey(_ projectID: UUID) -> String { "backlog.filter.\(projectID.uuidString)" }

    /// The screen takes first responder when it appears, so its key commands and the root's
    /// ⌘Z / shake to undo (§4.1.7) have a responder chain to travel.
    override var canBecomeFirstResponder: Bool { true }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        becomeFirstResponder()
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Backlog"
        navigationItem.largeTitleDisplayMode = .automatic
        navigationItem.backButtonTitle = "Backlog"
        view.backgroundColor = .systemBackground
        configureNavigationItem()
        configureCollectionView()
        configureDataSource()
        applySnapshot(animatingDifferences: false)
        NotificationCenter.default.addObserver(self, selector: #selector(storeDidChange(_:)), name: Store.didChangeNotification, object: store)
        NotificationCenter.default.addObserver(self, selector: #selector(keyboardDidShow(_:)), name: UIResponder.keyboardDidShowNotification, object: nil)
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        if isEditing { setEditing(false, animated: animated) }
    }

    // MARK: - Setup

    private func configureNavigationItem() {
        selectButton = UIBarButtonItem(title: "Select", primaryAction: UIAction { [weak self] _ in
            self?.setEditing(true, animated: true)
        })
        filterButton = IssueFilterMenu.makeButton(store: store, current: { [weak self] in self?.filter ?? IssueFilter() }) { [weak self] filter in
            self?.setFilter(filter)
        }
        // Tap: quick add. Long-press: New Issue with Details….
        addButton = UIBarButtonItem(primaryAction: UIAction(image: UIImage(systemName: "plus")) { [weak self] _ in
            self?.startQuickAdd()
        }, menu: UIMenu(children: [
            UIAction(title: "New Issue with Details…", image: UIImage(systemName: "square.and.pencil")) { [weak self] _ in
                self?.presentEditor(draft: IssueDraft())
            },
        ]))
        addButton.accessibilityLabel = "New Issue"
        updateNavigationItems()
    }

    private func updateNavigationItems() {
        if isEditing {
            navigationItem.rightBarButtonItems = [doneButton]
            navigationItem.leftBarButtonItem = selectAllButton
            navigationItem.hidesBackButton = true
        } else {
            // Visual order left to right: Select, filter, plus.
            navigationItem.rightBarButtonItems = [addButton, filterButton, selectButton]
            navigationItem.leftBarButtonItem = nil
            navigationItem.hidesBackButton = false
        }
    }

    private func configureCollectionView() {
        collectionView = UICollectionView(frame: .zero, collectionViewLayout: makeLayout())
        collectionView.backgroundColor = .systemBackground
        collectionView.delegate = self
        collectionView.dragDelegate = self
        collectionView.dropDelegate = self
        collectionView.dragInteractionEnabled = true
        collectionView.allowsMultipleSelectionDuringEditing = true
        collectionView.keyboardDismissMode = .interactive
        collectionView.allowsFocus = true
        collectionView.selectionFollowsFocus = false
        collectionView.remembersLastFocusedIndexPath = true
        collectionView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(collectionView)
        // The quick-add row is never hidden by the keyboard.
        NSLayoutConstraint.activate([
            collectionView.topAnchor.constraint(equalTo: view.topAnchor),
            collectionView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            collectionView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            collectionView.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor),
        ])
    }

    private func makeLayout() -> UICollectionViewLayout {
        UICollectionViewCompositionalLayout { [weak self] _, environment in
            var configuration = UICollectionLayoutListConfiguration(appearance: .plain)
            configuration.showsSeparators = true
            configuration.footerMode = .supplementary
            configuration.leadingSwipeActionsConfigurationProvider = { indexPath in
                self?.leadingSwipeActions(at: indexPath)
            }
            configuration.trailingSwipeActionsConfigurationProvider = { indexPath in
                self?.trailingSwipeActions(at: indexPath)
            }
            return NSCollectionLayoutSection.list(using: configuration, layoutEnvironment: environment)
        }
    }

    private func configureDataSource() {
        let issueRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, UUID> { [weak self] cell, _, issueID in
            guard let self, let issue = store.issue(issueID) else { return }
            IssueRow.configure(cell, issue: issue, context: .backlog, store: store)
            cell.accessibilityCustomActions = IssueMenu.accessibilityActions(for: issue, store: store, undoManager: undoManager,
                                                                             includesMove: true) { [weak self] in
                self?.presentEditor(issueID: issueID)
            } + [
                // The twin of a reorder drag (§6 row 30).
                UIAccessibilityCustomAction(name: "Move Up") { [weak self] _ in
                    self?.move(issueID, by: -1)
                    return true
                },
                UIAccessibilityCustomAction(name: "Move Down") { [weak self] _ in
                    self?.move(issueID, by: 1)
                    return true
                },
            ]
        }
        let quickAddRegistration = UICollectionView.CellRegistration<QuickAddCell, Item> { [weak self] cell, _, _ in
            guard let self else { return }
            cell.textField.delegate = self
            cell.accessories = [.detail(displayed: .always) { [weak self, weak cell] in
                self?.openEditorFromQuickAdd(title: cell?.textField.text ?? "")
            }]
        }
        dataSource = UICollectionViewDiffableDataSource<Section, Item>(collectionView: collectionView) { collectionView, indexPath, item in
            switch item {
            case .issue(let id):
                return collectionView.dequeueConfiguredReusableCell(using: issueRegistration, for: indexPath, item: id)
            case .quickAdd:
                return collectionView.dequeueConfiguredReusableCell(using: quickAddRegistration, for: indexPath, item: item)
            }
        }

        let footerRegistration = UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
            elementKind: UICollectionView.elementKindSectionFooter
        ) { [weak self] footer, _, _ in
            self?.configureFooter(footer)
        }
        dataSource.supplementaryViewProvider = { collectionView, _, indexPath in
            collectionView.dequeueConfiguredReusableSupplementary(using: footerRegistration, for: indexPath)
        }

        dataSource.reorderingHandlers.canReorderItem = { item in item != .quickAdd }
        dataSource.reorderingHandlers.didReorder = { [weak self] transaction in
            guard let self else { return }
            let ordered = transaction.finalSnapshot.itemIdentifiers.compactMap { item -> UUID? in
                if case .issue(let id) = item { return id }
                return nil
            }
            for change in transaction.difference.insertions {
                guard case .insert(_, .issue(let id), _) = change, let index = ordered.firstIndex(of: id) else { continue }
                // Neighbours come from the visible rows only (§2.8).
                let previous = index > 0 ? ordered[index - 1] : nil
                let next = index + 1 < ordered.count ? ordered[index + 1] : nil
                store.moveIssues([id], after: previous, before: next, actionName: "Reorder", undoManager: undoManager)
            }
        }
    }

    /// "6 issues · 2 in progress".
    private func configureFooter(_ footer: UICollectionViewListCell) {
        let issues = visibleIssues
        let inProgress = issues.filter { $0.status == .inProgress }.count
        var content = UIListContentConfiguration.footer()
        content.text = "\(issues.count) \(issues.count == 1 ? "issue" : "issues") · \(inProgress) in progress"
        content.textProperties.alignment = .center
        footer.contentConfiguration = content
        footer.isHidden = issues.isEmpty
    }

    /// Open issues (To Do and In Progress) by rank, through the filter.
    private var visibleIssues: [Issue] {
        store.issues(inProject: projectID).filter { $0.status.isOpen && filter.matches($0) }
    }

    func applySnapshot(animatingDifferences: Bool) {
        var snapshot = NSDiffableDataSourceSnapshot<Section, Item>()
        snapshot.appendSections([.main])
        snapshot.appendItems(visibleIssues.map { .issue($0.id) })
        if isQuickAdding {
            snapshot.appendItems([.quickAdd])
        }
        let existing = Set(dataSource.snapshot().itemIdentifiers)
        snapshot.reconfigureItems(snapshot.itemIdentifiers.filter { $0 != .quickAdd && existing.contains($0) })
        dataSource.apply(snapshot, animatingDifferences: animatingDifferences)
        if let footer = collectionView.visibleSupplementaryViews(ofKind: UICollectionView.elementKindSectionFooter).first as? UICollectionViewListCell {
            configureFooter(footer)
        }
        updateSelectionState()
        setNeedsUpdateContentUnavailableConfiguration()
    }

    @objc private func storeDidChange(_ notification: Notification) {
        applySnapshot(animatingDifferences: view.window != nil)
    }

    private func setFilter(_ filter: IssueFilter) {
        self.filter = filter
        filter.save(key: Self.filterKey(projectID))
        IssueFilterMenu.update(filterButton, filter: filter)
        applySnapshot(animatingDifferences: true)
    }

    // MARK: - Empty state

    override func updateContentUnavailableConfiguration(using state: UIContentUnavailableConfigurationState) {
        guard visibleIssues.isEmpty && !isQuickAdding else {
            contentUnavailableConfiguration = nil
            return
        }
        var configuration = UIContentUnavailableConfiguration.empty()
        var button = UIButton.Configuration.filled()
        if filter.isActive && store.issues(inProject: projectID).contains(where: { $0.status.isOpen }) {
            configuration.image = UIImage(systemName: "line.3.horizontal.decrease.circle")
            configuration.text = "No Matching Issues"
            configuration.secondaryText = "No issues match the current filters."
            button.title = "Clear Filters"
            configuration.buttonProperties.primaryAction = UIAction { [weak self] _ in self?.setFilter(IssueFilter()) }
        } else {
            configuration.image = UIImage(systemName: "checkmark.circle")
            configuration.text = "Backlog Is Clear"
            configuration.secondaryText = "Issues that aren’t done show up here, in rank order."
            button.title = "New Issue"
            configuration.buttonProperties.primaryAction = UIAction { [weak self] _ in self?.startQuickAdd() }
        }
        configuration.button = button
        contentUnavailableConfiguration = configuration
    }

    // MARK: - Editing (multi-select)

    override func setEditing(_ editing: Bool, animated: Bool) {
        if editing { endQuickAdd() }
        super.setEditing(editing, animated: animated)
        collectionView.isEditing = editing
        updateNavigationItems()
        navigationController?.setToolbarHidden(!editing, animated: animated)
        // In compact the tab bar hides while the toolbar shows (Photos and Files pattern).
        if traitCollection.horizontalSizeClass == .compact || !editing {
            tabBarController?.setTabBarHidden(editing, animated: animated)
        }
        updateSelectionState()
    }

    private var selectedIssueIDs: [UUID] {
        (collectionView.indexPathsForSelectedItems ?? []).sorted().compactMap { indexPath in
            if case .issue(let id) = dataSource.itemIdentifier(for: indexPath) { return id }
            return nil
        }
    }

    /// The toolbar: Move ▸ · Priority ▸ · Assignee ▸ · Delete, disabled until something is selected.
    /// The navigation title reads "3 Selected" while editing.
    private func updateSelectionState() {
        guard isEditing else {
            title = "Backlog"
            return
        }
        let ids = selectedIssueIDs
        title = ids.isEmpty ? "Select Issues" : "\(ids.count) Selected"
        selectAllButton.title = !ids.isEmpty && ids.count == visibleIssues.count ? "Deselect All" : "Select All"
        let enabled = !ids.isEmpty
        let move = UIBarButtonItem(title: "Move", menu: UIMenu(children: IssueStatus.allCases.map { status in
            UIAction(title: status.title, image: UIImage(systemName: status.symbolName)) { [weak self] _ in
                guard let self else { return }
                store.updateIssues(selectedIssueIDs, actionName: "Change Status", undoManager: undoManager) { $0.status = status }
            }
        }))
        let priority = UIBarButtonItem(title: "Priority", menu: UIMenu(children: IssuePriority.allCases.map { priority in
            UIAction(title: priority.title, image: priority.symbolName.flatMap { UIImage(systemName: $0) }) { [weak self] _ in
                guard let self else { return }
                store.updateIssues(selectedIssueIDs, actionName: "Change Priority", undoManager: undoManager) { $0.priority = priority }
            }
        }))
        let assignee = UIBarButtonItem(title: "Assignee", menu: UIMenu(children: [
            UIAction(title: "Unassigned") { [weak self] _ in self?.assignSelected(to: nil) },
        ] + store.people.map { person in
            UIAction(title: person.name) { [weak self] _ in self?.assignSelected(to: person.id) }
        }))
        let delete = UIBarButtonItem(systemItem: .trash, primaryAction: UIAction { [weak self] _ in
            guard let self else { return }
            store.deleteIssues(selectedIssueIDs, undoManager: undoManager)
        })
        for item in [move, priority, assignee, delete] { item.isEnabled = enabled }
        toolbarItems = [move, .flexibleSpace(), priority, .flexibleSpace(), assignee, .flexibleSpace(), delete]
    }

    private func assignSelected(to personID: UUID?) {
        store.updateIssues(selectedIssueIDs, actionName: "Change Assignee", undoManager: undoManager) { $0.assigneeId = personID }
    }

    private func toggleSelectAll() {
        let issueIndexPaths = dataSource.snapshot().itemIdentifiers.compactMap { item -> IndexPath? in
            guard case .issue = item else { return nil }
            return dataSource.indexPath(for: item)
        }
        let allSelected = selectedIssueIDs.count == issueIndexPaths.count
        for indexPath in issueIndexPaths {
            if allSelected {
                collectionView.deselectItem(at: indexPath, animated: false)
            } else {
                collectionView.selectItem(at: indexPath, animated: false, scrollPosition: [])
            }
        }
        updateSelectionState()
    }

    // MARK: - Quick add

    private func startQuickAdd() {
        guard !isEditing else { return }
        if !isQuickAdding {
            isQuickAdding = true
            applySnapshot(animatingDifferences: true)
        }
        if let indexPath = dataSource.indexPath(for: .quickAdd) {
            collectionView.scrollToItem(at: indexPath, at: .bottom, animated: true)
            DispatchQueue.main.async { [weak self] in
                (self?.collectionView.cellForItem(at: indexPath) as? QuickAddCell)?.textField.becomeFirstResponder()
            }
        }
    }

    /// Keeps the quick-add row in view once the keyboard has shrunk the list.
    private func scrollToQuickAdd(animated: Bool) {
        guard isQuickAdding, let indexPath = dataSource.indexPath(for: .quickAdd) else { return }
        collectionView.layoutIfNeeded()
        collectionView.scrollToItem(at: indexPath, at: .bottom, animated: animated)
    }

    @objc private func keyboardDidShow(_ notification: Notification) {
        scrollToQuickAdd(animated: true)
    }

    private func endQuickAdd() {
        guard isQuickAdding else { return }
        isQuickAdding = false
        applySnapshot(animatingDifferences: true)
    }

    /// Creates a To Do Task per non-empty line at the bottom of the backlog (rank `max + 1024`).
    private func createIssues(from text: String) {
        for line in text.components(separatedBy: .newlines) {
            let draft = IssueDraft(type: .task, title: line, status: .todo)
            guard draft.isValid else { continue }
            if let id = store.createIssue(in: projectID, draft: draft, undoManager: undoManager), let issue = store.issue(id) {
                UIAccessibility.post(notification: .announcement, argument: "\(store.key(for: issue)) created")
            }
        }
    }

    private func openEditorFromQuickAdd(title: String) {
        let draft = IssueDraft(type: .task, title: title, status: .todo)
        (dataSource.indexPath(for: .quickAdd).flatMap { collectionView.cellForItem(at: $0) as? QuickAddCell })?.textField.text = ""
        endQuickAdd()
        presentEditor(draft: draft)
    }

    /// Return with text creates the issue and leaves the cursor in a fresh quick-add row.
    /// Return with no text ends quick add.
    func textFieldShouldReturn(_ textField: UITextField) -> Bool {
        let text = textField.text ?? ""
        if text.trimmingCharacters(in: .whitespaces).isEmpty {
            textField.resignFirstResponder()
        } else {
            textField.text = ""
            createIssues(from: text)
            scrollToQuickAdd(animated: true)
        }
        return false
    }

    /// Tapping elsewhere ends quick add; leftover text is committed first.
    func textFieldDidEndEditing(_ textField: UITextField) {
        let text = textField.text ?? ""
        textField.text = ""
        createIssues(from: text)
        endQuickAdd()
    }

    /// Pasting several lines creates one issue per line.
    func textField(_ textField: UITextField, shouldChangeCharactersIn range: NSRange, replacementString string: String) -> Bool {
        guard string.rangeOfCharacter(from: .newlines) != nil, let text = textField.text, let swiftRange = Range(range, in: text) else {
            return true
        }
        let combined = text.replacingCharacters(in: swiftRange, with: string)
        textField.text = ""
        createIssues(from: combined)
        return false
    }

    // MARK: - Actions

    private func presentEditor(draft: IssueDraft) {
        SheetPresentation.present(IssueEditorViewController(projectID: projectID, draft: draft), from: self)
    }

    private func presentEditor(issueID: UUID) {
        SheetPresentation.present(IssueEditorViewController(projectID: projectID, issueID: issueID), from: self)
    }

    private func issueID(at indexPath: IndexPath) -> UUID? {
        if case .issue(let id) = dataSource.itemIdentifier(for: indexPath) { return id }
        return nil
    }

    private func leadingSwipeActions(at indexPath: IndexPath) -> UISwipeActionsConfiguration? {
        guard let issue = issueID(at: indexPath).flatMap(store.issue) else { return nil }
        return IssueSwipeActions.leading(for: issue, undoManager: undoManager, store: store)
    }

    private func trailingSwipeActions(at indexPath: IndexPath) -> UISwipeActionsConfiguration? {
        guard let issue = issueID(at: indexPath).flatMap(store.issue) else { return nil }
        return IssueSwipeActions.trailing(for: issue, undoManager: undoManager, store: store, includesTop: true)
    }

    // MARK: - UICollectionViewDelegate

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        isEditing && issueID(at: indexPath) != nil
    }

    func collectionView(_ collectionView: UICollectionView, didSelectItemAt indexPath: IndexPath) {
        updateSelectionState()
    }

    func collectionView(_ collectionView: UICollectionView, didDeselectItemAt indexPath: IndexPath) {
        updateSelectionState()
    }

    func collectionView(_ collectionView: UICollectionView, canPerformPrimaryActionForItemAt indexPath: IndexPath) -> Bool {
        !isEditing && issueID(at: indexPath) != nil
    }

    func collectionView(_ collectionView: UICollectionView, performPrimaryActionForItemAt indexPath: IndexPath) {
        guard !isEditing, let id = issueID(at: indexPath) else { return }
        navigationController?.pushViewController(IssueDetailViewController(issueID: id), animated: true)
    }

    /// A two-finger pan down the rows starts multi-select.
    func collectionView(_ collectionView: UICollectionView, shouldBeginMultipleSelectionInteractionAt indexPath: IndexPath) -> Bool {
        issueID(at: indexPath) != nil
    }

    func collectionView(_ collectionView: UICollectionView, didBeginMultipleSelectionInteractionAt indexPath: IndexPath) {
        setEditing(true, animated: true)
    }

    func collectionView(_ collectionView: UICollectionView, didUpdateFocusIn context: UICollectionViewFocusUpdateContext,
                        with coordinator: UIFocusAnimationCoordinator) {
        focusedIssueID = context.nextFocusedIndexPath.flatMap(issueID(at:))
    }

    func collectionView(_ collectionView: UICollectionView, contextMenuConfigurationForItemsAt indexPaths: [IndexPath],
                        point: CGPoint) -> UIContextMenuConfiguration? {
        guard indexPaths.count == 1, let id = issueID(at: indexPaths[0]) else { return nil }
        return UIContextMenuConfiguration(identifier: id.uuidString as NSString, previewProvider: {
            IssuePreviewViewController(issueID: id)
        }, actionProvider: { [weak self] _ in
            guard let self, let issue = store.issue(id) else { return nil }
            return IssueMenu.make(for: issue, store: store, undoManager: undoManager, includesMove: true, handlers: .init(
                open: { [weak self] in self?.navigationController?.pushViewController(IssueDetailViewController(issueID: id), animated: true) },
                edit: { [weak self] in self?.presentEditor(issueID: id) },
                managePeople: { [weak self] in self?.navigationController?.pushViewController(PeopleViewController(), animated: true) }))
        })
    }

    /// Tapping the preview pushes Issue Detail once the menu has gone.
    func collectionView(_ collectionView: UICollectionView, willPerformPreviewActionForMenuWith configuration: UIContextMenuConfiguration,
                        animator: any UIContextMenuInteractionCommitAnimating) {
        guard let identifier = configuration.identifier as? String, let id = UUID(uuidString: identifier) else { return }
        animator.addCompletion { [weak self] in
            self?.navigationController?.pushViewController(IssueDetailViewController(issueID: id), animated: true)
        }
    }

    // MARK: - Drag to reorder (applied by the data source's reorderingHandlers)

    func collectionView(_ collectionView: UICollectionView, itemsForBeginning session: UIDragSession, at indexPath: IndexPath) -> [UIDragItem] {
        guard let id = issueID(at: indexPath), let issue = store.issue(id) else { return [] }
        let item = UIDragItem(itemProvider: NSItemProvider(object: "\(store.key(for: issue)) \(issue.title)" as NSString))
        item.localObject = id
        return [item]
    }

    func collectionView(_ collectionView: UICollectionView, dropSessionDidUpdate session: UIDropSession,
                        withDestinationIndexPath destinationIndexPath: IndexPath?) -> UICollectionViewDropProposal {
        // Only in-app moves: §0 defers dragging in from other apps.
        guard session.localDragSession != nil else { return UICollectionViewDropProposal(operation: .forbidden) }
        return UICollectionViewDropProposal(operation: .move, intent: .insertAtDestinationIndexPath)
    }

    func collectionView(_ collectionView: UICollectionView, performDropWith coordinator: UICollectionViewDropCoordinator) {
        // Local moves are applied by the data source through reorderingHandlers.
    }

    // MARK: - Keyboard (iPad)

    override var keyCommands: [UIKeyCommand]? {
        var commands = [
            UIKeyCommand(title: "New Issue", action: #selector(newIssueCommand), input: "n", modifierFlags: .command),
        ]
        if isEditing {
            commands.append(UIKeyCommand(title: "Select All", action: #selector(selectAllCommand), input: "a", modifierFlags: .command))
        } else if focusedIssueID != nil {
            commands += [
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

    @objc private func editCommand() { focusedIssueID.map { presentEditor(issueID: $0) } }

    @objc private func newIssueCommand() { presentEditor(draft: IssueDraft()) }
    @objc private func selectAllCommand() { toggleSelectAll() }

    /// Moves the focused issue one visible row up or down (§4.8 ⌥⌘↑ / ⌥⌘↓).
    private func moveFocused(by offset: Int) {
        focusedIssueID.map { move($0, by: offset) }
    }

    /// One visible row up or down, announced as "MOB-4 moved to position 2 of 9".
    private func move(_ id: UUID, by offset: Int) {
        var ids = visibleIssues.map(\.id)
        guard let index = ids.firstIndex(of: id), ids.indices.contains(index + offset) else { return }
        ids.remove(at: index)
        ids.insert(id, at: index + offset)
        let newIndex = index + offset
        store.moveIssues([id], after: newIndex > 0 ? ids[newIndex - 1] : nil, before: newIndex + 1 < ids.count ? ids[newIndex + 1] : nil,
                         actionName: "Reorder", undoManager: undoManager)
        if let issue = store.issue(id) {
            UIAccessibility.post(notification: .announcement,
                                 argument: "\(store.key(for: issue)) moved to position \(newIndex + 1) of \(ids.count)")
        }
    }

    @objc private func moveUpCommand() { moveFocused(by: -1) }
    @objc private func moveDownCommand() { moveFocused(by: 1) }
    @objc private func moveToTopCommand() { focusedIssueID.map { IssueMenu.moveToTop($0, store: store, undoManager: undoManager) } }
    @objc private func moveToBottomCommand() { focusedIssueID.map { IssueMenu.moveToBottom($0, store: store, undoManager: undoManager) } }

    @objc private func statusCommand(_ command: UIKeyCommand) {
        guard let id = focusedIssueID, let issue = store.issue(id), let input = command.input, let index = Int(input) else { return }
        let status = IssueStatus.allCases[index - 1]
        store.setStatus(status, forIssue: id, undoManager: undoManager)
        IssueMenu.announceMove(of: issue, to: status, store: store)
    }

    @objc private func deleteCommand() {
        focusedIssueID.map { store.deleteIssue($0, undoManager: undoManager) }
    }
}
