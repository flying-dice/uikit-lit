import Foundation

/// The Backlog and Board filter (§4.8): issue types, and Anyone / Unassigned / one person.
/// Kept per project and per screen in `UserDefaults` (§2.9).
struct IssueFilter: Codable, Equatable {
    enum Assignee: Codable, Equatable {
        case anyone
        case unassigned
        case person(UUID)
    }

    var types: Set<IssueType> = Set(IssueType.allCases)
    var assignee: Assignee = .anyone

    var isActive: Bool { self != IssueFilter() }

    func matches(_ issue: Issue) -> Bool {
        guard types.contains(issue.type) else { return false }
        switch assignee {
        case .anyone: return true
        case .unassigned: return issue.assigneeId == nil
        case .person(let id): return issue.assigneeId == id
        }
    }

    static func load(key: String) -> IssueFilter {
        guard let data = UserDefaults.standard.data(forKey: key),
              let filter = try? JSONDecoder().decode(IssueFilter.self, from: data) else { return IssueFilter() }
        return filter
    }

    func save(key: String) {
        UserDefaults.standard.set(try? JSONEncoder().encode(self), forKey: key)
    }
}
