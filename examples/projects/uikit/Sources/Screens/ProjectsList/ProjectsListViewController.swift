import UIKit

/// See, open, create, reorder and archive projects (§4.3). The Projects group's root in compact
/// and floating-bar modes; with the sidebar visible the sidebar plays this role.
final class ProjectsListViewController: UIViewController, UICollectionViewDelegate, UICollectionViewDragDelegate, UICollectionViewDropDelegate {
    enum Section: Hashable {
        case main
    }

    private let store = Store.shared
    private var collectionView: UICollectionView!
    private var dataSource: UICollectionViewDiffableDataSource<Section, UUID>!
    private var moreButton: UIBarButtonItem!
    private var addButton: UIBarButtonItem!
    private lazy var doneButton = UIBarButtonItem(systemItem: .done, primaryAction: UIAction { [weak self] _ in
        self?.setEditing(false, animated: true)
    })

    /// The screen takes first responder when it appears, so its key commands and the root's
    /// ⌘Z / shake to undo (§4.1.7) have a responder chain to travel.
    override var canBecomeFirstResponder: Bool { true }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        becomeFirstResponder()
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Projects"
        navigationItem.largeTitleDisplayMode = .always
        configureCollectionView()
        configureDataSource()
        configureNavigationItem()
        applySnapshot(animatingDifferences: false)
        NotificationCenter.default.addObserver(self, selector: #selector(storeDidChange(_:)), name: Store.didChangeNotification, object: store)
    }

    // MARK: - Setup

    private func configureCollectionView() {
        collectionView = UICollectionView(frame: view.bounds, collectionViewLayout: makeLayout())
        collectionView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        collectionView.backgroundColor = .systemGroupedBackground
        collectionView.delegate = self
        collectionView.dragDelegate = self
        collectionView.dropDelegate = self
        collectionView.dragInteractionEnabled = true
        collectionView.allowsFocus = true
        collectionView.selectionFollowsFocus = false
        collectionView.remembersLastFocusedIndexPath = true
        view.addSubview(collectionView)
    }

    private func makeLayout() -> UICollectionViewLayout {
        UICollectionViewCompositionalLayout { [weak self] _, environment in
            var configuration = UICollectionLayoutListConfiguration(appearance: .insetGrouped)
            configuration.footerMode = .supplementary
            configuration.trailingSwipeActionsConfigurationProvider = { indexPath in
                self?.trailingSwipeActions(at: indexPath)
            }
            let section = NSCollectionLayoutSection.list(using: configuration, layoutEnvironment: environment)
            section.contentInsetsReference = .readableContent
            return section
        }
    }

    private func configureNavigationItem() {
        let menu = UIMenu(children: [
            UIAction(title: "Edit List", image: UIImage(systemName: "pencil")) { [weak self] _ in
                self?.setEditing(true, animated: true)
            },
            UIAction(title: "Archived Projects", image: UIImage(systemName: "archivebox")) { [weak self] _ in
                self?.navigationController?.pushViewController(ArchivedProjectsViewController(), animated: true)
            },
            UIAction(title: "Settings…", image: UIImage(systemName: "gearshape")) { [weak self] _ in
                self?.presentSettings()
            },
        ])
        moreButton = UIBarButtonItem(image: UIImage(systemName: "ellipsis.circle"), menu: menu)
        moreButton.accessibilityLabel = "More"
        addButton = UIBarButtonItem(systemItem: .add, primaryAction: UIAction { [weak self] _ in
            self?.presentEditor(projectID: nil)
        })
        addButton.accessibilityLabel = "New Project"
        // Visual order left to right: More, Add.
        navigationItem.rightBarButtonItems = [addButton, moreButton]
    }

