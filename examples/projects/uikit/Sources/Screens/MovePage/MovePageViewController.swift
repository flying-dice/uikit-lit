import UIKit

/// Reparent a page without dragging (§4.15). The first row is the project ("Top Level"), then
/// the whole tree expanded. The page and its descendants are disabled; the current parent is
/// labelled "Current". **Move** makes the page the destination's last child, as one undoable
/// "Move Page", and expands the destination in the tree.
final class MovePageViewController: UIViewController, UICollectionViewDelegate {
    enum Section: Hashable {
        case main
    }

    enum Item: Hashable {
        case topLevel
        case page(UUID)
    }

    let pageID: UUID
    private let store = Store.shared
    private let projectID: UUID
    private let currentParent: Item
    private var destination: Item
    private let disabledIDs: Set<UUID>
    private var collectionView: UICollectionView!
    private var dataSource: UICollectionViewDiffableDataSource<Section, Item>!
    private var moveButton: UIBarButtonItem!

    init(pageID: UUID) {
        self.pageID = pageID
        let page = Store.shared.page(pageID)
        self.projectID = page?.projectId ?? UUID()
        self.currentParent = page?.parentId.map(Item.page) ?? .topLevel
        self.destination = currentParent
        self.disabledIDs = Set([pageID] + Store.shared.descendantPages(of: pageID).map(\.id))
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Move Page"
        navigationItem.prompt = store.page(pageID)?.title
        navigationItem.largeTitleDisplayMode = .never
        navigationItem.leftBarButtonItem = UIBarButtonItem(systemItem: .cancel, primaryAction: UIAction { [weak self] _ in
            self?.dismiss(animated: true)
        })
        moveButton = UIBarButtonItem(title: "Move", primaryAction: UIAction { [weak self] _ in self?.move() })
        moveButton.style = .done
        navigationItem.rightBarButtonItem = moveButton
        configureCollectionView()
        configureDataSource()
        applySnapshot(animatingDifferences: false)
        updateMoveButton()
    }

    // MARK: - Setup

    private func configureCollectionView() {
        let layout = UICollectionViewCompositionalLayout { _, environment in
            let section = NSCollectionLayoutSection.list(using: UICollectionLayoutListConfiguration(appearance: .insetGrouped),
                                                         layoutEnvironment: environment)
            section.contentInsetsReference = .readableContent
            return section
        }
        collectionView = UICollectionView(frame: view.bounds, collectionViewLayout: layout)
        collectionView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        collectionView.backgroundColor = .systemGroupedBackground
        collectionView.delegate = self
        collectionView.allowsFocus = true
        view.addSubview(collectionView)
    }

    private func configureDataSource() {
        let registration = UICollectionView.CellRegistration<UICollectionViewListCell, Item> { [weak self] cell, _, item in
            self?.configure(cell, item: item)
        }
        dataSource = UICollectionViewDiffableDataSource<Section, Item>(collectionView: collectionView) { collectionView, indexPath, item in
            collectionView.dequeueConfiguredReusableCell(using: registration, for: indexPath, item: item)
        }
    }

    private func configure(_ cell: UICollectionViewListCell, item: Item) {
        var content: UIListContentConfiguration
        var isDisabled = false
        switch item {
        case .topLevel:
            content = .subtitleCell()
            if let project = store.project(projectID) {
                content.image = ProjectTile.image(symbolName: project.symbolName, color: project.color,
                                                  size: ProjectTile.scaledListSize(for: cell.traitCollection))
                content.text = project.name
            }
            content.secondaryText = "Top Level"
            content.secondaryTextProperties.color = .secondaryLabel
        case .page(let id):
            content = .cell()
            content.image = UIImage(systemName: "doc.text")
            content.imageProperties.tintColor = store.project(projectID)?.color.uiColor
            content.text = store.page(id)?.title
            isDisabled = disabledIDs.contains(id)
            if isDisabled {
                content.textProperties.color = .secondaryLabel
                content.imageProperties.tintColor = .secondaryLabel
            }
        }
        cell.contentConfiguration = content
        var accessories: [UICellAccessory] = []
        if item == currentParent { accessories.append(.label(text: "Current")) }
        if item == destination && item != currentParent { accessories.append(.checkmark()) }
        cell.accessories = accessories
        cell.accessibilityTraits = isDisabled ? [.notEnabled] : (item == destination ? [.button, .selected] : [.button])
    }

    /// The project row, then every page, all expanded.
    func applySnapshot(animatingDifferences: Bool) {
        var snapshot = NSDiffableDataSourceSnapshot<Section, Item>()
        snapshot.appendSections([.main])
        dataSource.apply(snapshot, animatingDifferences: false)
        var outline = NSDiffableDataSourceSectionSnapshot<Item>()
        outline.append([.topLevel])
        func append(childrenOf parentID: UUID?, under parent: Item?) {
            for page in store.childPages(of: parentID, inProject: projectID) {
                outline.append([.page(page.id)], to: parent)
                append(childrenOf: page.id, under: .page(page.id))
            }
        }
        append(childrenOf: nil, under: nil)
        outline.expand(outline.items)
        dataSource.apply(outline, to: .main, animatingDifferences: animatingDifferences)
    }

    private func updateMoveButton() {
        moveButton.isEnabled = destination != currentParent
    }

    private func move() {
        guard destination != currentParent else { return }
        let parentID: UUID?
        if case .page(let id) = destination { parentID = id } else { parentID = nil }
        store.movePage(pageID, toParent: parentID, undoManager: presentingViewController?.undoManager)
        if let parentID {
            PageTreeExpansion.setExpanded(true, pageID: parentID, in: projectID, store: store)
        }
        dismiss(animated: true)
    }

    // MARK: - UICollectionViewDelegate

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        false
    }

    func collectionView(_ collectionView: UICollectionView, canPerformPrimaryActionForItemAt indexPath: IndexPath) -> Bool {
        guard case .page(let id) = dataSource.itemIdentifier(for: indexPath) else { return true }
        return !disabledIDs.contains(id)
    }

    /// Tapping selects the destination.
    func collectionView(_ collectionView: UICollectionView, performPrimaryActionForItemAt indexPath: IndexPath) {
        guard let item = dataSource.itemIdentifier(for: indexPath) else { return }
        if case .page(let id) = item, disabledIDs.contains(id) { return }
        let previous = destination
        destination = item
        var snapshot = dataSource.snapshot()
        snapshot.reconfigureItems([previous, item].filter { snapshot.indexOfItem($0) != nil })
        dataSource.apply(snapshot, animatingDifferences: false)
        updateMoveButton()
    }

    // MARK: - Keyboard

    override var keyCommands: [UIKeyCommand]? {
        [
            UIKeyCommand(title: "Move", action: #selector(moveCommand), input: "\r", modifierFlags: .command),
            UIKeyCommand(title: "Cancel", action: #selector(cancelCommand), input: UIKeyCommand.inputEscape),
        ]
    }

    @objc private func moveCommand() { move() }
    @objc private func cancelCommand() { dismiss(animated: true) }
}
