import Foundation

/// The editable fields of an issue: what the Issue Editor edits and what `Store.createIssue`
/// and `Store.updateIssue` take. Dirty = differs from the initial draft (§4.11).
struct IssueDraft: Equatable {
    var type: IssueType = .task
    var title = ""
    var descriptionMarkdown = ""
    var status: IssueStatus = .todo
    var priority: IssuePriority = .none
    var assigneeId: UUID?
    var labelIds: [UUID] = []
    var dueDate: String?

    static let titleLimit = 200
    static let descriptionLimit = 20_000
    static let labelLimit = 10

    init(type: IssueType = .task, title: String = "", status: IssueStatus = .todo) {
        self.type = type
        self.title = title
        self.status = status
    }

    init(issue: Issue) {
        type = issue.type
        title = issue.title
        descriptionMarkdown = issue.descriptionMarkdown
        status = issue.status
        priority = issue.priority
        assigneeId = issue.assigneeId
        labelIds = issue.labelIds
        dueDate = issue.dueDate
    }

    /// Title trimmed, single line (newlines are stripped), at most 200 characters.
    var normalizedTitle: String {
        String(title.components(separatedBy: .newlines).joined(separator: " ")
            .trimmingCharacters(in: .whitespaces).prefix(Self.titleLimit))
    }

    var isValid: Bool { !normalizedTitle.isEmpty }
}
