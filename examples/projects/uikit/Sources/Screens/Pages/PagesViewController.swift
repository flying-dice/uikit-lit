import UIKit

/// A project's page hierarchy (§4.13): **Recent** (up to 3 pages) and **All Pages**, an outline
/// built with `NSDiffableDataSourceSectionSnapshot`, its expansion kept per project. Pages are
/// reorganised by drag (between rows: a sibling before the row below the gap; onto the middle
/// of a row: that row's last child), by edit-mode reordering, and by menu (Move…, Move Up,
/// Move Down). Spring loading is a cut line.
///
/// With `onSelect`, it is the iPad Page screen's Pages popover: the tree only, the current page
/// checked, and a tap picks a page.
final class PagesViewController: UIViewController, UICollectionViewDelegate, UICollectionViewDragDelegate,
    UICollectionViewDropDelegate {
    enum Section: Hashable {
        case recent, all

        var title: String { self == .recent ? "Recent" : "All Pages" }
    }

    /// Items carry a signature (title, child count, updated), so a rename or a new child page
    /// refreshes the row through the diff.
    enum Item: Hashable {
        case recent(UUID, String)
        case page(UUID, String)

        var pageID: UUID {
            switch self {
            case .recent(let id, _), .page(let id, _): return id
            }
        }
    }

    /// Where a drag would land, from the touch location in the outline.
    private enum DropTarget {
        case into(UUID)
        case before(UUID)
        case end
    }

    let projectID: UUID
    private let highlightedPageID: UUID?
    private let onSelect: ((UUID) -> Void)?
    private var isPicker: Bool { onSelect != nil }
    private let store = Store.shared
    private var collectionView: UICollectionView!
    private var dataSource: UICollectionViewDiffableDataSource<Section, Item>!

    init(projectID: UUID, highlightedPageID: UUID? = nil, onSelect: ((UUID) -> Void)? = nil) {
        self.projectID = projectID
        self.highlightedPageID = highlightedPageID
        self.onSelect = onSelect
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
        title = "Pages"
        navigationItem.largeTitleDisplayMode = isPicker ? .never : .automatic
        if !isPicker {
            let addButton = UIBarButtonItem(systemItem: .add, primaryAction: UIAction { [weak self] _ in
                guard let self else { return }
                PageMenu.presentNewPageAlert(in: projectID, parentID: nil, from: self, store: store)
            })
            addButton.accessibilityLabel = "New Page"
            // Visual order left to right: Edit, plus (rightmost).
            navigationItem.rightBarButtonItems = [addButton, editButtonItem]
        }
        configureCollectionView()
        configureDataSource()
        applySnapshot(animatingDifferences: false)
        NotificationCenter.default.addObserver(self, selector: #selector(storeDidChange(_:)), name: Store.didChangeNotification, object: store)
    }

    // MARK: - Setup

    private func configureCollectionView() {
        collectionView = UICollectionView(frame: view.bounds, collectionViewLayout: makeLayout())
        collectionView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        collectionView.backgroundColor = .systemGroupedBackground
        collectionView.delegate = self
        collectionView.allowsFocus = true
        collectionView.selectionFollowsFocus = false
        collectionView.remembersLastFocusedIndexPath = true
        if !isPicker {
            collectionView.dragDelegate = self
            collectionView.dropDelegate = self
            collectionView.dragInteractionEnabled = true
        }
        view.addSubview(collectionView)
    }

    private func makeLayout() -> UICollectionViewLayout {
        UICollectionViewCompositionalLayout { [weak self] sectionIndex, environment in
            var configuration = UICollectionLayoutListConfiguration(appearance: .insetGrouped)
            configuration.headerMode = self?.isPicker == true ? .none : .supplementary
            configuration.leadingSwipeActionsConfigurationProvider = { indexPath in self?.leadingSwipeActions(at: indexPath) }
            configuration.trailingSwipeActionsConfigurationProvider = { indexPath in self?.trailingSwipeActions(at: indexPath) }
            let section = NSCollectionLayoutSection.list(using: configuration, layoutEnvironment: environment)
            section.contentInsetsReference = .readableContent
            return section
        }
    }

    private func configureDataSource() {
        let recentRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, UUID> { [weak self] cell, _, pageID in
            guard let self, let page = store.page(pageID) else { return }
            var content = UIListContentConfiguration.subtitleCell()
            content.image = UIImage(systemName: "doc.text")
            content.imageProperties.tintColor = store.project(projectID)?.color.uiColor
            content.text = page.title
            content.secondaryText = DateText.updated(page.updatedAt)
            content.secondaryTextProperties.color = .secondaryLabel
            cell.contentConfiguration = content
            cell.accessories = [.disclosureIndicator()]
        }

        let pageRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, Item> { [weak self] cell, _, item in
            guard let self, let page = store.page(item.pageID) else { return }
            var content = UIListContentConfiguration.cell()
            content.image = UIImage(systemName: "doc.text")
            content.imageProperties.tintColor = store.project(projectID)?.color.uiColor
            content.text = page.title
            cell.contentConfiguration = content
            var accessories: [UICellAccessory] = []
            if !store.childPages(of: page.id, inProject: projectID).isEmpty {
                // Only the chevron toggles; tapping the row opens the page.
                accessories.append(.outlineDisclosure(options: .init(style: .cell)))
            }
            if isPicker {
                if page.id == highlightedPageID { accessories.append(.checkmark()) }
            } else {
                accessories.append(.delete(displayed: .whenEditing) { [weak self, weak cell] in
                    guard let self else { return }
                    PageMenu.confirmDelete(page.id, from: self, sourceView: cell, store: store)
                })
                accessories.append(.reorder(displayed: .whenEditing))
            }
            cell.accessories = accessories
            // Indentation comes from the outline level, clamped at 6 (10 pt per level at accessibility sizes).
            let level = dataSource.snapshot(for: .all).level(of: item)
            cell.indentationLevel = min(level, 6)
            cell.indentationWidth = cell.traitCollection.preferredContentSizeCategory.isAccessibilityCategory ? 10 : 20
            cell.accessibilityCustomActions = isPicker ? nil : PageMenu.accessibilityActions(
                for: page, store: store, undoManager: undoManager,
                move: { [weak self] in self.map { PageMenu.presentMoveSheet(page.id, from: $0) } },
                newChild: { [weak self] in self.map { PageMenu.presentNewPageAlert(in: $0.projectID, parentID: page.id, from: $0, store: $0.store) } })
        }

        dataSource = UICollectionViewDiffableDataSource<Section, Item>(collectionView: collectionView) { collectionView, indexPath, item in
            switch item {
            case .recent(let id, _):
                return collectionView.dequeueConfiguredReusableCell(using: recentRegistration, for: indexPath, item: id)
            case .page:
                return collectionView.dequeueConfiguredReusableCell(using: pageRegistration, for: indexPath, item: item)
            }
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

        // Expansion is kept per project (§2.9).
        dataSource.sectionSnapshotHandlers.willExpandItem = { [weak self] item in
            guard let self else { return }
            PageTreeExpansion.setExpanded(true, pageID: item.pageID, in: projectID, store: store)
        }
        dataSource.sectionSnapshotHandlers.willCollapseItem = { [weak self] item in
            guard let self else { return }
            PageTreeExpansion.setExpanded(false, pageID: item.pageID, in: projectID, store: store)
        }

        // Drops between rows (and the edit-mode reorder control) are committed by the data source as a
        // reorder; the page then becomes a sibling before the row below it. Drops onto a row go through
        // `performDrop`. The store change waits a turn: the data source is still applying its reorder.
        dataSource.reorderingHandlers.canReorderItem = { item in
            if case .page = item { return true }
            return false
        }
        dataSource.reorderingHandlers.didReorder = { [weak self] transaction in
            guard let self, let all = transaction.sectionTransactions.first(where: { $0.sectionIdentifier == .all }) else { return }
            let visible = all.finalSnapshot.visibleItems.map(\.pageID)
            let moves = all.difference.insertions.compactMap { change -> (DropTarget, UUID)? in
                guard case .insert(_, let item, _) = change else { return nil }
                return (self.target(below: item.pageID, in: visible), item.pageID)
            }
            DispatchQueue.main.async { [weak self] in
                for (target, pageID) in moves { self?.apply(target, moving: pageID) }
                self?.applySnapshot(animatingDifferences: true)
            }
        }
    }

    private func signature(for page: Page) -> String {
        "\(page.title)|\(store.childPages(of: page.id, inProject: projectID).count)|\(page.updatedAt.timeIntervalSince1970)"
    }

    func applySnapshot(animatingDifferences: Bool) {
        let recent = isPicker ? [] : store.pages(inProject: projectID)
            .filter { $0.lastViewedAt != nil }
            .sorted { ($0.lastViewedAt ?? .distantPast) > ($1.lastViewedAt ?? .distantPast) }
            .prefix(3)
        let hasPages = !store.pages(inProject: projectID).isEmpty
        var snapshot = NSDiffableDataSourceSnapshot<Section, Item>()
        if !recent.isEmpty {
            snapshot.appendSections([.recent])
            snapshot.appendItems(recent.map { .recent($0.id, signature(for: $0)) }, toSection: .recent)
        }
        if hasPages { snapshot.appendSections([.all]) }
        dataSource.apply(snapshot, animatingDifferences: animatingDifferences)

        if hasPages {
            var outline = NSDiffableDataSourceSectionSnapshot<Item>()
            let expanded = PageTreeExpansion.expandedIDs(in: projectID, store: store)
            var expandedItems: [Item] = []
            func append(childrenOf parentID: UUID?, under parent: Item?) {
                for page in store.childPages(of: parentID, inProject: projectID) {
                    let item = Item.page(page.id, signature(for: page))
                    outline.append([item], to: parent)
                    if expanded.contains(page.id) || page.id == highlightedPageID.flatMap({ store.page($0)?.parentId }) {
                        expandedItems.append(item)
                    }
                    append(childrenOf: page.id, under: item)
                }
            }
            append(childrenOf: nil, under: nil)
            outline.expand(expandedItems)
            dataSource.apply(outline, to: .all, animatingDifferences: animatingDifferences)
        }
        setNeedsUpdateContentUnavailableConfiguration()
    }

    @objc private func storeDidChange(_ notification: Notification) {
        applySnapshot(animatingDifferences: view.window != nil)
    }

    override func updateContentUnavailableConfiguration(using state: UIContentUnavailableConfigurationState) {
        guard store.pages(inProject: projectID).isEmpty else {
            contentUnavailableConfiguration = nil
            return
        }
        var configuration = UIContentUnavailableConfiguration.empty()
        configuration.image = UIImage(systemName: "doc.text")
        configuration.text = "No Pages"
        configuration.secondaryText = "Pages hold specs, notes and decisions for this project."
        if !isPicker {
            var button = UIButton.Configuration.filled()
            button.title = "New Page"
            configuration.button = button
            configuration.buttonProperties.primaryAction = UIAction { [weak self] _ in
                guard let self else { return }
                PageMenu.presentNewPageAlert(in: projectID, parentID: nil, from: self, store: store)
            }
        }
        contentUnavailableConfiguration = configuration
    }

    override func setEditing(_ editing: Bool, animated: Bool) {
        super.setEditing(editing, animated: animated)
        collectionView.isEditing = editing
    }

    // MARK: - Actions

    private func open(_ pageID: UUID) {
        if let onSelect {
            onSelect(pageID)
        } else {
            navigationController?.pushViewController(PageViewController(pageID: pageID), animated: true)
        }
    }

    private func leadingSwipeActions(at indexPath: IndexPath) -> UISwipeActionsConfiguration? {
        guard !isPicker, case .page(let id, _) = dataSource.itemIdentifier(for: indexPath) else { return nil }
        let newChild = UIContextualAction(style: .normal, title: "New Child") { [weak self] _, _, completion in
            guard let self else { return completion(false) }
            PageMenu.presentNewPageAlert(in: projectID, parentID: id, from: self, store: store)
            completion(true)
        }
        newChild.image = UIImage(systemName: "doc.badge.plus")
        newChild.backgroundColor = .systemBlue
        return UISwipeActionsConfiguration(actions: [newChild])
    }

    private func trailingSwipeActions(at indexPath: IndexPath) -> UISwipeActionsConfiguration? {
        guard !isPicker, case .page(let id, _) = dataSource.itemIdentifier(for: indexPath) else { return nil }
        let delete = UIContextualAction(style: .destructive, title: "Delete") { [weak self] _, view, completion in
            guard let self else { return completion(false) }
            PageMenu.confirmDelete(id, from: self, sourceView: view, store: store, completion: completion)
        }
        delete.image = UIImage(systemName: "trash")
        return UISwipeActionsConfiguration(actions: [delete])
    }

    private func menuHandlers(for pageID: UUID, sourceView: UIView?) -> PageMenu.Handlers {
        PageMenu.Handlers(
            open: { [weak self] in self?.open(pageID) },
            rename: nil,
            newChild: { [weak self] in
                guard let self else { return }
                PageMenu.presentNewPageAlert(in: projectID, parentID: pageID, from: self, store: store)
            },
            move: { [weak self] in self.map { PageMenu.presentMoveSheet(pageID, from: $0) } },
            delete: { [weak self] in
                guard let self else { return }
                PageMenu.confirmDelete(pageID, from: self, sourceView: sourceView, store: store)
            })
    }

    // MARK: - UICollectionViewDelegate

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        false
    }

    func collectionView(_ collectionView: UICollectionView, performPrimaryActionForItemAt indexPath: IndexPath) {
        guard let item = dataSource.itemIdentifier(for: indexPath) else { return }
        open(item.pageID)
    }

    func collectionView(_ collectionView: UICollectionView, contextMenuConfigurationForItemsAt indexPaths: [IndexPath],
                        point: CGPoint) -> UIContextMenuConfiguration? {
        guard !isPicker, indexPaths.count == 1, let item = dataSource.itemIdentifier(for: indexPaths[0]) else { return nil }
        let pageID = item.pageID
        let cell = collectionView.cellForItem(at: indexPaths[0])
        return UIContextMenuConfiguration(identifier: pageID.uuidString as NSString, previewProvider: {
            PagePreviewViewController(pageID: pageID)
        }, actionProvider: { [weak self] _ in
            guard let self, let page = store.page(pageID) else { return nil }
            return PageMenu.make(for: page, store: store, undoManager: undoManager, handlers: menuHandlers(for: pageID, sourceView: cell))
        })
    }

    /// Tapping the preview pushes the page.
    func collectionView(_ collectionView: UICollectionView, willPerformPreviewActionForMenuWith configuration: UIContextMenuConfiguration,
                        animator: any UIContextMenuInteractionCommitAnimating) {
        guard let identifier = configuration.identifier as? String, let id = UUID(uuidString: identifier) else { return }
        animator.addCompletion { [weak self] in self?.open(id) }
    }

    // MARK: - Drag and drop (All Pages only)

    /// The item provider holds `# Title` plus the body; `localObject` is the page ID.
    func collectionView(_ collectionView: UICollectionView, itemsForBeginning session: UIDragSession, at indexPath: IndexPath) -> [UIDragItem] {
        guard case .page(let id, _) = dataSource.itemIdentifier(for: indexPath), let page = store.page(id) else { return [] }
        let item = UIDragItem(itemProvider: NSItemProvider(object: PageMenu.markdown(for: page) as NSString))
        item.localObject = id
        return [item]
    }

    func collectionView(_ collectionView: UICollectionView, dropSessionDidUpdate session: UIDropSession,
                        withDestinationIndexPath destinationIndexPath: IndexPath?) -> UICollectionViewDropProposal {
        guard let pageID = session.localDragSession?.items.first?.localObject as? UUID,
              let target = dropTarget(at: session.location(in: collectionView), moving: pageID) else {
            return UICollectionViewDropProposal(operation: .forbidden)
        }
        if case .into = target {
            return UICollectionViewDropProposal(operation: .move, intent: .insertIntoDestinationIndexPath)
        }
        return UICollectionViewDropProposal(operation: .move, intent: .insertAtDestinationIndexPath)
    }

    /// A drop onto a row nests the page as its last child: one undoable "Move Page". Drops between
    /// rows are reorders, handled by the data source's `reorderingHandlers`.
    func collectionView(_ collectionView: UICollectionView, performDropWith coordinator: UICollectionViewDropCoordinator) {
        guard let item = coordinator.items.first, let pageID = item.dragItem.localObject as? UUID,
              let target = dropTarget(at: coordinator.session.location(in: collectionView), moving: pageID),
              case .into = target else { return }
        apply(target, moving: pageID)
    }

    private func apply(_ target: DropTarget, moving pageID: UUID) {
        switch target {
        case .into(let parentID):
            store.movePage(pageID, toParent: parentID, undoManager: undoManager)
            PageTreeExpansion.setExpanded(true, pageID: parentID, in: projectID, store: store)
            applySnapshot(animatingDifferences: true)
        case .before(let rowID):
            guard rowID != pageID, let row = store.page(rowID) else { return }
            store.movePage(pageID, toParent: row.parentId, before: rowID, undoManager: undoManager)
        case .end:
            store.movePage(pageID, toParent: nil, undoManager: undoManager)
        }
    }

    /// Over the middle half of a row: into it. Near its top edge: before it. Near its bottom
    /// edge: before the next visible row (or last at the top level). The Recent section, the
    /// page itself and its descendants accept nothing.
    private func dropTarget(at location: CGPoint, moving pageID: UUID) -> DropTarget? {
        let allSection = dataSource.snapshot().indexOfSection(.all)
        let visible = allSection == nil ? [] : dataSource.snapshot(for: .all).visibleItems.map(\.pageID)
        guard let indexPath = collectionView.indexPathForItem(at: location) else {
            // Below the last row: the last top-level page.
            if let last = visible.last, let lastIndexPath = dataSource.indexPath(for: dataSource.snapshot(for: .all).visibleItems.last!),
               let frame = collectionView.layoutAttributesForItem(at: lastIndexPath)?.frame, location.y > frame.maxY, last != pageID {
                return .end
            }
            return nil
        }
        guard dataSource.sectionIdentifier(for: indexPath.section) == .all, case .page(let rowID, _) = dataSource.itemIdentifier(for: indexPath),
              let frame = collectionView.layoutAttributesForItem(at: indexPath)?.frame else { return nil }
        let fraction = (location.y - frame.minY) / max(frame.height, 1)
        let target: DropTarget
        if fraction > 0.25 && fraction < 0.75 {
            target = .into(rowID)
        } else if fraction <= 0.25 {
            target = .before(rowID)
        } else {
            target = self.target(below: rowID, in: visible)
        }
        switch target {
        case .into(let parentID):
            return store.canMovePage(pageID, toParent: parentID) ? target : nil
        case .before(let rowID):
            if rowID == pageID { return target }
            return store.canMovePage(pageID, toParent: store.page(rowID)?.parentId) ? target : nil
        case .end:
            return target
        }
    }

    /// The row below `pageID` in the visible outline that isn't inside it, or the end.
    private func target(below pageID: UUID, in visible: [UUID]) -> DropTarget {
        guard let index = visible.firstIndex(of: pageID) else { return .end }
        let descendants = Set(store.descendantPages(of: pageID).map(\.id))
        if let next = visible[(index + 1)...].first(where: { !descendants.contains($0) }) {
            return .before(next)
        }
        return .end
    }

    // MARK: - Keyboard (iPad)

    private var focusedPageID: UUID?

    func collectionView(_ collectionView: UICollectionView, didUpdateFocusIn context: UICollectionViewFocusUpdateContext,
                        with coordinator: UIFocusAnimationCoordinator) {
        focusedPageID = context.nextFocusedIndexPath.flatMap { dataSource.itemIdentifier(for: $0)?.pageID }
    }

    override var keyCommands: [UIKeyCommand]? {
        guard !isPicker else { return nil }
        var commands = [UIKeyCommand(title: "New Page", action: #selector(newPageCommand), input: "n", modifierFlags: [.shift, .command])]
        if focusedPageID != nil {
            let expand = UIKeyCommand(title: "Expand", action: #selector(expandCommand), input: UIKeyCommand.inputRightArrow)
            expand.wantsPriorityOverSystemBehavior = true
            let collapse = UIKeyCommand(title: "Collapse", action: #selector(collapseCommand), input: UIKeyCommand.inputLeftArrow)
            collapse.wantsPriorityOverSystemBehavior = true
            commands += [expand, collapse, UIKeyCommand(title: "Delete", action: #selector(deleteCommand), input: "\u{8}", modifierFlags: .command)]
        }
        return commands
    }

    @objc private func newPageCommand() { PageMenu.presentNewPageAlert(in: projectID, parentID: nil, from: self, store: store) }

    private func setFocusedExpanded(_ expanded: Bool) {
        guard let pageID = focusedPageID, dataSource.snapshot().indexOfSection(.all) != nil else { return }
        var outline = dataSource.snapshot(for: .all)
        guard let item = outline.items.first(where: { $0.pageID == pageID }) else { return }
        if expanded { outline.expand([item]) } else { outline.collapse([item]) }
        PageTreeExpansion.setExpanded(expanded, pageID: pageID, in: projectID, store: store)
        dataSource.apply(outline, to: .all, animatingDifferences: true)
    }

    @objc private func expandCommand() { setFocusedExpanded(true) }
    @objc private func collapseCommand() { setFocusedExpanded(false) }
    @objc private func deleteCommand() {
        guard let pageID = focusedPageID else { return }
        PageMenu.confirmDelete(pageID, from: self, store: store)
    }
}
