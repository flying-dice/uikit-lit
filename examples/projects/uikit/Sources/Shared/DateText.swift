import Foundation

/// Date strings used in rows and footers (§1.5: `Date.FormatStyle` and `RelativeDateTimeFormatter`).
enum DateText {
    enum DueUrgency {
        case normal
        /// Today or tomorrow: `systemOrange`.
        case soon
        /// Before today and not done: `systemRed`.
        case overdue
    }

    /// "Due Today", "Due Tomorrow", "Due Fri" (within a week), "Due 12 Dec".
    static func due(_ dueDate: String, today: Date = AppClock.now, calendar: Calendar = .current) -> String {
        guard let due = DateOnly.date(from: dueDate, calendar: calendar) else { return dueDate }
        let start = calendar.startOfDay(for: today)
        let days = calendar.dateComponents([.day], from: start, to: due).day ?? 0
        switch days {
        case 0: return "Due Today"
        case 1: return "Due Tomorrow"
        case 2...6: return "Due " + due.formatted(.dateTime.weekday(.abbreviated))
        default: return "Due " + shortDate(due, today: today, calendar: calendar)
        }
    }

    static func dueUrgency(_ dueDate: String, isDone: Bool, today: Date = AppClock.now, calendar: Calendar = .current) -> DueUrgency {
        guard !isDone, let due = DateOnly.date(from: dueDate, calendar: calendar) else { return .normal }
        let days = calendar.dateComponents([.day], from: calendar.startOfDay(for: today), to: due).day ?? 0
        if days < 0 { return .overdue }
        if days <= 1 { return .soon }
        return .normal
    }

    /// "12 Dec", or "12 Dec 2025" outside the current year.
    static func shortDate(_ date: Date, today: Date = AppClock.now, calendar: Calendar = .current) -> String {
        if calendar.component(.year, from: date) == calendar.component(.year, from: today) {
            return date.formatted(.dateTime.day().month(.abbreviated))
        }
        return date.formatted(.dateTime.day().month(.abbreviated).year())
    }

    /// When a Recent item was viewed: the time for Today, the weekday for the last 7 days,
    /// the date otherwise (§4.6).
    static func viewed(_ date: Date, today: Date = AppClock.now, calendar: Calendar = .current) -> String {
        if calendar.isDate(date, inSameDayAs: today) {
            return date.formatted(date: .omitted, time: .shortened)
        }
        let days = calendar.dateComponents([.day], from: calendar.startOfDay(for: date), to: calendar.startOfDay(for: today)).day ?? 0
        if days < 7 {
            return date.formatted(.dateTime.weekday(.abbreviated))
        }
        return shortDate(date, today: today, calendar: calendar)
    }

    /// "Updated 2 days ago".
    static func updated(_ date: Date, now: Date = AppClock.now) -> String {
        guard now.timeIntervalSince(date) >= 60 else { return "Updated just now" }
        let formatter = RelativeDateTimeFormatter()
        formatter.unitsStyle = .full
        return "Updated " + formatter.localizedString(for: date, relativeTo: now)
    }

    /// "Created 12 Nov 2026 · Updated 2 hours ago · Completed 3 Dec" (§4.10, §4.11).
    static func issueFooter(for issue: Issue, includesCompleted: Bool, now: Date = AppClock.now) -> String {
        var parts = [
            "Created " + issue.createdAt.formatted(.dateTime.day().month(.abbreviated).year()),
            updated(issue.updatedAt, now: now),
        ]
        if includesCompleted, let completedAt = issue.completedAt {
            parts.append("Completed " + shortDate(completedAt, today: now))
        }
        return parts.joined(separator: " · ")
    }
}
