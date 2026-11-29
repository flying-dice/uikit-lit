import UIKit

/// People, Labels, Archived Projects and data management (§4.7). The Settings tab on iPad with
/// the sidebar (no Done); a sheet with **Done** in compact, from the Projects list menu (D18).
final class SettingsViewController: UIViewController, UICollectionViewDelegate {
    enum Section: Hashable {
        case library, data, about
    }

    enum Item: Hashable {
        case people, labels, archived
        case export, restore, erase
        case version
    }

    private let store = Store.shared
    private let showsDoneButton: Bool
    private var collectionView: UICollectionView!
    private var dataSource: UICollectionViewDiffableDataSource<Section, Item>!

    init(showsDoneButton: Bool) {
        self.showsDoneButton = showsDoneButton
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
        title = "Settings"
        // A tab root: `.automatic` (§7.3) resolves to inline on iPadOS 18 with `.tabSidebar`; see NOTES.md.
        navigationItem.largeTitleDisplayMode = .always
        if showsDoneButton {
            navigationItem.rightBarButtonItem = UIBarButtonItem(systemItem: .done, primaryAction: UIAction { [weak self] _ in
                self?.dismiss(animated: true)
            })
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
        view.addSubview(collectionView)
    }

    private func makeLayout() -> UICollectionViewLayout {
        UICollectionViewCompositionalLayout { [weak self] sectionIndex, environment in
            var configuration = UICollectionLayoutListConfiguration(appearance: .insetGrouped)
            configuration.footerMode = self?.dataSource?.sectionIdentifier(for: sectionIndex) == .data ? .supplementary : .none
            let section = NSCollectionLayoutSection.list(using: configuration, layoutEnvironment: environment)
            section.contentInsetsReference = .readableContent
            return section
        }
    }

    private func configureDataSource() {
        let cellRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, Item> { [weak self] cell, _, item in
            guard let self else { return }
            var content = UIListContentConfiguration.valueCell()
            var accessories: [UICellAccessory] = []
            switch item {
            case .people:
                content.image = UIImage(systemName: "person.2")
                content.text = "People"
                content.secondaryText = String(store.document.people.count)
                accessories = [.disclosureIndicator()]
            case .labels:
                content.image = UIImage(systemName: "tag")
                content.text = "Labels"
                content.secondaryText = String(store.document.labels.count)
                accessories = [.disclosureIndicator()]
            case .archived:
                content.image = UIImage(systemName: "archivebox")
                content.text = "Archived Projects"
                content.secondaryText = String(store.archivedProjects.count)
                accessories = [.disclosureIndicator()]
            case .export:
                content.image = UIImage(systemName: "square.and.arrow.up")
                content.text = "Export Data…"
            case .restore:
                content.image = UIImage(systemName: "arrow.counterclockwise")
                content.text = "Restore Sample Data…"
            case .erase:
                content = .cell()
                content.text = "Erase All Data…"
                content.textProperties.color = .systemRed
            case .version:
                content.text = "Version"
                content.secondaryText = Self.versionString
            }
            cell.contentConfiguration = content
            cell.accessories = accessories
        }

        dataSource = UICollectionViewDiffableDataSource<Section, Item>(collectionView: collectionView) { collectionView, indexPath, item in
            collectionView.dequeueConfiguredReusableCell(using: cellRegistration, for: indexPath, item: item)
        }

        let footerRegistration = UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
            elementKind: UICollectionView.elementKindSectionFooter
        ) { footer, _, _ in
            var content = UIListContentConfiguration.footer()
            let device = UIDevice.current.userInterfaceIdiom == .pad ? "iPad" : "iPhone"
            content.text = "Projects keeps everything on this \(device). Nothing is synced or sent anywhere."
            footer.contentConfiguration = content
        }
        dataSource.supplementaryViewProvider = { collectionView, _, indexPath in
            collectionView.dequeueConfiguredReusableSupplementary(using: footerRegistration, for: indexPath)
        }
    }

    /// "1.0 (1)".
    private static var versionString: String {
        let info = Bundle.main.infoDictionary
        let version = info?["CFBundleShortVersionString"] as? String ?? "1.0"
        let build = info?["CFBundleVersion"] as? String ?? "1"
        return "\(version) (\(build))"
    }

    func applySnapshot(animatingDifferences: Bool) {
        var snapshot = NSDiffableDataSourceSnapshot<Section, Item>()
        snapshot.appendSections([.library, .data, .about])
        snapshot.appendItems([.people, .labels, .archived], toSection: .library)
        snapshot.appendItems([.export, .restore, .erase], toSection: .data)
        snapshot.appendItems([.version], toSection: .about)
        snapshot.reconfigureItems([.people, .labels, .archived])
        dataSource.apply(snapshot, animatingDifferences: animatingDifferences)
    }

    @objc private func storeDidChange(_ notification: Notification) {
        applySnapshot(animatingDifferences: false)
    }

    // MARK: - Actions

    /// §0 defers the share sheet: Export Data copies the JSON document to the pasteboard.
    private func exportData() {
        UIPasteboard.general.string = String(data: store.exportedJSON(), encoding: .utf8)
        UIAccessibility.post(notification: .announcement, argument: "Data copied")
    }

    private func confirmRestore() {
        let alert = UIAlertController(title: "Restore Sample Data?",
                                      message: "This adds the three sample projects again. Your own projects aren’t changed.",
                                      preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel))
        let restore = UIAlertAction(title: "Restore", style: .default) { [weak self] _ in
            guard let self else { return }
            store.restoreSampleData(undoManager: undoManager)
        }
        alert.addAction(restore)
        alert.preferredAction = restore
        present(alert, animated: true)
    }

    private func confirmErase() {
        let alert = UIAlertController(title: "Erase All Data?",
                                      message: "This deletes every project, issue, page, person and label on this device. You can’t undo this.",
                                      preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel))
        alert.addAction(UIAlertAction(title: "Erase", style: .destructive) { [weak self] _ in
            guard let self else { return }
            store.eraseAllData(undoManager: undoManager)
        })
        present(alert, animated: true)
    }

    // MARK: - UICollectionViewDelegate

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        false
    }

    func collectionView(_ collectionView: UICollectionView, canPerformPrimaryActionForItemAt indexPath: IndexPath) -> Bool {
        dataSource.itemIdentifier(for: indexPath) != .version
    }

    func collectionView(_ collectionView: UICollectionView, performPrimaryActionForItemAt indexPath: IndexPath) {
        switch dataSource.itemIdentifier(for: indexPath) {
        case .people: navigationController?.pushViewController(PeopleViewController(), animated: true)
        case .labels: navigationController?.pushViewController(LabelsViewController(), animated: true)
        case .archived: navigationController?.pushViewController(ArchivedProjectsViewController(), animated: true)
        case .export: exportData()
        case .restore: confirmRestore()
        case .erase: confirmErase()
        case .version, nil: break
        }
    }

    // MARK: - Keyboard

    override var keyCommands: [UIKeyCommand]? {
        guard showsDoneButton else { return nil }
        return [UIKeyCommand(title: "Done", action: #selector(doneCommand), input: UIKeyCommand.inputEscape)]
    }

    @objc private func doneCommand() {
        dismiss(animated: true)
    }
}
