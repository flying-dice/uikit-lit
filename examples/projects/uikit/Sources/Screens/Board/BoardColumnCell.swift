import UIKit

/// One board column (§4.9): a header (status symbol · title · count · add button) above its own
/// vertical `UICollectionView` of cards, each column scrolling on its own. An empty column shows
/// a `UIContentUnavailableView` as the inner collection view's `backgroundView`.
final class BoardColumnCell: UICollectionViewCell {
    private(set) var status: IssueStatus = .todo
    let columnView: UICollectionView
    private(set) var dataSource: UICollectionViewDiffableDataSource<Int, UUID>!
    private let symbolView = UIImageView()
    private let titleLabel = UILabel()
    private let countLabel = UILabel()
    private let addButton = UIButton(configuration: .plain())
    private let header = UIStackView()
    /// Title and count: side by side, or the count wrapped under the title at accessibility sizes.
    private let titleStack = UIStackView()

    /// Configures each card: content, accessibility label, value and custom actions.
    var configureCard: ((IssueCardCell, UUID) -> Void)?
    var addIssue: ((IssueStatus) -> Void)?

    override init(frame: CGRect) {
        columnView = UICollectionView(frame: .zero, collectionViewLayout: Self.makeLayout())
        super.init(frame: frame)
        symbolView.preferredSymbolConfiguration = UIImage.SymbolConfiguration(textStyle: .headline)
        symbolView.setContentHuggingPriority(.required, for: .horizontal)
        titleLabel.font = .preferredFont(forTextStyle: .headline)
        titleLabel.adjustsFontForContentSizeCategory = true
        titleLabel.accessibilityTraits = .header
        countLabel.font = .preferredFont(forTextStyle: .subheadline)
        countLabel.adjustsFontForContentSizeCategory = true
        countLabel.textColor = .secondaryLabel
        addButton.configuration?.image = UIImage(systemName: "plus")
        addButton.addAction(UIAction { [weak self] _ in
            guard let self else { return }
            addIssue?(status)
        }, for: .primaryActionTriggered)
        addButton.setContentHuggingPriority(.required, for: .horizontal)

        titleStack.addArrangedSubview(titleLabel)
        titleStack.addArrangedSubview(countLabel)
        for view in [symbolView, titleStack, UIView(), addButton] { header.addArrangedSubview(view) }
        updateHeaderForContentSize()
        registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (self: Self, _: UITraitCollection) in
            self.updateHeaderForContentSize()
        }
        header.spacing = 6
        header.alignment = .center
        header.isLayoutMarginsRelativeArrangement = true
        header.directionalLayoutMargins = NSDirectionalEdgeInsets(top: 4, leading: 4, bottom: 0, trailing: 0)

        columnView.backgroundColor = .clear
        columnView.dragInteractionEnabled = true
        columnView.allowsFocus = true
        columnView.selectionFollowsFocus = false
        columnView.remembersLastFocusedIndexPath = true

        let stack = UIStackView(arrangedSubviews: [header, columnView])
        stack.axis = .vertical
        stack.spacing = 4
        stack.translatesAutoresizingMaskIntoConstraints = false
        contentView.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: contentView.leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: contentView.trailingAnchor),
            stack.topAnchor.constraint(equalTo: contentView.topAnchor),
            stack.bottomAnchor.constraint(equalTo: contentView.bottomAnchor),
        ])
        contentView.layer.cornerRadius = 12
        contentView.layer.cornerCurve = .continuous
        accessibilityContainerType = .semanticGroup
        configureDataSource()
    }

    /// §4.9: at accessibility sizes the header wraps. The title takes as many lines as it needs
    /// and the count goes under it, so "In Progress" never truncates in a 340 pt column.
    private func updateHeaderForContentSize() {
        let isAccessibilitySize = traitCollection.preferredContentSizeCategory.isAccessibilityCategory
        titleStack.axis = isAccessibilitySize ? .vertical : .horizontal
        titleStack.alignment = isAccessibilitySize ? .leading : .firstBaseline
        titleStack.spacing = isAccessibilitySize ? 0 : 6
        titleLabel.numberOfLines = isAccessibilitySize ? 0 : 1
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    /// Cards: item and group height `.estimated(96)`, 8 pt apart, insets 4/0/16/0.
    private static func makeLayout() -> UICollectionViewCompositionalLayout {
        let size = NSCollectionLayoutSize(widthDimension: .fractionalWidth(1), heightDimension: .estimated(96))
        let group = NSCollectionLayoutGroup.vertical(layoutSize: size, subitems: [NSCollectionLayoutItem(layoutSize: size)])
        let section = NSCollectionLayoutSection(group: group)
        section.interGroupSpacing = 8
        section.contentInsets = NSDirectionalEdgeInsets(top: 4, leading: 0, bottom: 16, trailing: 0)
        return UICollectionViewCompositionalLayout(section: section)
    }

    private func configureDataSource() {
        let cardRegistration = UICollectionView.CellRegistration<IssueCardCell, UUID> { [weak self] cell, _, issueID in
            self?.configureCard?(cell, issueID)
        }
        dataSource = UICollectionViewDiffableDataSource<Int, UUID>(collectionView: columnView) { collectionView, indexPath, issueID in
            collectionView.dequeueConfiguredReusableCell(using: cardRegistration, for: indexPath, item: issueID)
        }
    }

    func configure(status: IssueStatus) {
        self.status = status
        symbolView.image = UIImage(systemName: status.symbolName)
        symbolView.tintColor = status.color
        titleLabel.text = status.title
        addButton.accessibilityLabel = "Add Issue to \(status.title)"
        columnView.focusGroupIdentifier = "board.\(status.rawValue)"
    }

    /// The column's cards by rank; "No Issues" (or "No Matching Issues") when empty.
    func applySnapshot(issueIDs: [UUID], isFiltered: Bool, animatingDifferences: Bool) {
        var snapshot = NSDiffableDataSourceSnapshot<Int, UUID>()
        snapshot.appendSections([0])
        snapshot.appendItems(issueIDs)
        let existing = Set(dataSource.snapshot().itemIdentifiers)
        snapshot.reconfigureItems(issueIDs.filter(existing.contains))
        dataSource.apply(snapshot, animatingDifferences: animatingDifferences)
        countLabel.text = String(issueIDs.count)
        accessibilityLabel = "\(status.title), \(issueIDs.count) \(issueIDs.count == 1 ? "issue" : "issues")"
        if issueIDs.isEmpty {
            var empty = UIContentUnavailableConfiguration.empty()
            empty.text = isFiltered ? "No Matching Issues" : "No Issues"
            empty.textProperties.font = .preferredFont(forTextStyle: .subheadline)
            empty.textProperties.color = .secondaryLabel
            columnView.backgroundView = UIContentUnavailableView(configuration: empty)
        } else {
            columnView.backgroundView = nil
        }
    }

    /// The column under a drag tints its background `tertiarySystemFill`.
    func setDropHighlighted(_ highlighted: Bool) {
        contentView.backgroundColor = highlighted ? .tertiarySystemFill : .clear
    }
}
