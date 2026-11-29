import UIKit

/// Read an issue and change its fields at once, without going into an editor (§4.10, D11).
/// Pushed in every context (D12). Every pop-up change is one undoable command.
final class IssueDetailViewController: UIViewController, UICollectionViewDelegate, UITextViewDelegate {
    enum Section: Hashable {
        case title, details, description, actions
    }

    enum Item: Hashable {
        case title
        case status, priority, type, assignee, labels, dueDate
        case description, addDescription
        case delete
    }

    let issueID: UUID
    private let store = Store.shared
    private var collectionView: UICollectionView!
    private var dataSource: UICollectionViewDiffableDataSource<Section, Item>!

    init(issueID: UUID) {
        self.issueID = issueID
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    private var issue: Issue? { store.issue(issueID) }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = issue.map(store.key(for:))
        navigationItem.largeTitleDisplayMode = .never
        configureNavigationItem()
        configureCollectionView()
        configureDataSource()
        applySnapshot(animatingDifferences: false)
        NotificationCenter.default.addObserver(self, selector: #selector(storeDidChange(_:)), name: Store.didChangeNotification, object: store)
    }

    /// `lastViewedAt` is set in `viewDidAppear` (§4.10); it drives Recent.
    /// The screen takes first responder when it appears, so its key commands and the root's
    /// ⌘Z / shake to undo (§4.1.7) have a responder chain to travel.
    override var canBecomeFirstResponder: Bool { true }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        becomeFirstResponder()
        store.markIssueViewed(issueID)
    }

    // MARK: - Setup

    private func configureNavigationItem() {
        let edit = UIBarButtonItem(systemItem: .edit, primaryAction: UIAction { [weak self] _ in
            self?.presentEditor(focus: nil)
        })
        let more = UIBarButtonItem(image: UIImage(systemName: "ellipsis.circle"), menu: UIMenu(children: [
            UIDeferredMenuElement.uncached { [weak self] completion in
                guard let self, let issue else { return completion([]) }
                completion([
                    UIMenu(options: .displayInline, children: IssueMenu.copyActions(for: issue, store: store)),
                    UIMenu(options: .displayInline, children: [
                        IssueMenu.deleteAction(for: issue, store: store, undoManager: undoManager) { [weak self] in
                            self?.confirmDelete(sourceItem: self?.navigationItem.rightBarButtonItems?.first, sourceView: nil)
                        },
                    ]),
                ])
            },
        ]))
        more.accessibilityLabel = "More"
        // Visual order left to right: Edit, More.
        navigationItem.rightBarButtonItems = [more, edit]
    }

    private func configureCollectionView() {
        collectionView = UICollectionView(frame: view.bounds, collectionViewLayout: makeLayout())
        collectionView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        collectionView.backgroundColor = .systemGroupedBackground
        collectionView.selfSizingInvalidation = .enabledIncludingConstraints
        collectionView.allowsFocus = true
        collectionView.delegate = self
        view.addSubview(collectionView)
    }

    private func makeLayout() -> UICollectionViewLayout {
        UICollectionViewCompositionalLayout { [weak self] sectionIndex, environment in
            let section = self?.dataSource?.sectionIdentifier(for: sectionIndex)
            var configuration = UICollectionLayoutListConfiguration(appearance: .insetGrouped)
            configuration.headerMode = section == .details || section == .description ? .supplementary : .none
            configuration.footerMode = section == .description ? .supplementary : .none
            let layoutSection = NSCollectionLayoutSection.list(using: configuration, layoutEnvironment: environment)
            layoutSection.contentInsetsReference = .readableContent
            return layoutSection
        }
    }

