import UIKit

/// Create or edit a project's name, key, summary, colour and icon, and archive it (§4.4).
/// Presented as an editor sheet (§4.1.5) inside a `UINavigationController`.
final class ProjectEditorViewController: UIViewController, UICollectionViewDelegate, UITextFieldDelegate,
    UIAdaptivePresentationControllerDelegate {
    enum Section: Hashable {
        case preview, details, color, icon, actions
    }

    enum Item: Hashable {
        case preview, name, key, summary
        case color(ProjectColor)
        case icon(String)
        case archive
    }

    /// The editable fields. Dirty = differs from the initial values.
    private struct Draft: Equatable {
        var name = ""
        var key = ""
        var summary = ""
        var color = ProjectColor.blue
        var symbolName = "iphone"
    }

    private let store = Store.shared
    private let projectID: UUID?
    private let initialDraft: Draft
    private var draft: Draft
    /// While creating, the key follows the name until the user touches Key.
    private var keyWasEdited: Bool

    private var collectionView: UICollectionView!
    private var dataSource: UICollectionViewDiffableDataSource<Section, Item>!
    private var saveButton: UIBarButtonItem!

    init(projectID: UUID?) {
        self.projectID = projectID
        var draft = Draft()
        if let projectID, let project = Store.shared.project(projectID) {
            draft = Draft(name: project.name, key: project.key, summary: project.summary,
                          color: project.color, symbolName: project.symbolName)
        }
        self.initialDraft = draft
        self.draft = draft
        self.keyWasEdited = projectID != nil
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    private var isCreating: Bool { projectID == nil }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = isCreating ? "New Project" : "Edit Project"
        navigationItem.largeTitleDisplayMode = .never
        configureNavigationItem()
        configureCollectionView()
        configureDataSource()
        applySnapshot(animatingDifferences: false)
        navigationController?.presentationController?.delegate = self
        updateSaveState()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        if isCreating, let cell = cell(for: .name) {
            cell.textField.becomeFirstResponder()
        }
    }

    // MARK: - Setup

    private func configureNavigationItem() {
        navigationItem.leftBarButtonItem = UIBarButtonItem(systemItem: .cancel, primaryAction: UIAction { [weak self] _ in
            self?.cancel()
        })
        saveButton = UIBarButtonItem(title: isCreating ? "Add" : "Done", primaryAction: UIAction { [weak self] _ in
            self?.save()
        })
        saveButton.style = .done
        navigationItem.rightBarButtonItem = saveButton
    }

    private func configureCollectionView() {
        let layout = makeLayout()
        layout.register(GroupedBackgroundView.self, forDecorationViewOfKind: GroupedBackgroundView.elementKind)
        collectionView = UICollectionView(frame: view.bounds, collectionViewLayout: layout)
        collectionView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        collectionView.backgroundColor = .systemGroupedBackground
        collectionView.keyboardDismissMode = .interactive
        collectionView.allowsFocus = true
        collectionView.delegate = self
        view.addSubview(collectionView)
    }

    private func makeLayout() -> UICollectionViewCompositionalLayout {
        UICollectionViewCompositionalLayout { [weak self] sectionIndex, environment in
            guard let self, let section = dataSource?.sectionIdentifier(for: sectionIndex) else { return nil }
            switch section {
            case .preview:
                let size = NSCollectionLayoutSize(widthDimension: .fractionalWidth(1), heightDimension: .estimated(140))
                let group = NSCollectionLayoutGroup.vertical(layoutSize: size, subitems: [NSCollectionLayoutItem(layoutSize: size)])
                let layoutSection = NSCollectionLayoutSection(group: group)
                layoutSection.contentInsetsReference = .readableContent
                layoutSection.contentInsets = NSDirectionalEdgeInsets(top: 8, leading: 0, bottom: 0, trailing: 0)
                return layoutSection
            case .details, .actions:
                var configuration = UICollectionLayoutListConfiguration(appearance: .insetGrouped)
                configuration.footerMode = section == .details ? .supplementary : .none
                let layoutSection = NSCollectionLayoutSection.list(using: configuration, layoutEnvironment: environment)
                layoutSection.contentInsetsReference = .readableContent
                return layoutSection
            case .color, .icon:
                return makeGridSection(environment: environment)
            }
        }
    }

    /// 6 columns (4 at accessibility sizes), items at least 44 × 44 pt, on a grouped-style background.
    /// The background lines up with the inset-grouped cards by taking the horizontal insets an
    /// inset-grouped list section computes for the same environment.
    private func makeGridSection(environment: NSCollectionLayoutEnvironment) -> NSCollectionLayoutSection {
        let columns = environment.traitCollection.preferredContentSizeCategory.isAccessibilityCategory ? 4 : 6
        let item = NSCollectionLayoutItem(layoutSize: NSCollectionLayoutSize(
            widthDimension: .fractionalWidth(1 / CGFloat(columns)), heightDimension: .fractionalHeight(1)))
        let group = NSCollectionLayoutGroup.horizontal(
            layoutSize: NSCollectionLayoutSize(widthDimension: .fractionalWidth(1), heightDimension: .absolute(52)),
            repeatingSubitem: item, count: columns)
        let section = NSCollectionLayoutSection(group: group)
        let listInsets = NSCollectionLayoutSection.list(using: UICollectionLayoutListConfiguration(appearance: .insetGrouped),
                                                        layoutEnvironment: environment).contentInsets
        section.contentInsetsReference = .readableContent
        section.contentInsets = NSDirectionalEdgeInsets(top: 35 + 8, leading: listInsets.leading + 8,
                                                        bottom: 8, trailing: listInsets.trailing + 8)
        let background = NSCollectionLayoutDecorationItem.background(elementKind: GroupedBackgroundView.elementKind)
        background.contentInsets = NSDirectionalEdgeInsets(top: 35, leading: listInsets.leading, bottom: 0, trailing: listInsets.trailing)
        section.decorationItems = [background]
        return section
    }

    private func configureDataSource() {
        let previewRegistration = UICollectionView.CellRegistration<ProjectPreviewCell, Item> { [weak self] cell, _, _ in
            guard let self else { return }
            cell.tileView.image = ProjectTile.image(symbolName: draft.symbolName, color: draft.color, size: ProjectTile.editorSize)
            let name = draft.name.trimmingCharacters(in: .whitespaces)
            cell.nameLabel.text = name.isEmpty ? "New Project" : name
            cell.nameLabel.textColor = name.isEmpty ? .tertiaryLabel : .label
        }

        let textFieldRegistration = UICollectionView.CellRegistration<TextFieldCell, Item> { [weak self] cell, _, item in
            self?.configureTextField(cell, for: item)
        }

        let gridRegistration = UICollectionView.CellRegistration<SymbolGridCell, Item> { [weak self] cell, _, item in
            guard let self else { return }
            switch item {
            case .color(let color):
                let isSelected = color == draft.color
                cell.configure(symbolName: "circle.fill",
                               symbolConfiguration: UIImage.SymbolConfiguration(pointSize: 30),
                               tintColor: color.uiColor,
                               backingSymbolName: isSelected ? "circle" : nil,
                               backingTintColor: .label,
                               accessibilityLabel: color.title,
                               isSelected: isSelected)
            case .icon(let symbolName):
                let isSelected = symbolName == draft.symbolName
                cell.configure(symbolName: symbolName,
                               symbolConfiguration: UIImage.SymbolConfiguration(textStyle: .title3),
                               tintColor: isSelected ? draft.color.uiColor : .secondaryLabel,
                               backingSymbolName: isSelected ? "circle.fill" : nil,
                               backingTintColor: .tertiarySystemFill,
                               accessibilityLabel: symbolName.replacingOccurrences(of: ".", with: " "),
                               isSelected: isSelected)
            default:
                break
            }
        }

        let actionRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, Item> { cell, _, _ in
            var content = UIListContentConfiguration.cell()
            content.text = "Archive Project"
            content.textProperties.color = .tintColor
            cell.contentConfiguration = content
            cell.accessibilityTraits = .button
        }

        dataSource = UICollectionViewDiffableDataSource<Section, Item>(collectionView: collectionView) { collectionView, indexPath, item in
            switch item {
            case .preview:
                return collectionView.dequeueConfiguredReusableCell(using: previewRegistration, for: indexPath, item: item)
            case .name, .key, .summary:
                return collectionView.dequeueConfiguredReusableCell(using: textFieldRegistration, for: indexPath, item: item)
            case .color, .icon:
                return collectionView.dequeueConfiguredReusableCell(using: gridRegistration, for: indexPath, item: item)
            case .archive:
                return collectionView.dequeueConfiguredReusableCell(using: actionRegistration, for: indexPath, item: item)
            }
        }

        let footerRegistration = UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
            elementKind: UICollectionView.elementKindSectionFooter
        ) { [weak self] footer, _, _ in
            self?.configureKeyFooter(footer)
        }
        dataSource.supplementaryViewProvider = { collectionView, _, indexPath in
            collectionView.dequeueConfiguredReusableSupplementary(using: footerRegistration, for: indexPath)
        }
    }

    private func configureTextField(_ cell: TextFieldCell, for item: Item) {
        let textField = cell.textField
        textField.delegate = self
        textField.removeTarget(nil, action: nil, for: .allEvents)
        switch item {
        case .name:
            textField.placeholder = "Name"
            textField.text = draft.name
            textField.autocapitalizationType = .words
            textField.autocorrectionType = .default
            textField.returnKeyType = .next
            textField.addTarget(self, action: #selector(nameChanged(_:)), for: .editingChanged)
        case .key:
            textField.placeholder = "KEY"
            textField.text = draft.key
            textField.autocapitalizationType = .allCharacters
            textField.autocorrectionType = .no
            textField.spellCheckingType = .no
            textField.returnKeyType = .next
            textField.addTarget(self, action: #selector(keyChanged(_:)), for: .editingChanged)
        case .summary:
            textField.placeholder = "Summary (Optional)"
            textField.text = draft.summary
            textField.autocapitalizationType = .sentences
            textField.autocorrectionType = .default
            textField.returnKeyType = .done
            textField.addTarget(self, action: #selector(summaryChanged(_:)), for: .editingChanged)
        default:
            break
        }
        textField.accessibilityLabel = textField.placeholder
    }

    func applySnapshot(animatingDifferences: Bool) {
        var snapshot = NSDiffableDataSourceSnapshot<Section, Item>()
        snapshot.appendSections([.preview, .details, .color, .icon])
        snapshot.appendItems([.preview], toSection: .preview)
        snapshot.appendItems([.name, .key, .summary], toSection: .details)
        snapshot.appendItems(ProjectColor.allCases.map(Item.color), toSection: .color)
        snapshot.appendItems(ProjectSymbol.all.map(Item.icon), toSection: .icon)
        if !isCreating {
            snapshot.appendSections([.actions])
            snapshot.appendItems([.archive], toSection: .actions)
        }
        dataSource.apply(snapshot, animatingDifferences: animatingDifferences)
    }

    private func reconfigure(_ items: [Item]) {
        var snapshot = dataSource.snapshot()
        snapshot.reconfigureItems(items)
        dataSource.apply(snapshot, animatingDifferences: false)
    }

    private func cell(for item: Item) -> TextFieldCell? {
        dataSource.indexPath(for: item).flatMap { collectionView.cellForItem(at: $0) as? TextFieldCell }
    }

    // MARK: - Validation

    private var trimmedName: String { draft.name.trimmingCharacters(in: .whitespacesAndNewlines) }

    private var keyError: String? {
        if !Project.isValidKey(draft.key) {
            return "Use 2–5 letters or digits, starting with a letter."
        }
        if let other = store.project(usingKey: draft.key, excluding: projectID) {
            return "\(draft.key) is already used by \(other.name)."
        }
        return nil
    }

    private var isValid: Bool {
        !trimmedName.isEmpty && trimmedName.count <= Project.nameLimit && keyError == nil
    }

    private var isDirty: Bool { draft != initialDraft }

    private func updateSaveState() {
        saveButton.isEnabled = isValid
        isModalInPresentation = isDirty
    }

    private func configureKeyFooter(_ footer: UICollectionViewListCell) {
        var content = UIListContentConfiguration.footer()
        if !draft.key.isEmpty || keyWasEdited, let error = keyError {
            content.text = error
            content.textProperties.color = .systemRed
        } else if let projectID, draft.key != initialDraft.key {
            let count = store.issues(inProject: projectID).count
            content.text = "Changing the key relabels all \(count) \(count == 1 ? "issue" : "issues")."
        } else {
            content.text = "Issue IDs look like \(Project.isValidKey(draft.key) ? draft.key : "MOB")-12."
        }
        footer.contentConfiguration = content
    }

    private func updateKeyFooter() {
        guard let indexPath = dataSource.indexPath(for: .name) else { return }
        let footerIndexPath = IndexPath(item: 0, section: indexPath.section)
        if let footer = collectionView.supplementaryView(forElementKind: UICollectionView.elementKindSectionFooter,
                                                         at: footerIndexPath) as? UICollectionViewListCell {
            configureKeyFooter(footer)
        }
    }

    private func draftDidChange() {
        updateSaveState()
        updateKeyFooter()
    }

    // MARK: - Text input

    @objc private func nameChanged(_ textField: UITextField) {
        draft.name = String((textField.text ?? "").prefix(Project.nameLimit))
        var items: [Item] = [.preview]
        if isCreating && !keyWasEdited {
            draft.key = Project.suggestedKey(for: draft.name)
            items.append(.key)
        }
        reconfigure(items)
        draftDidChange()
    }

    @objc private func keyChanged(_ textField: UITextField) {
        let key = String((textField.text ?? "").uppercased().filter { $0.isLetter || $0.isNumber }.prefix(5))
        if textField.text != key { textField.text = key }
        keyWasEdited = true
        draft.key = key
        draftDidChange()
    }

    @objc private func summaryChanged(_ textField: UITextField) {
        draft.summary = String((textField.text ?? "").prefix(Project.summaryLimit))
        draftDidChange()
    }

    func textFieldShouldReturn(_ textField: UITextField) -> Bool {
        if textField === cell(for: .name)?.textField {
            cell(for: .key)?.textField.becomeFirstResponder()
        } else if textField === cell(for: .key)?.textField {
            cell(for: .summary)?.textField.becomeFirstResponder()
        } else {
            textField.resignFirstResponder()
        }
        return false
    }

    // MARK: - UICollectionViewDelegate

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        false
    }

    func collectionView(_ collectionView: UICollectionView, canPerformPrimaryActionForItemAt indexPath: IndexPath) -> Bool {
        switch dataSource.itemIdentifier(for: indexPath) {
        case .color, .icon, .archive: return true
        default: return false
        }
    }

    func collectionView(_ collectionView: UICollectionView, performPrimaryActionForItemAt indexPath: IndexPath) {
        switch dataSource.itemIdentifier(for: indexPath) {
        case .color(let color):
            guard color != draft.color else { return }
            draft.color = color
            reconfigure([.preview] + ProjectColor.allCases.map(Item.color) + [.icon(draft.symbolName)])
            draftDidChange()
        case .icon(let symbolName):
            guard symbolName != draft.symbolName else { return }
            let previous = draft.symbolName
            draft.symbolName = symbolName
            reconfigure([.preview, .icon(previous), .icon(symbolName)])
            draftDidChange()
        case .archive:
            archive()
        default:
            break
        }
    }

    // MARK: - Actions

    private func save() {
        guard isValid else { return }
        let undoManager = presentingViewController?.undoManager
        let summary = draft.summary.trimmingCharacters(in: .whitespacesAndNewlines)
        if let projectID {
            store.updateProject(projectID, name: trimmedName, key: draft.key, summary: summary,
                                symbolName: draft.symbolName, color: draft.color, undoManager: undoManager)
        } else {
            store.createProject(name: trimmedName, key: draft.key, summary: summary,
                                symbolName: draft.symbolName, color: draft.color, undoManager: undoManager)
        }
        dismiss(animated: true)
    }

    private func cancel() {
        if isDirty {
            confirmDiscard()
        } else {
            dismiss(animated: true)
        }
    }

    /// Dismisses the sheet, archives with undo; the root then selects another tab (§3.6).
    private func archive() {
        guard let projectID else { return }
        let undoManager = presentingViewController?.undoManager
        dismiss(animated: true) { [store] in
            store.archiveProject(projectID, undoManager: undoManager)
        }
    }

    private func confirmDiscard() {
        let sheet = UIAlertController(title: nil, message: nil, preferredStyle: .actionSheet)
        sheet.addAction(UIAlertAction(title: "Discard Changes", style: .destructive) { [weak self] _ in
            self?.dismiss(animated: true)
        })
        sheet.addAction(UIAlertAction(title: "Keep Editing", style: .cancel))
        sheet.popoverPresentationController?.sourceItem = navigationItem.leftBarButtonItem
        present(sheet, animated: true)
    }

    // MARK: - UIAdaptivePresentationControllerDelegate

    func presentationControllerDidAttemptToDismiss(_ presentationController: UIPresentationController) {
        confirmDiscard()
    }

    // MARK: - Keyboard

    override var keyCommands: [UIKeyCommand]? {
        [
            UIKeyCommand(title: isCreating ? "Add" : "Done", action: #selector(saveCommand), input: "\r", modifierFlags: .command),
            UIKeyCommand(title: "Cancel", action: #selector(cancelCommand), input: UIKeyCommand.inputEscape),
        ]
    }

    @objc private func saveCommand() { save() }
    @objc private func cancelCommand() { cancel() }
}
