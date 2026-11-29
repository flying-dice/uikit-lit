import UIKit

/// The board card's content (§4.9, custom code allowed by §1.6 #2): built only from `UILabel`,
/// `UIImageView` and `UIStackView`.
///
/// Row 1: type symbol · key · trailing priority. Row 2: title (`.subheadline` semibold, 3 lines,
/// 6 at accessibility sizes). Row 3: labels · due date · avatar, stacked vertically at
/// accessibility sizes.
struct IssueCardContentConfiguration: UIContentConfiguration {
    var typeSymbolName = "checkmark.square.fill"
    var typeColor: UIColor = .systemBlue
    var key = ""
    var prioritySymbolName: String?
    var priorityColor: UIColor = .systemGray
    var title = ""
    var isDone = false
    var labelsText: String?
    var dueText: String?
    var dueColor: UIColor = .secondaryLabel
    var isOverdue = false
    var initials: String?
    var isAccessibilitySize = false

    @MainActor
    static func make(for issue: Issue, store: Store) -> IssueCardContentConfiguration {
        var configuration = IssueCardContentConfiguration()
        configuration.typeSymbolName = issue.type.symbolName
        configuration.typeColor = issue.type.color
        configuration.key = store.key(for: issue)
        configuration.prioritySymbolName = issue.priority.symbolName
        configuration.priorityColor = issue.priority.color
        configuration.title = issue.title
        configuration.isDone = issue.status == .done
        let labels = issue.labelIds.compactMap(store.label).map(\.displayName).sorted()
        configuration.labelsText = labels.isEmpty ? nil : labels.joined(separator: " ")
        if let dueDate = issue.dueDate, let due = DateOnly.date(from: dueDate) {
            configuration.dueText = DateText.shortDate(due)
            switch DateText.dueUrgency(dueDate, isDone: issue.status == .done) {
            case .overdue:
                configuration.dueColor = .systemRed
                configuration.isOverdue = true
            case .soon: configuration.dueColor = .systemOrange
            case .normal: configuration.dueColor = .secondaryLabel
            }
        }
        configuration.initials = issue.assigneeId.flatMap(store.person)?.initials
        return configuration
    }

    func makeContentView() -> UIView & UIContentView {
        IssueCardContentView(configuration: self)
    }

    func updated(for state: UIConfigurationState) -> IssueCardContentConfiguration {
        var updated = self
        updated.isAccessibilitySize = state.traitCollection.preferredContentSizeCategory.isAccessibilityCategory
        return updated
    }
}
