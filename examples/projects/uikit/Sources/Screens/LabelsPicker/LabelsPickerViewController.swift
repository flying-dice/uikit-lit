import UIKit

/// Choose an issue's labels and create new ones on the spot (§4.12). Changes apply live through
/// `onChange`: to the issue from Issue Detail (undoable), or to the draft in the Issue Editor.
/// A popover on iPad, a sheet with medium and large detents on iPhone, a push inside the editor.
final class LabelsPickerViewController: UIViewController, UICollectionViewDelegate, UISearchResultsUpdating, UISearchBarDelegate {
    enum Section: Hashable {
        case create, labels
    }

    enum Item: Hashable {
        case create(String)
        case label(UUID)
    }

    private let store = Store.shared
    private let showsDoneButton: Bool
    private let onChange: ([UUID]) -> Void
    private var selected: [UUID]
    private var query = ""
    private let searchController = UISearchController(searchResultsController: nil)
    private var collectionView: UICollectionView!
    private var dataSource: UICollectionViewDiffableDataSource<Section, Item>!

    init(selectedLabelIDs: [UUID], showsDoneButton: Bool, onChange: @escaping ([UUID]) -> Void) {
        self.selected = selectedLabelIDs
        self.showsDoneButton = showsDoneButton
        self.onChange = onChange
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Labels"
        navigationItem.largeTitleDisplayMode = .never
        if showsDoneButton {
            navigationItem.rightBarButtonItem = UIBarButtonItem(systemItem: .done, primaryAction: UIAction { [weak self] _ in
                self?.dismiss(animated: true)
            })
        }
        searchController.obscuresBackgroundDuringPresentation = false
        searchController.searchResultsUpdater = self
        searchController.searchBar.placeholder = "Search or Create Label"
        searchController.searchBar.autocapitalizationType = .none
        searchController.searchBar.delegate = self
        navigationItem.searchController = searchController
        navigationItem.hidesSearchBarWhenScrolling = false
        configureCollectionView()
        configureDataSource()
        applySnapshot(animatingDifferences: false)
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        // The search field is focused on appear on iPad.
        if traitCollection.userInterfaceIdiom == .pad {
            searchController.searchBar.becomeFirstResponder()
        }
    }

    // MARK: - Setup

    private func configureCollectionView() {
        collectionView = UICollectionView(frame: view.bounds, collectionViewLayout: makeLayout())
        collectionView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        collectionView.backgroundColor = .systemGroupedBackground
        collectionView.keyboardDismissMode = .onDrag
        collectionView.delegate = self
        collectionView.allowsFocus = true
        view.addSubview(collectionView)
    }

    private func makeLayout() -> UICollectionViewLayout {
        UICollectionViewCompositionalLayout { [weak self] sectionIndex, environment in
            var configuration = UICollectionLayoutListConfiguration(appearance: .insetGrouped)
            let section = self?.dataSource?.sectionIdentifier(for: sectionIndex)
            configuration.footerMode = section == .labels && (self?.isAtLimit ?? false) ? .supplementary : .none
            let layoutSection = NSCollectionLayoutSection.list(using: configuration, layoutEnvironment: environment)
            layoutSection.contentInsetsReference = .readableContent
            return layoutSection
        }
    }