    private func configureDataSource() {
        let cellRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, UUID> { [weak self] cell, _, projectID in
            guard let self, let project = store.project(projectID) else { return }
            var content = UIListContentConfiguration.subtitleCell()
            content.image = ProjectTile.image(symbolName: project.symbolName, color: project.color,
                                              size: ProjectTile.scaledListSize(for: cell.traitCollection))
            content.text = project.name
            content.secondaryText = project.key
            content.secondaryTextProperties.font = UIFontMetrics(forTextStyle: .subheadline)
                .scaledFont(for: .monospacedSystemFont(ofSize: 15, weight: .regular))
            content.secondaryTextProperties.color = .secondaryLabel
            cell.contentConfiguration = content
            cell.accessories = [
                .label(text: String(store.openIssueCount(inProject: projectID))),
                .disclosureIndicator(displayed: .whenNotEditing),
                .reorder(displayed: .whenEditing),
            ]
            // The twin of the reorder drag (§6 row 30).
            cell.accessibilityCustomActions = [
                UIAccessibilityCustomAction(name: "Move Up") { [weak self] _ in
                    self?.moveProject(projectID, by: -1)
                    return true
                },
                UIAccessibilityCustomAction(name: "Move Down") { [weak self] _ in
                    self?.moveProject(projectID, by: 1)
                    return true
                },
            ]
        }

        dataSource = UICollectionViewDiffableDataSource<Section, UUID>(collectionView: collectionView) { collectionView, indexPath, projectID in
            collectionView.dequeueConfiguredReusableCell(using: cellRegistration, for: indexPath, item: projectID)
        }

        let footerRegistration = UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
            elementKind: UICollectionView.elementKindSectionFooter
        ) { [weak self] footer, _, _ in
            self?.configureFooter(footer)
        }
        dataSource.supplementaryViewProvider = { collectionView, _, indexPath in
            collectionView.dequeueConfiguredReusableSupplementary(using: footerRegistration, for: indexPath)
        }

