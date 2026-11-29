import UIKit

/// Create an issue, or edit every field of one (§4.11). An editor sheet (§4.1.5). Add creates
/// the issue at the bottom of the backlog; Done saves every change as one "Edit Issue" step.
///
/// §0 defers the formatting bar: the description is plain markdown editing.
final class IssueEditorViewController: UIViewController, UICollectionViewDelegate, UITextFieldDelegate, UITextViewDelegate,
    UIAdaptivePresentationControllerDelegate {
    enum Section: Hashable {
        case project, main, description, details
    }

    enum Item: Hashable {
        case project
        case title
        case typeSegments, typePopUp
        case description
        case statusSegments, statusPopUp
        case priority, assignee, labels, dueDate, dueDatePicker
    }

    /// Which field gets the cursor when the sheet appears.
    enum Focus {
        case title, description
    }

    private let store = Store.shared
    private(set) var projectID: UUID
    let issueID: UUID?
    /// Opened outside a project (the global ⌘N): a Project row picks where the issue goes.
    private let choosesProject: Bool
    private static let lastProjectKey = "issueEditor.lastProject"
    private let focus: Focus?
    private let initialDraft: IssueDraft
    private var draft: IssueDraft

    private var collectionView: UICollectionView!
    private var dataSource: UICollectionViewDiffableDataSource<Section, Item>!
    private var saveButton: UIBarButtonItem!

    /// - Parameters:
    ///   - projectID: where a new issue goes. `nil` (create only) shows the Project row, which
    ///     defaults to the last project used (§4.11).
    ///   - issueID: the issue to edit, or `nil` to create one in `projectID`.
    ///   - draft: initial fields for a new issue (title from quick add, status from a board column).
    init(projectID: UUID?, issueID: UUID? = nil, draft: IssueDraft? = nil, focus: Focus? = nil) {
        let active = Store.shared.activeProjects
        let lastUsed = UserDefaults.standard.string(forKey: Self.lastProjectKey).flatMap(UUID.init(uuidString:))
        self.choosesProject = projectID == nil && issueID == nil
        self.projectID = projectID ?? active.first(where: { $0.id == lastUsed })?.id ?? active.first?.id ?? UUID()
        self.issueID = issueID
        let initial = issueID.flatMap { Store.shared.issue($0) }.map(IssueDraft.init(issue:)) ?? draft ?? IssueDraft()
        self.initialDraft = initial
        self.draft = initial
        self.focus = focus ?? (issueID == nil ? .title : nil)
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    private var isCreating: Bool { issueID == nil }

    override func viewDidLoad() {
        super.viewDidLoad()
        if let issueID, let issue = store.issue(issueID) {
            title = "Edit \(store.key(for: issue))"
        } else {
            title = "New Issue"
        }
        navigationItem.largeTitleDisplayMode = .never
        view.backgroundColor = .systemGroupedBackground
        configureNavigationItem()
        configureCollectionView()
        configureDataSource()
        applySnapshot(animatingDifferences: false)
        navigationController?.presentationController?.delegate = self
        updateSaveState()
        registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (self: Self, _: UITraitCollection) in
            self.applySnapshot(animatingDifferences: false)
        }
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        switch focus {
        case .title: textFieldCell()?.textField.becomeFirstResponder()
        case .description: textViewCell()?.textView.becomeFirstResponder()
        case nil: break
        }
    }

    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        // Back from the Labels Picker pushed inside this sheet.
        if dataSource != nil {
            reconfigure([.labels])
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
        collectionView = UICollectionView(frame: .zero, collectionViewLayout: makeLayout())
        collectionView.backgroundColor = .systemGroupedBackground
        collectionView.keyboardDismissMode = .interactive
        collectionView.selfSizingInvalidation = .enabledIncludingConstraints
        collectionView.allowsFocus = true
        collectionView.delegate = self
        collectionView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(collectionView)
        NSLayoutConstraint.activate([
            collectionView.topAnchor.constraint(equalTo: view.topAnchor),
            collectionView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            collectionView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            collectionView.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor),
        ])
    }

    private func makeLayout() -> UICollectionViewLayout {
        UICollectionViewCompositionalLayout { [weak self] sectionIndex, environment in
            let section = self?.dataSource?.sectionIdentifier(for: sectionIndex)
            var configuration = UICollectionLayoutListConfiguration(appearance: .insetGrouped)
            configuration.headerMode = section == .main || section == .project ? .none : .supplementary
            configuration.footerMode = section == .description || (section == .details && self?.isCreating == false) ? .supplementary : .none
            let layoutSection = NSCollectionLayoutSection.list(using: configuration, layoutEnvironment: environment)
            layoutSection.contentInsetsReference = .readableContent
            return layoutSection
        }
    }

    private func configureDataSource() {
        let titleRegistration = UICollectionView.CellRegistration<TextFieldCell, Item> { [weak self] cell, _, _ in
            guard let self else { return }
            let textField = cell.textField
            textField.placeholder = "Title"
            textField.accessibilityLabel = "Title"
            textField.text = draft.title
            textField.autocapitalizationType = .sentences
            textField.returnKeyType = .next
            textField.delegate = self
            textField.removeTarget(nil, action: nil, for: .allEvents)
            textField.addTarget(self, action: #selector(titleChanged(_:)), for: .editingChanged)
        }

        let segmentsRegistration = UICollectionView.CellRegistration<SegmentedControlCell, Item> { [weak self] cell, _, item in
            guard let self else { return }
            if item == .typeSegments {
                cell.configure(actions: IssueType.allCases.map { type in
                    UIAction(title: type.title) { [weak self] _ in self?.setType(type) }
                }, selectedIndex: IssueType.allCases.firstIndex(of: draft.type) ?? 0)
                cell.segmentedControl.accessibilityLabel = "Type"
            } else {
                cell.configure(actions: IssueStatus.allCases.map { status in
                    UIAction(title: status.title) { [weak self] _ in self?.setStatus(status) }
                }, selectedIndex: IssueStatus.allCases.firstIndex(of: draft.status) ?? 0)
                cell.segmentedControl.accessibilityLabel = "Status"
            }
        }

        let descriptionRegistration = UICollectionView.CellRegistration<TextViewCell, Item> { [weak self] cell, _, _ in
            guard let self else { return }
            cell.textView.text = draft.descriptionMarkdown
            cell.textView.delegate = self
            cell.textView.accessibilityLabel = "Description"
            cell.placeholderLabel.text = "Add a description"
            cell.updatePlaceholder()
        }

        let rowRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, Item> { [weak self] cell, _, item in
            self?.configureRow(cell, item: item)
        }

        let datePickerRegistration = UICollectionView.CellRegistration<DatePickerCell, Item> { [weak self] cell, _, _ in
            guard let self else { return }
            let picker = cell.datePicker
            picker.date = draft.dueDate.flatMap { DateOnly.date(from: $0) } ?? AppClock.now
            picker.removeTarget(nil, action: nil, for: .allEvents)
            picker.addTarget(self, action: #selector(dueDatePicked(_:)), for: .valueChanged)
        }

        dataSource = UICollectionViewDiffableDataSource<Section, Item>(collectionView: collectionView) { collectionView, indexPath, item in
            switch item {
            case .title:
                return collectionView.dequeueConfiguredReusableCell(using: titleRegistration, for: indexPath, item: item)
            case .typeSegments, .statusSegments:
                return collectionView.dequeueConfiguredReusableCell(using: segmentsRegistration, for: indexPath, item: item)
            case .description:
                return collectionView.dequeueConfiguredReusableCell(using: descriptionRegistration, for: indexPath, item: item)
            case .dueDatePicker:
                return collectionView.dequeueConfiguredReusableCell(using: datePickerRegistration, for: indexPath, item: item)
            default:
                return collectionView.dequeueConfiguredReusableCell(using: rowRegistration, for: indexPath, item: item)
            }
        }

        let headerRegistration = UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
            elementKind: UICollectionView.elementKindSectionHeader
        ) { [weak self] header, _, indexPath in
            var content = UIListContentConfiguration.header()
            content.text = self?.dataSource.sectionIdentifier(for: indexPath.section) == .description ? "Description" : "Details"
            header.contentConfiguration = content
            header.accessibilityTraits = .header
        }
        let footerRegistration = UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
            elementKind: UICollectionView.elementKindSectionFooter
        ) { [weak self] footer, _, indexPath in
            guard let self else { return }
            var content = UIListContentConfiguration.footer()
            if dataSource.sectionIdentifier(for: indexPath.section) == .description {
                let key = store.project(projectID).map { "\($0.key)-4" } ?? "MOB-4"
                content.text = "Markdown supported: **bold**, _italic_, `code`, lists, links. Type an issue key like \(key) to link it."
            } else if let issueID, let issue = store.issue(issueID) {
                content.text = DateText.issueFooter(for: issue, includesCompleted: false)
            }
            footer.contentConfiguration = content
        }
        dataSource.supplementaryViewProvider = { collectionView, kind, indexPath in
            if kind == UICollectionView.elementKindSectionHeader {
                return collectionView.dequeueConfiguredReusableSupplementary(using: headerRegistration, for: indexPath)
            }
            return collectionView.dequeueConfiguredReusableSupplementary(using: footerRegistration, for: indexPath)
        }
    }

    private func configureRow(_ cell: UICollectionViewListCell, item: Item) {
        var content = UIListContentConfiguration.valueCell()
        var accessories: [UICellAccessory] = []
        switch item {
        case .project:
            content.text = "Project"
            content.secondaryText = store.project(projectID)?.name
            accessories = [.popUpMenu(UIMenu(options: .singleSelection, children: store.activeProjects.map { project in
                UIAction(title: project.name, image: ProjectTile.image(symbolName: project.symbolName, color: project.color, size: 22),
                         state: project.id == projectID ? .on : .off) { [weak self] _ in
                    self?.projectID = project.id
                    self?.reconfigure([.project])
                }
            }))]
        case .typePopUp:
            content.text = "Type"
            content.secondaryText = draft.type.title
            accessories = [.popUpMenu(UIMenu(options: .singleSelection, children: IssueType.allCases.map { type in
                UIAction(title: type.title, state: draft.type == type ? .on : .off) { [weak self] _ in self?.setType(type) }
            }))]
        case .statusPopUp:
            content.text = "Status"
            content.secondaryText = draft.status.title
            accessories = [.popUpMenu(UIMenu(options: .singleSelection, children: IssueStatus.allCases.map { status in
                UIAction(title: status.title, state: draft.status == status ? .on : .off) { [weak self] _ in self?.setStatus(status) }
            }))]
        case .priority:
            content.text = "Priority"
            content.secondaryText = draft.priority.title
            accessories = [.popUpMenu(UIMenu(options: .singleSelection, children: IssuePriority.allCases.map { priority in
                UIAction(title: priority.title, state: draft.priority == priority ? .on : .off) { [weak self] _ in
                    self?.draft.priority = priority
                    self?.draftDidChange()
                    self?.reconfigure([.priority])
                }
            }))]
        case .assignee:
            content.text = "Assignee"
            content.secondaryText = draft.assigneeId.flatMap(store.person)?.name ?? "Unassigned"
            accessories = [.popUpMenu(UIMenu(options: .singleSelection, children: IssueMenu.assigneeActions(selected: draft.assigneeId, onSelect: { [weak self] personID in
                self?.draft.assigneeId = personID
                self?.draftDidChange()
                self?.reconfigure([.assignee])
            }, store: store)))]
        case .labels:
            content.text = "Labels"
            let names = draft.labelIds.compactMap(store.label).map(\.displayName).sorted()
            content.secondaryText = names.isEmpty ? "None" : names.joined(separator: " ")
            accessories = [.disclosureIndicator()]
        case .dueDate:
            content.text = "Due Date"
            if let due = draft.dueDate.flatMap({ DateOnly.date(from: $0) }) {
                content.secondaryText = due.formatted(date: .abbreviated, time: .omitted)
            }
            let toggle = UISwitch()
            toggle.isOn = draft.dueDate != nil
            toggle.accessibilityLabel = "Due Date"
            toggle.addAction(UIAction { [weak self, weak toggle] _ in
                self?.setHasDueDate(toggle?.isOn ?? false)
            }, for: .valueChanged)
            accessories = [.customView(configuration: .init(customView: toggle, placement: .trailing()))]
        default:
            break
        }
        cell.contentConfiguration = content
        cell.accessories = accessories
    }

    func applySnapshot(animatingDifferences: Bool) {
        let isAccessibilitySize = traitCollection.preferredContentSizeCategory.isAccessibilityCategory
        var snapshot = NSDiffableDataSourceSnapshot<Section, Item>()
        if choosesProject {
            snapshot.appendSections([.project])
            snapshot.appendItems([.project], toSection: .project)
        }
        snapshot.appendSections([.main, .description, .details])
        // Segmented controls can't wrap, so accessibility sizes use pop-up rows instead.
        snapshot.appendItems([.title, isAccessibilitySize ? .typePopUp : .typeSegments], toSection: .main)
        snapshot.appendItems([.description], toSection: .description)
        var details: [Item] = [isAccessibilitySize ? .statusPopUp : .statusSegments, .priority, .assignee, .labels, .dueDate]
        if draft.dueDate != nil { details.append(.dueDatePicker) }
        snapshot.appendItems(details, toSection: .details)
        dataSource.apply(snapshot, animatingDifferences: animatingDifferences)
    }

    private func reconfigure(_ items: [Item]) {
        var snapshot = dataSource.snapshot()
        snapshot.reconfigureItems(items.filter { snapshot.indexOfItem($0) != nil })
        dataSource.apply(snapshot, animatingDifferences: false)
    }

    private func textFieldCell() -> TextFieldCell? {
        dataSource.indexPath(for: .title).flatMap { collectionView.cellForItem(at: $0) as? TextFieldCell }
    }

    private func textViewCell() -> TextViewCell? {
        dataSource.indexPath(for: .description).flatMap { collectionView.cellForItem(at: $0) as? TextViewCell }
    }

    // MARK: - Draft

    private var isDirty: Bool { draft != initialDraft }

    private func updateSaveState() {
        saveButton.isEnabled = draft.isValid
        isModalInPresentation = isDirty
    }

    private func draftDidChange() {
        updateSaveState()
    }

    private func setType(_ type: IssueType) {
        draft.type = type
        draftDidChange()
        reconfigure([.typePopUp])
    }

    private func setStatus(_ status: IssueStatus) {
        draft.status = status
        draftDidChange()
        reconfigure([.statusPopUp])
    }

    /// Turning the switch on inserts an inline date picker row, defaulting to tomorrow.
    private func setHasDueDate(_ hasDueDate: Bool) {
        if hasDueDate {
            let tomorrow = Calendar.current.date(byAdding: .day, value: 1, to: AppClock.now) ?? AppClock.now
            draft.dueDate = DateOnly.string(from: tomorrow)
        } else {
            draft.dueDate = nil
        }
        draftDidChange()
        var snapshot = dataSource.snapshot()
        if hasDueDate, snapshot.indexOfItem(.dueDatePicker) == nil {
            snapshot.insertItems([.dueDatePicker], afterItem: .dueDate)
        } else if !hasDueDate {
            snapshot.deleteItems([.dueDatePicker])
        }
        snapshot.reconfigureItems([.dueDate])
        dataSource.apply(snapshot, animatingDifferences: true)
    }

    @objc private func dueDatePicked(_ picker: UIDatePicker) {
        draft.dueDate = DateOnly.string(from: picker.date)
        draftDidChange()
        reconfigure([.dueDate])
    }

    @objc private func titleChanged(_ textField: UITextField) {
        draft.title = String((textField.text ?? "").prefix(IssueDraft.titleLimit))
        draftDidChange()
    }

    /// Newlines are stripped on paste (titles are single line).
    func textField(_ textField: UITextField, shouldChangeCharactersIn range: NSRange, replacementString string: String) -> Bool {
        guard string.rangeOfCharacter(from: .newlines) != nil else { return true }
        let cleaned = string.components(separatedBy: .newlines).joined(separator: " ")
        if let text = textField.text, let swiftRange = Range(range, in: text) {
            textField.text = text.replacingCharacters(in: swiftRange, with: cleaned)
            titleChanged(textField)
        }
        return false
    }

    /// Return in Title moves to Description.
    func textFieldShouldReturn(_ textField: UITextField) -> Bool {
        textViewCell()?.textView.becomeFirstResponder()
        return false
    }

    func textViewDidChange(_ textView: UITextView) {
        draft.descriptionMarkdown = String(textView.text.prefix(IssueDraft.descriptionLimit))
        textViewCell()?.updatePlaceholder()
        draftDidChange()
    }

    /// The edit menu gains Insert Issue Link ▸ (§4.11).
    func textView(_ textView: UITextView, editMenuForTextIn range: NSRange, suggestedActions: [UIMenuElement]) -> UIMenu? {
        UIMenu(children: suggestedActions + [InsertIssueLinkMenu.menu(for: textView, range: range, store: store)])
    }

    // MARK: - UICollectionViewDelegate

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        false
    }

    func collectionView(_ collectionView: UICollectionView, canPerformPrimaryActionForItemAt indexPath: IndexPath) -> Bool {
        dataSource.itemIdentifier(for: indexPath) == .labels
    }

    /// Labels › pushes the Labels Picker inside this sheet's navigation controller.
    func collectionView(_ collectionView: UICollectionView, performPrimaryActionForItemAt indexPath: IndexPath) {
        guard dataSource.itemIdentifier(for: indexPath) == .labels else { return }
        let picker = LabelsPickerViewController(selectedLabelIDs: draft.labelIds, showsDoneButton: false) { [weak self] ids in
            self?.draft.labelIds = ids
            self?.draftDidChange()
        }
        navigationController?.pushViewController(picker, animated: true)
    }

    // MARK: - Actions

    private func save() {
        guard draft.isValid else { return }
        let undoManager = presentingViewController?.undoManager
        if let issueID {
            store.updateIssue(issueID, with: draft, undoManager: undoManager)
        } else if let id = store.createIssue(in: projectID, draft: draft, undoManager: undoManager), let issue = store.issue(id) {
            if choosesProject {
                UserDefaults.standard.set(projectID.uuidString, forKey: Self.lastProjectKey)
            }
            UIAccessibility.post(notification: .announcement, argument: "\(store.key(for: issue)) created")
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
            KeyCommands.escape(title: "Cancel", action: #selector(cancelCommand)),
        ]
    }

    @objc private func saveCommand() { save() }
    @objc private func cancelCommand() { cancel() }
}