    private func configureDataSource() {
        let createRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, String> { cell, _, name in
            var content = UIListContentConfiguration.cell()
            content.image = UIImage(systemName: "plus.circle.fill")
            content.text = "Create “#\(name)”"
            content.textProperties.color = .tintColor
            cell.contentConfiguration = content
            cell.accessibilityTraits = .button
        }
        let labelRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, UUID> { [weak self] cell, _, labelID in
            guard let self, let label = store.label(labelID) else { return }
            var content = UIListContentConfiguration.cell()
            content.text = label.displayName
            let isSelected = selected.contains(labelID)
            if !isSelected && isAtLimit {
                content.textProperties.color = .secondaryLabel
            }
            cell.contentConfiguration = content
            cell.accessories = isSelected ? [.checkmark()] : []
            cell.accessibilityTraits = isSelected ? [.button, .selected] : [.button]
        }
        dataSource = UICollectionViewDiffableDataSource<Section, Item>(collectionView: collectionView) { collectionView, indexPath, item in
            switch item {
            case .create(let name):
                return collectionView.dequeueConfiguredReusableCell(using: createRegistration, for: indexPath, item: name)
            case .label(let id):
                return collectionView.dequeueConfiguredReusableCell(using: labelRegistration, for: indexPath, item: id)
            }
        }
        let footerRegistration = UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
            elementKind: UICollectionView.elementKindSectionFooter
        ) { footer, _, _ in
            var content = UIListContentConfiguration.footer()
            content.text = "Up to 10 labels per issue."
            footer.contentConfiguration = content
        }
        dataSource.supplementaryViewProvider = { collectionView, _, indexPath in
            collectionView.dequeueConfiguredReusableSupplementary(using: footerRegistration, for: indexPath)
        }
    }

    private var isAtLimit: Bool { selected.count >= IssueDraft.labelLimit }

    private var normalizedQuery: String { Label.normalizedName(query) }

    private var matchingLabels: [Label] {
        let labels = store.labels
        guard !normalizedQuery.isEmpty else { return labels }
        return labels.filter { $0.name.localizedStandardContains(normalizedQuery) }
    }

    func applySnapshot(animatingDifferences: Bool) {
        var snapshot = NSDiffableDataSourceSnapshot<Section, Item>()
        if !normalizedQuery.isEmpty && store.label(named: normalizedQuery) == nil {
            snapshot.appendSections([.create])
            snapshot.appendItems([.create(normalizedQuery)], toSection: .create)
        }
        let labels = matchingLabels
        if !labels.isEmpty {
            snapshot.appendSections([.labels])
            snapshot.appendItems(labels.map { .label($0.id) }, toSection: .labels)
        }
        snapshot.reconfigureItems(snapshot.itemIdentifiers.filter { dataSource.snapshot().indexOfItem($0) != nil })
        dataSource.apply(snapshot, animatingDifferences: animatingDifferences)
        setNeedsUpdateContentUnavailableConfiguration()
    }

    override func updateContentUnavailableConfiguration(using state: UIContentUnavailableConfigurationState) {
        guard store.document.labels.isEmpty && normalizedQuery.isEmpty else {
            contentUnavailableConfiguration = nil
            return
        }
        var configuration = UIContentUnavailableConfiguration.empty()
        configuration.image = UIImage(systemName: "tag")
        configuration.text = "No Labels"
        configuration.secondaryText = "Type a name above to create one."
        contentUnavailableConfiguration = configuration
    }

    // MARK: - Actions

    private func toggle(_ labelID: UUID) {
        if let index = selected.firstIndex(of: labelID) {
            selected.remove(at: index)
        } else {
            guard !isAtLimit else { return }
            selected.append(labelID)
        }
        onChange(selected)
        collectionView.collectionViewLayout.invalidateLayout()
        applySnapshot(animatingDifferences: false)
    }

    private func create(_ name: String) {
        guard !isAtLimit else { return }
        let id = store.addLabel(named: name, undoManager: undoManager)
        searchController.searchBar.text = ""
        query = ""
        toggle(id)
    }

    // MARK: - UISearchResultsUpdating / UISearchBarDelegate

    func updateSearchResults(for searchController: UISearchController) {
        query = searchController.searchBar.text ?? ""
        applySnapshot(animatingDifferences: false)
    }

    /// Return creates the label when there's no exact match, otherwise toggles the first match.
    func searchBarSearchButtonClicked(_ searchBar: UISearchBar) {
        let name = normalizedQuery
        guard !name.isEmpty else { return }
        if let existing = store.label(named: name) {
            toggle(existing.id)
        } else {
            create(name)
        }
    }

    // MARK: - UICollectionViewDelegate

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        false
    }

    func collectionView(_ collectionView: UICollectionView, performPrimaryActionForItemAt indexPath: IndexPath) {
        switch dataSource.itemIdentifier(for: indexPath) {
        case .create(let name): create(name)
        case .label(let id): toggle(id)
        case nil: break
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