    private func configureDataSource() {
        let rowRegistration = UICollectionView.CellRegistration<UICollectionViewListCell, Item> { [weak self] cell, _, item in
            self?.configureRow(cell, item: item)
        }
        let descriptionRegistration = UICollectionView.CellRegistration<DescriptionTextCell, Item> { [weak self] cell, _, _ in
            guard let self, let issue else { return }
            cell.textView.attributedText = MarkdownRenderer.render(issue.descriptionMarkdown, traitCollection: cell.traitCollection) { [store] in
                store.issue(withKey: $0) != nil
            }
            cell.textView.delegate = self
        }
        dataSource = UICollectionViewDiffableDataSource<Section, Item>(collectionView: collectionView) { collectionView, indexPath, item in
            if item == .description {
                return collectionView.dequeueConfiguredReusableCell(using: descriptionRegistration, for: indexPath, item: item)
            }
            return collectionView.dequeueConfiguredReusableCell(using: rowRegistration, for: indexPath, item: item)
        }

        let headerRegistration = UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
            elementKind: UICollectionView.elementKindSectionHeader
        ) { [weak self] header, _, indexPath in
            var content = UIListContentConfiguration.header()
            content.text = self?.dataSource.sectionIdentifier(for: indexPath.section) == .details ? "Details" : "Description"
            header.contentConfiguration = content
            header.accessibilityTraits = .header
        }
        let footerRegistration = UICollectionView.SupplementaryRegistration<UICollectionViewListCell>(
            elementKind: UICollectionView.elementKindSectionFooter
        ) { [weak self] footer, _, _ in
            guard let issue = self?.issue else { return }
            var content = UIListContentConfiguration.footer()
            content.text = DateText.issueFooter(for: issue, includesCompleted: true)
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
        guard let issue else { return }
        var content = UIListContentConfiguration.valueCell()
        content.imageProperties.preferredSymbolConfiguration = UIImage.SymbolConfiguration(textStyle: .body)
        var accessories: [UICellAccessory] = []
        switch item {
        case .title:
            content = .subtitleCell()
            content.image = UIImage(systemName: issue.type.symbolName)
            content.imageProperties.tintColor = issue.type.color
            content.imageProperties.preferredSymbolConfiguration = UIImage.SymbolConfiguration(textStyle: .title3)
            content.text = issue.title
            content.textProperties.font = UIFontMetrics(forTextStyle: .title2).scaledFont(for: .systemFont(ofSize: 22, weight: .semibold))
            content.textProperties.numberOfLines = 0
            content.secondaryText = [issue.type.title, store.project(issue.projectId)?.name].compactMap { $0 }.joined(separator: " · ")
            content.secondaryTextProperties.color = .secondaryLabel
        case .status:
            content.image = UIImage(systemName: issue.status.symbolName)
            content.imageProperties.tintColor = issue.status.color
            content.text = "Status"
            content.secondaryText = issue.status.title
            accessories = [.popUpMenu(IssueMenu.statusMenu(for: issue, store: store, undoManager: undoManager))]
        case .priority:
            content.image = UIImage(systemName: issue.priority.symbolName ?? "minus")
            content.imageProperties.tintColor = issue.priority == .none ? .secondaryLabel : issue.priority.color
            content.text = "Priority"
            content.secondaryText = issue.priority.title
            accessories = [.popUpMenu(IssueMenu.priorityMenu(for: issue, store: store, undoManager: undoManager))]
        case .type:
            content.image = UIImage(systemName: issue.type.symbolName)
            content.imageProperties.tintColor = issue.type.color
            content.text = "Type"
            content.secondaryText = issue.type.title
            accessories = [.popUpMenu(IssueMenu.typeMenu(for: issue, store: store, undoManager: undoManager))]
        case .assignee:
            if let person = issue.assigneeId.flatMap(store.person) {
                content.image = InitialsAvatar.image(initials: person.initials, size: InitialsAvatar.scaledSize(for: cell.traitCollection))
            } else {
                content.image = UIImage(systemName: "person.crop.circle")
                content.imageProperties.tintColor = .tertiaryLabel
            }
            content.text = "Assignee"
            content.secondaryText = issue.assigneeId.flatMap(store.person)?.name ?? "Unassigned"
            let menu = UIMenu(options: .singleSelection, children: IssueMenu.assigneeActions(selected: issue.assigneeId, onSelect: { [weak self] personID in
                guard let self else { return }
                store.setAssignee(personID, forIssue: issueID, undoManager: undoManager)
            }, store: store))
            accessories = [.popUpMenu(menu)]
        case .labels:
            content.image = UIImage(systemName: "tag")
            content.text = "Labels"
            let names = issue.labelIds.compactMap(store.label).map(\.displayName).sorted()
            content.secondaryText = names.isEmpty ? "None" : names.joined(separator: " ")
            accessories = [.disclosureIndicator()]
        case .dueDate:
            let isOverdue = issue.isOverdue()
            content.image = UIImage(systemName: isOverdue ? "calendar.badge.exclamationmark" : "calendar")
            content.imageProperties.tintColor = isOverdue ? .systemRed : nil
            content.text = "Due Date"
            accessories = dueDateAccessories(for: issue)
        case .addDescription:
            content = .cell()
            content.text = "Add Description"
            content.textProperties.color = .tintColor
        case .delete:
            content = .cell()
            content.text = "Delete Issue"
            content.textProperties.color = .systemRed
            cell.accessibilityTraits = .button
        case .description:
            break
        }
        cell.contentConfiguration = content
        cell.accessories = accessories
    }

