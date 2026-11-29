import Foundation

/// Any tracked item (§2.3). The displayed key is derived: `"\(project.key)-\(number)"`.
struct Issue: Codable, Equatable, Identifiable {
    var id: UUID
    var projectId: UUID
    var number: Int
    var type: IssueType
    var title: String
    var descriptionMarkdown: String
    var status: IssueStatus
    var priority: IssuePriority
    var assigneeId: UUID?
    var labelIds: [UUID]
    /// Date-only, `yyyy-MM-dd`, read in the user's calendar (see `DateOnly`).
    var dueDate: String?
    var rank: Double
    var createdAt: Date
    var updatedAt: Date
    var completedAt: Date?
    var lastViewedAt: Date?

    /// Overdue = `dueDate < today && status != done`.
    func isOverdue(today: Date = AppClock.now, calendar: Calendar = .current) -> Bool {
        guard status.isOpen, let due = dueDate.flatMap({ DateOnly.date(from: $0, calendar: calendar) }) else { return false }
        return due < calendar.startOfDay(for: today)
    }
}
