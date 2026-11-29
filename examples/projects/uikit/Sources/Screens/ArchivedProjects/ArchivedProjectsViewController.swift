import UIKit

/// Archived projects: unarchive, or delete permanently (§4.7.3). Pushed from Settings or the
/// Projects list menu.
final class ArchivedProjectsViewController: UIViewController, UICollectionViewDelegate {
    enum Section: Hashable {
        case main
    }

    private let store = Store.shared
    private var collectionView: UICollectionView!
    private var dataSource: UICollectionViewDiffableDataSource<Section, UUID>!

    /// The screen takes first responder when it appears, so its key commands and the root's
    /// ⌘Z / shake to undo (§4.1.7) have a responder chain to travel.
    override var canBecomeFirstResponder: Bool { true }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        becomeFirstResponder()
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Archived Projects"
        navigationItem.largeTitleDisplayMode = .automatic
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
        view.addSubview(collectionView)
    }

    private func makeLayout() -> UICollectionViewLayout {
        UICollectionViewCompositionalLayout { [weak self] _, environment in
            var configuration = UICollectionLayoutListConfiguration(appearance: .insetGrouped)
            configuration.leadingSwipeActionsConfigurationProvider = { indexPath in
                self?.leadingSwipeActions(at: indexPath)
            }
            configuration.trailingSwipeActionsConfigurationProvider = { indexPath in
                self?.trailingSwipeActions(at: indexPath)
            }
            let section = NSCollectionLayoutSection.list(using: configuration, layoutEnvironment: environment)
            section.contentInsetsReference = .readableContent
            return section
        }
    }

    private func configureDataSource() {
        let cellRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, UUID> { [weak self] cell, _, projectID in
            guard let self, let project = store.project(projectID) else { return }
            var content = UIListContentConfiguration.subtitleCell()
            content.image = ProjectTile.image(symbolName: project.symbolName, color: project.color,
                                              size: ProjectTile.scaledListSize(for: cell.traitCollection))
            content.text = project.name
            content.secondaryText = summary(for: project)
            content.secondaryTextProperties.color = .secondaryLabel
            cell.contentConfiguration = content
        }
        dataSource = UICollectionViewDiffableDataSource<Section, UUID>(collectionView: collectionView) { collectionView, indexPath, projectID in
            collectionView.dequeueConfiguredReusableCell(using: cellRegistration, for: indexPath, item: projectID)
        }
    }

    /// "Archived 3 Nov · 23 issues · 8 pages".
    private func summary(for project: Project) -> String {
        let issues = store.issues(inProject: project.id).count
        let pages = store.pages(inProject: project.id).count
        var parts: [String] = []
        if let archivedAt = project.archivedAt {
            parts.append("Archived " + DateText.shortDate(archivedAt))
        }
        parts.append("\(issues) \(issues == 1 ? "issue" : "issues")")
        parts.append("\(pages) \(pages == 1 ? "page" : "pages")")
        return parts.joined(separator: " · ")
    }

    func applySnapshot(animatingDifferences: Bool) {
        var snapshot = NSDiffableDataSourceSnapshot<Section, UUID>()
        let projects = store.archivedProjects
        if !projects.isEmpty {
            snapshot.appendSections([.main])
            snapshot.appendItems(projects.map(\.id))
        }
        let existing = Set(dataSource.snapshot().itemIdentifiers)
        snapshot.reconfigureItems(snapshot.itemIdentifiers.filter(existing.contains))
        dataSource.apply(snapshot, animatingDifferences: animatingDifferences)
        setNeedsUpdateContentUnavailableConfiguration()
    }

    @objc private func storeDidChange(_ notification: Notification) {
        applySnapshot(animatingDifferences: view.window != nil)
    }

    // MARK: - Empty state

    override func updateContentUnavailableConfiguration(using state: UIContentUnavailableConfigurationState) {
        guard store.archivedProjects.isEmpty else {
            contentUnavailableConfiguration = nil
            return
        }
        var configuration = UIContentUnavailableConfiguration.empty()
        configuration.image = UIImage(systemName: "archivebox")
        configuration.text = "No Archived Projects"
        configuration.secondaryText = "Projects you archive are kept here."
        contentUnavailableConfiguration = configuration
    }

    // MARK: - Actions

    private func unarchive(_ projectID: UUID) {
        store.unarchiveProject(projectID, undoManager: undoManager)
    }

    /// Irreversible, so it is confirmed with an alert.
    private func confirmDelete(_ projectID: UUID, completion: ((Bool) -> Void)? = nil) {
        guard let project = store.project(projectID) else { completion?(false); return }
        let issues = store.issues(inProject: projectID).count
        let pages = store.pages(inProject: projectID).count
        let alert = UIAlertController(
            title: "Delete \(project.name) Permanently?",
            message: "Its \(issues) \(issues == 1 ? "issue" : "issues") and \(pages) \(pages == 1 ? "page" : "pages") will be deleted. You can’t undo this.",
            preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completion?(false) })
        alert.addAction(UIAlertAction(title: "Delete", style: .destructive) { [weak self] _ in
            guard let self else { return }
            store.deleteProjectPermanently(projectID, undoManager: undoManager)
            completion?(true)
        })
        present(alert, animated: true)
    }

    private func leadingSwipeActions(at indexPath: IndexPath) -> UISwipeActionsConfiguration? {
        guard let projectID = dataSource.itemIdentifier(for: indexPath) else { return nil }
        let unarchive = UIContextualAction(style: .normal, title: "Unarchive") { [weak self] _, _, completion in
            self?.unarchive(projectID)
            completion(true)
        }
        unarchive.image = UIImage(systemName: "tray.and.arrow.up")
        unarchive.backgroundColor = .systemBlue
        return UISwipeActionsConfiguration(actions: [unarchive])
    }

    private func trailingSwipeActions(at indexPath: IndexPath) -> UISwipeActionsConfiguration? {
        guard let projectID = dataSource.itemIdentifier(for: indexPath) else { return nil }
        let delete = UIContextualAction(style: .destructive, title: "Delete") { [weak self] _, _, completion in
            self?.confirmDelete(projectID, completion: completion)
        }
        delete.image = UIImage(systemName: "trash")
        let configuration = UISwipeActionsConfiguration(actions: [delete])
        configuration.performsFirstActionWithFullSwipe = false
        return configuration
    }

    // MARK: - UICollectionViewDelegate

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        false
    }

    func collectionView(_ collectionView: UICollectionView, contextMenuConfigurationForItemsAt indexPaths: [IndexPath],
                        point: CGPoint) -> UIContextMenuConfiguration? {
        guard indexPaths.count == 1, let projectID = dataSource.itemIdentifier(for: indexPaths[0]) else { return nil }
        return UIContextMenuConfiguration(actionProvider: { [weak self] _ in
            UIMenu(children: [
                UIAction(title: "Unarchive", image: UIImage(systemName: "tray.and.arrow.up")) { _ in
                    self?.unarchive(projectID)
                },
                UIAction(title: "Delete", image: UIImage(systemName: "trash"), attributes: .destructive) { _ in
                    self?.confirmDelete(projectID)
                },
            ])
        })
    }
}