    /// No date: an **Add Date** button. With a date: a compact date picker and a remove button.
    private func dueDateAccessories(for issue: Issue) -> [UICellAccessory] {
        guard let due = issue.dueDate.flatMap({ DateOnly.date(from: $0) }) else {
            var configuration = UIButton.Configuration.plain()
            configuration.title = "Add Date"
            configuration.contentInsets = .zero
            let button = UIButton(configuration: configuration, primaryAction: UIAction { [weak self] _ in
                guard let self else { return }
                let tomorrow = Calendar.current.date(byAdding: .day, value: 1, to: AppClock.now) ?? AppClock.now
                store.setDueDate(DateOnly.string(from: tomorrow), forIssue: issueID, undoManager: undoManager)
            })
            return [.customView(configuration: .init(customView: button, placement: .trailing(), reservedLayoutWidth: .actual))]
        }
        let picker = UIDatePicker()
        picker.datePickerMode = .date
        picker.preferredDatePickerStyle = .compact
        picker.date = due
        picker.accessibilityLabel = "Due Date"
        picker.addAction(UIAction { [weak self, weak picker] _ in
            guard let self, let picker else { return }
            store.setDueDate(DateOnly.string(from: picker.date), forIssue: issueID, undoManager: undoManager)
        }, for: .valueChanged)
        var removeConfiguration = UIButton.Configuration.plain()
        removeConfiguration.image = UIImage(systemName: "xmark.circle.fill")
        removeConfiguration.baseForegroundColor = .tertiaryLabel
        removeConfiguration.contentInsets = .zero
        let remove = UIButton(configuration: removeConfiguration, primaryAction: UIAction { [weak self] _ in
            guard let self else { return }
            store.setDueDate(nil, forIssue: issueID, undoManager: undoManager)
        })
        remove.accessibilityLabel = "Remove Due Date"
        return [
            .customView(configuration: .init(customView: picker, placement: .trailing(), reservedLayoutWidth: .actual)),
            .customView(configuration: .init(customView: remove, placement: .trailing(), reservedLayoutWidth: .actual)),
        ]
    }

    func applySnapshot(animatingDifferences: Bool) {
        guard let issue else { return }
        var snapshot = NSDiffableDataSourceSnapshot<Section, Item>()
        snapshot.appendSections([.title, .details, .description, .actions])
        snapshot.appendItems([.title], toSection: .title)
        snapshot.appendItems([.status, .priority, .type, .assignee, .labels, .dueDate], toSection: .details)
        snapshot.appendItems([issue.descriptionMarkdown.isEmpty ? .addDescription : .description], toSection: .description)
        snapshot.appendItems([.delete], toSection: .actions)
        let existing = Set(dataSource.snapshot().itemIdentifiers)
        snapshot.reconfigureItems(snapshot.itemIdentifiers.filter(existing.contains))
        dataSource.apply(snapshot, animatingDifferences: animatingDifferences)
        // The footer's Updated / Completed text follows the issue.
        if let section = snapshot.indexOfSection(.description),
           let footer = collectionView.supplementaryView(forElementKind: UICollectionView.elementKindSectionFooter,
                                                         at: IndexPath(item: 0, section: section)) as? UICollectionViewListCell {
            var content = UIListContentConfiguration.footer()
            content.text = DateText.issueFooter(for: issue, includesCompleted: true)
            footer.contentConfiguration = content
        }
    }

    /// If the issue is deleted (from its own menu or elsewhere), the screen pops itself (§3.6).
    @objc private func storeDidChange(_ notification: Notification) {
        guard let change = notification.userInfo?[Store.changeKey] as? StoreChange else { return }
        if issue == nil {
            removeFromNavigationStack()
            return
        }
        if change.issueIDs.contains(issueID) || !change.personIDs.isEmpty || !change.labelIDs.isEmpty || !change.projectIDs.isEmpty {
            title = issue.map(store.key(for:))
            applySnapshot(animatingDifferences: view.window != nil)
        }
    }

    private func removeFromNavigationStack() {
        guard let navigationController, navigationController.viewControllers.contains(self) else { return }
        if navigationController.topViewController === self {
            navigationController.popViewController(animated: true)
        } else {
            navigationController.viewControllers.removeAll { $0 === self }
        }
    }

    // MARK: - Actions

