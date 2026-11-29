import UIKit

/// Global labels: create, rename and delete (§4.7.2). Pushed from Settings.
final class LabelsViewController: UIViewController, UICollectionViewDelegate {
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
        title = "Labels"
        navigationItem.largeTitleDisplayMode = .automatic
        let addButton = UIBarButtonItem(systemItem: .add, primaryAction: UIAction { [weak self] _ in
            self?.addLabel()
        })
        addButton.accessibilityLabel = "New Label"
        navigationItem.rightBarButtonItem = addButton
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
            configuration.trailingSwipeActionsConfigurationProvider = { indexPath in
                self?.trailingSwipeActions(at: indexPath)
            }
            let section = NSCollectionLayoutSection.list(using: configuration, layoutEnvironment: environment)
            section.contentInsetsReference = .readableContent
            return section
        }
    }

    private func configureDataSource() {
        let cellRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, UUID> { [weak self] cell, _, labelID in
            guard let self, let label = store.label(labelID) else { return }
            var content = UIListContentConfiguration.valueCell()
            content.text = label.displayName
            let count = store.issueCount(for: labelID)
            content.secondaryText = "\(count) \(count == 1 ? "issue" : "issues")"
            cell.contentConfiguration = content
        }
        dataSource = UICollectionViewDiffableDataSource<Section, UUID>(collectionView: collectionView) { collectionView, indexPath, labelID in
            collectionView.dequeueConfiguredReusableCell(using: cellRegistration, for: indexPath, item: labelID)
        }
    }

    func applySnapshot(animatingDifferences: Bool) {
        var snapshot = NSDiffableDataSourceSnapshot<Section, UUID>()
        let labels = store.labels
        if !labels.isEmpty {
            snapshot.appendSections([.main])
            snapshot.appendItems(labels.map(\.id))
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
        guard store.document.labels.isEmpty else {
            contentUnavailableConfiguration = nil
            return
        }
        var configuration = UIContentUnavailableConfiguration.empty()
        configuration.image = UIImage(systemName: "tag")
        configuration.text = "No Labels"
        configuration.secondaryText = "Add labels to issues to group related work."
        contentUnavailableConfiguration = configuration
    }

    // MARK: - Actions

    /// Valid when non-empty after normalising and not already used by another label.
    private func isAvailable(_ name: String, excluding labelID: UUID? = nil) -> Bool {
        let normalized = Label.normalizedName(name)
        return !normalized.isEmpty && store.label(named: normalized, excluding: labelID) == nil
    }

    private func addLabel() {
        let alert = TextInputAlert.make(title: "New Label", placeholder: "Name", actionTitle: "Add", autocapitalization: .none,
                                        isValid: { [weak self] in self?.isAvailable($0) ?? false }) { [weak self] name in
            guard let self else { return }
            store.addLabel(named: name, undoManager: undoManager)
        }
        present(alert, animated: true)
    }

    private func rename(_ labelID: UUID) {
        guard let label = store.label(labelID) else { return }
        let alert = TextInputAlert.make(title: "Rename", placeholder: "Name", text: label.name, actionTitle: "Save",
                                        autocapitalization: .none,
                                        isValid: { [weak self] in self?.isAvailable($0, excluding: labelID) ?? false }) { [weak self] name in
            guard let self else { return }
            store.renameLabel(labelID, to: name, undoManager: undoManager)
        }
        present(alert, animated: true)
    }

    /// No confirmation; undoable.
    private func trailingSwipeActions(at indexPath: IndexPath) -> UISwipeActionsConfiguration? {
        guard let labelID = dataSource.itemIdentifier(for: indexPath) else { return nil }
        let delete = UIContextualAction(style: .destructive, title: "Delete") { [weak self] _, _, completion in
            guard let self else { return completion(false) }
            store.deleteLabel(labelID, undoManager: undoManager)
            completion(true)
        }
        delete.image = UIImage(systemName: "trash")
        return UISwipeActionsConfiguration(actions: [delete])
    }

    // MARK: - UICollectionViewDelegate

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        false
    }

    func collectionView(_ collectionView: UICollectionView, performPrimaryActionForItemAt indexPath: IndexPath) {
        guard let labelID = dataSource.itemIdentifier(for: indexPath) else { return }
        rename(labelID)
    }
}
