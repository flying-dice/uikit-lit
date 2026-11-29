import UIKit

/// The context-menu preview for an issue (§4.1.3): key and type in `.footnote`, title in
/// `.title3` semibold, a status, priority and assignee line, and the first six lines of the
/// description. 340 pt wide (iPhone: screen width minus 32), up to 440 pt tall.
final class IssuePreviewViewController: UIViewController {
    let issueID: UUID
    private let store = Store.shared

    init(issueID: UUID) {
        self.issueID = issueID
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        guard let issue = store.issue(issueID) else { return }

        let keyLabel = makeLabel(textStyle: .footnote, color: .secondaryLabel)
        keyLabel.text = "\(store.key(for: issue)) · \(issue.type.title)"

        let titleLabel = makeLabel(textStyle: .title3, color: .label)
        titleLabel.font = UIFontMetrics(forTextStyle: .title3).scaledFont(for: .systemFont(ofSize: 20, weight: .semibold))
        titleLabel.text = issue.title
        titleLabel.numberOfLines = 0

        let metaLabel = makeLabel(textStyle: .subheadline, color: .secondaryLabel)
        var meta = [issue.status.title]
        if issue.priority != .none { meta.append("\(issue.priority.title) priority") }
        meta.append(issue.assigneeId.flatMap(store.person)?.name ?? "Unassigned")
        metaLabel.text = meta.joined(separator: " · ")
        metaLabel.numberOfLines = 0

        let stack = UIStackView(arrangedSubviews: [keyLabel, titleLabel, metaLabel])
        if !issue.descriptionMarkdown.isEmpty {
            let descriptionLabel = makeLabel(textStyle: .body, color: .label)
            descriptionLabel.attributedText = MarkdownRenderer.render(issue.descriptionMarkdown, traitCollection: traitCollection) { [store] in
                store.issue(withKey: $0) != nil
            }
            descriptionLabel.numberOfLines = 6
            stack.addArrangedSubview(descriptionLabel)
            stack.setCustomSpacing(12, after: metaLabel)
        }
        stack.axis = .vertical
        stack.spacing = 6
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 16),
            stack.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),
            stack.topAnchor.constraint(equalTo: view.topAnchor, constant: 16),
        ])

        // The size class isn't settled while a preview loads, so go by device.
        let screenWidth = view.window?.windowScene?.screen.bounds.width ?? UIScreen.main.bounds.width
        let width = UIDevice.current.userInterfaceIdiom == .phone ? screenWidth - 32 : 340
        let fitting = stack.systemLayoutSizeFitting(CGSize(width: width - 32, height: UIView.layoutFittingCompressedSize.height),
                                                    withHorizontalFittingPriority: .required, verticalFittingPriority: .fittingSizeLevel)
        preferredContentSize = CGSize(width: width, height: min(fitting.height + 32, 440))
    }

    private func makeLabel(textStyle: UIFont.TextStyle, color: UIColor) -> UILabel {
        let label = UILabel()
        label.font = .preferredFont(forTextStyle: textStyle)
        label.adjustsFontForContentSizeCategory = true
        label.textColor = color
        return label
    }
}