    private func presentEditor(focus: IssueEditorViewController.Focus?) {
        guard let issue else { return }
        SheetPresentation.present(IssueEditorViewController(projectID: issue.projectId, issueID: issueID, focus: focus), from: self)
    }

    private func presentLabelsPicker(from cell: UIView?) {
        guard let issue else { return }
        let picker = LabelsPickerViewController(selectedLabelIDs: issue.labelIds, showsDoneButton: true) { [weak self] ids in
            guard let self else { return }
            store.setLabels(ids, forIssue: issueID, undoManager: undoManager)
        }
        SheetPresentation.presentPicker(picker, from: self, sourceView: cell)
    }

    /// Confirms with an action sheet from the row or button, because the screen goes away.
    private func confirmDelete(sourceItem: UIBarButtonItem?, sourceView: UIView?) {
        let sheet = UIAlertController(title: nil, message: nil, preferredStyle: .actionSheet)
        sheet.addAction(UIAlertAction(title: "Delete Issue", style: .destructive) { [weak self] _ in
            guard let self else { return }
            store.deleteIssue(issueID, undoManager: undoManager)
            UIAccessibility.post(notification: .announcement, argument: "Issue deleted. Shake or press Command-Z to undo.")
        })
        sheet.addAction(UIAlertAction(title: "Cancel", style: .cancel))
        if let sourceItem {
            sheet.popoverPresentationController?.sourceItem = sourceItem
        } else {
            sheet.popoverPresentationController?.sourceView = sourceView
        }
        present(sheet, animated: true)
    }

    // MARK: - UICollectionViewDelegate

    func collectionView(_ collectionView: UICollectionView, shouldSelectItemAt indexPath: IndexPath) -> Bool {
        false
    }

    func collectionView(_ collectionView: UICollectionView, canPerformPrimaryActionForItemAt indexPath: IndexPath) -> Bool {
        switch dataSource.itemIdentifier(for: indexPath) {
        case .title, .labels, .addDescription, .delete: return true
        default: return false
        }
    }

    func collectionView(_ collectionView: UICollectionView, performPrimaryActionForItemAt indexPath: IndexPath) {
        let cell = collectionView.cellForItem(at: indexPath)
        switch dataSource.itemIdentifier(for: indexPath) {
        case .title: presentEditor(focus: .title)
        case .labels: presentLabelsPicker(from: cell)
        case .addDescription: presentEditor(focus: .description)
        case .delete: confirmDelete(sourceItem: nil, sourceView: cell)
        default: break
        }
    }

    // MARK: - UITextViewDelegate (description links)

    /// `projects://issue/…` pushes Issue Detail; http(s) links open in Safari (the default action).
    func textView(_ textView: UITextView, primaryActionFor textItem: UITextItem, defaultAction: UIAction) -> UIAction? {
        LinkRouter.primaryAction(for: textItem, defaultAction: defaultAction, store: store, navigationController: navigationController)
    }

    func textView(_ textView: UITextView, menuConfigurationFor textItem: UITextItem, defaultMenu: UIMenu) -> UITextItem.MenuConfiguration? {
        LinkRouter.menuConfiguration(for: textItem, defaultMenu: defaultMenu, store: store, navigationController: navigationController)
    }

    // MARK: - Keyboard

    override var keyCommands: [UIKeyCommand]? {
        [
            UIKeyCommand(title: "Edit…", action: #selector(editCommand), input: "e", modifierFlags: .command),
            UIKeyCommand(title: "To Do", action: #selector(statusCommand(_:)), input: "1", modifierFlags: [.alternate, .command]),
            UIKeyCommand(title: "In Progress", action: #selector(statusCommand(_:)), input: "2", modifierFlags: [.alternate, .command]),
            UIKeyCommand(title: "Done", action: #selector(statusCommand(_:)), input: "3", modifierFlags: [.alternate, .command]),
            UIKeyCommand(title: "Delete", action: #selector(deleteCommand), input: "\u{8}", modifierFlags: .command),
        ]
    }

    @objc private func editCommand() { presentEditor(focus: nil) }

    @objc private func statusCommand(_ command: UIKeyCommand) {
        guard let input = command.input, let index = Int(input), let issue else { return }
        let status = IssueStatus.allCases[index - 1]
        store.setStatus(status, forIssue: issueID, undoManager: undoManager)
        IssueMenu.announceMove(of: issue, to: status, store: store)
    }

    @objc private func deleteCommand() {
        confirmDelete(sourceItem: navigationItem.rightBarButtonItems?.first, sourceView: nil)
    }
}
