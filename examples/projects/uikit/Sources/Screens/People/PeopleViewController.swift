import UIKit

/// The local list of names used for assignees (§4.7.1). Pushed from Settings.
final class PeopleViewController: UIViewController, UICollectionViewDelegate {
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
        title = "People"
        navigationItem.largeTitleDisplayMode = .automatic
        let addButton = UIBarButtonItem(systemItem: .add, primaryAction: UIAction { [weak self] _ in
            self?.addPerson()
        })
        addButton.accessibilityLabel = "Add Person"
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
        let cellRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, UUID> { [weak self] cell, _, personID in
            guard let self, let person = store.person(personID) else { return }
            var content = UIListContentConfiguration.subtitleCell()
            content.image = InitialsAvatar.image(initials: person.initials, size: InitialsAvatar.scaledSize(for: cell.traitCollection))
            content.text = person.name
            let count = store.assignedIssueCount(for: personID)
            content.secondaryText = count == 0 ? "No assigned issues" : "\(count) assigned \(count == 1 ? "issue" : "issues")"
            content.secondaryTextProperties.color = .secondaryLabel
            cell.contentConfiguration = content
        }
        dataSource = UICollectionViewDiffableDataSource<Section, UUID>(collectionView: collectionView) { collectionView, indexPath, personID in
            collectionView.dequeueConfiguredReusableCell(using: cellRegistration, for: indexPath, item: personID)
        }
    }

    func applySnapshot(animatingDifferences: Bool) {
        var snapshot = NSDiffableDataSourceSnapshot<Section, UUID>()
        let people = store.people
        if !people.isEmpty {
            snapshot.appendSections([.main])
            snapshot.appendItems(people.map(\.id))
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
        guard store.document.people.isEmpty else {
            contentUnavailableConfiguration = nil
            return
        }
        var configuration = UIContentUnavailableConfiguration.empty()
        configuration.image = UIImage(systemName: "person.2")
        configuration.text = "No People"
        configuration.secondaryText = "Add people so you can assign issues to them."
        var button = UIButton.Configuration.filled()
        button.title = "Add Person"
        configuration.button = button
        configuration.buttonProperties.primaryAction = UIAction { [weak self] _ in
            self?.addPerson()
        }
        contentUnavailableConfiguration = configuration
    }

    // MARK: - Actions

    private func addPerson() {
        let alert = TextInputAlert.make(title: "Add Person", placeholder: "Name", actionTitle: "Add",
                                        isValid: { !$0.isEmpty && $0.count <= Person.nameLimit }) { [weak self] name in
            guard let self else { return }
            store.addPerson(named: name, undoManager: undoManager)
        }
        present(alert, animated: true)
    }

    private func rename(_ personID: UUID) {
        guard let person = store.person(personID) else { return }
        let alert = TextInputAlert.make(title: "Rename", placeholder: "Name", text: person.name, actionTitle: "Save",
                                        isValid: { !$0.isEmpty && $0.count <= Person.nameLimit }) { [weak self] name in
            guard let self else { return }
            store.renamePerson(personID, to: name, undoManager: undoManager)
        }
        present(alert, animated: true)
    }

    /// If the person has assignments, confirm first. Undoable either way.
    private func delete(_ personID: UUID, sourceView: UIView?, completion: @escaping (Bool) -> Void) {
        guard let person = store.person(personID) else { return completion(false) }
        let count = store.assignedIssueCount(for: personID)
        guard count > 0 else {
            store.deletePerson(personID, undoManager: undoManager)
            return completion(true)
        }
        let sheet = UIAlertController(title: "Delete \(person.name)?",
                                      message: "\(count) \(count == 1 ? "issue" : "issues") will become unassigned.",
                                      preferredStyle: .actionSheet)
        sheet.addAction(UIAlertAction(title: "Delete", style: .destructive) { [weak self] _ in
            guard let self else { return }
            store.deletePerson(personID, undoManager: undoManager)
            completion(true)
        })
        sheet.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completion(false) })
        sheet.popoverPresentationController?.sourceView = sourceView
        present(sheet, animated: true)
    }

    private func trailingSwipeActions(at indexPath: IndexPath) -> UISwipeActionsConfiguration? {
        guard let personID = dataSource.itemIdentifier(for: indexPath) else { return nil }
        let delete = UIContextualAction(style: .destructive, title: "Delete") { [weak self] _, view, completion in
            self?.delete(personID, sourceView: view, completion: completion)
        }
        delete.image = UIImage(systemName: "trash")
        return UISwipeActionsConfiguration(actions: [delete])
    }

    // MARK: - UICollectionViewDelegate

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        false
    }

    func collectionView(_ collectionView: UICollectionView, performPrimaryActionForItemAt indexPath: IndexPath) {
        guard let personID = dataSource.itemIdentifier(for: indexPath) else { return }
        rename(personID)
    }
}