        dataSource.reorderingHandlers.canReorderItem = { _ in true }
        dataSource.reorderingHandlers.didReorder = { [weak self] transaction in
            guard let self else { return }
            let ordered = transaction.finalSnapshot.itemIdentifiers
            for change in transaction.difference.insertions {
                if case .insert(_, let projectID, _) = change {
                    store.moveProject(projectID, in: ordered, undoManager: undoManager)
                }
            }
        }
    }

    /// One place up or down, announced as "Mobile App moved to position 2 of 3".
    private func moveProject(_ projectID: UUID, by offset: Int) {
        var ids = store.activeProjects.map(\.id)
        guard let index = ids.firstIndex(of: projectID), ids.indices.contains(index + offset),
              let project = store.project(projectID) else { return }
        ids.remove(at: index)
        ids.insert(projectID, at: index + offset)
        store.setProjectOrder(ids, undoManager: undoManager)
        UIAccessibility.post(notification: .announcement, argument: "\(project.name) moved to position \(index + offset + 1) of \(ids.count)")
    }

    /// "3 projects · On this iPhone".
    private func configureFooter(_ footer: UICollectionViewListCell) {
        var content = UIListContentConfiguration.footer()
        let count = store.activeProjects.count
        let device = UIDevice.current.userInterfaceIdiom == .pad ? "iPad" : "iPhone"
        content.text = (count == 1 ? "1 project" : "\(count) projects") + " · On this \(device)"
        footer.contentConfiguration = content
    }

    func applySnapshot(animatingDifferences: Bool) {
        var snapshot = NSDiffableDataSourceSnapshot<Section, UUID>()
        let projects = store.activeProjects
        if !projects.isEmpty {
            snapshot.appendSections([.main])
            snapshot.appendItems(projects.map(\.id))
        }
        let existing = Set(dataSource.snapshot().itemIdentifiers)
        snapshot.reconfigureItems(snapshot.itemIdentifiers.filter(existing.contains))
        dataSource.apply(snapshot, animatingDifferences: animatingDifferences)
        if let footer = collectionView.visibleSupplementaryViews(ofKind: UICollectionView.elementKindSectionFooter).first as? UICollectionViewListCell {
            configureFooter(footer)
        }
        setNeedsUpdateContentUnavailableConfiguration()
    }

    @objc private func storeDidChange(_ notification: Notification) {
        applySnapshot(animatingDifferences: view.window != nil)
    }

    // MARK: - Empty state

    override func updateContentUnavailableConfiguration(using state: UIContentUnavailableConfigurationState) {
        guard store.activeProjects.isEmpty else {
            contentUnavailableConfiguration = nil
            return
        }
        var configuration = UIContentUnavailableConfiguration.empty()
        configuration.image = UIImage(systemName: "square.stack.3d.up")
        configuration.text = "No Projects"
        configuration.secondaryText = "Create a project to track issues and write pages."
        var button = UIButton.Configuration.filled()
        button.title = "New Project"
        configuration.button = button
        configuration.buttonProperties.primaryAction = UIAction { [weak self] _ in
            self?.presentEditor(projectID: nil)
        }
        contentUnavailableConfiguration = configuration
    }

    // MARK: - Editing

    override func setEditing(_ editing: Bool, animated: Bool) {
        super.setEditing(editing, animated: animated)
        collectionView.isEditing = editing
        // In edit mode the More button becomes a bold Done.
        navigationItem.rightBarButtonItems = [addButton, editing ? doneButton : moreButton]
    }

    // MARK: - Actions

    private func presentEditor(projectID: UUID?) {
        SheetPresentation.present(ProjectEditorViewController(projectID: projectID), from: self)
    }

    private func presentSettings() {
        SheetPresentation.present(SettingsViewController(showsDoneButton: true), from: self, prefersLargeTitles: true)
    }

    private func archive(_ projectID: UUID) {
        store.archiveProject(projectID, undoManager: undoManager)
    }

    private func trailingSwipeActions(at indexPath: IndexPath) -> UISwipeActionsConfiguration? {
        guard let projectID = dataSource.itemIdentifier(for: indexPath) else { return nil }
        let archive = UIContextualAction(style: .normal, title: "Archive") { [weak self] _, _, completion in
            self?.archive(projectID)
            completion(true)
        }
        archive.image = UIImage(systemName: "archivebox")
        archive.backgroundColor = .systemPurple
        let edit = UIContextualAction(style: .normal, title: "Edit") { [weak self] _, _, completion in
            self?.presentEditor(projectID: projectID)
            completion(true)
        }
        edit.image = UIImage(systemName: "pencil")
        edit.backgroundColor = .systemGray
        let configuration = UISwipeActionsConfiguration(actions: [archive, edit])
        configuration.performsFirstActionWithFullSwipe = true
        return configuration
    }

    // MARK: - UICollectionViewDelegate

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        false
    }

    /// Tap selects the project's tab, which pushes Project Home.
    func collectionView(_ collectionView: UICollectionView, performPrimaryActionForItemAt indexPath: IndexPath) {
        guard let projectID = dataSource.itemIdentifier(for: indexPath) else { return }
        (tabBarController as? RootTabBarController)?.showProject(projectID)
    }

    func collectionView(_ collectionView: UICollectionView, contextMenuConfigurationForItemsAt indexPaths: [IndexPath],
                        point: CGPoint) -> UIContextMenuConfiguration? {
        guard indexPaths.count == 1, let projectID = dataSource.itemIdentifier(for: indexPaths[0]) else { return nil }
        return UIContextMenuConfiguration(actionProvider: { [weak self] _ in
            UIMenu(children: [
                UIAction(title: "New Issue", image: UIImage(systemName: "plus")) { _ in
                    guard let self else { return }
                    SheetPresentation.present(IssueEditorViewController(projectID: projectID), from: self)
                },
                UIAction(title: "Edit Project…", image: UIImage(systemName: "pencil")) { _ in
                    self?.presentEditor(projectID: projectID)
                },
                UIAction(title: "Archive Project", image: UIImage(systemName: "archivebox")) { _ in
                    self?.archive(projectID)
                },
            ])
        })
    }

    // MARK: - Drag to reorder (handled by the data source's reorderingHandlers)

    func collectionView(_ collectionView: UICollectionView, itemsForBeginning session: UIDragSession, at indexPath: IndexPath) -> [UIDragItem] {
        guard let projectID = dataSource.itemIdentifier(for: indexPath), let project = store.project(projectID) else { return [] }
        let item = UIDragItem(itemProvider: NSItemProvider(object: project.name as NSString))
        item.localObject = projectID
        return [item]
    }

    func collectionView(_ collectionView: UICollectionView, dropSessionDidUpdate session: UIDropSession,
                        withDestinationIndexPath destinationIndexPath: IndexPath?) -> UICollectionViewDropProposal {
        guard session.localDragSession != nil else { return UICollectionViewDropProposal(operation: .forbidden) }
        return UICollectionViewDropProposal(operation: .move, intent: .insertAtDestinationIndexPath)
    }

    func collectionView(_ collectionView: UICollectionView, performDropWith coordinator: UICollectionViewDropCoordinator) {
        // Local moves are applied by the data source through reorderingHandlers.
    }
}
