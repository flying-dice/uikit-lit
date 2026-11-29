import Foundation

/// Recent search strings (§4.16, §2.9): saved on Return or when a result is opened, at most 8,
/// deduplicated, per device (`UserDefaults`).
enum RecentSearches {
    private static let key = "search.recent"
    static let limit = 8

    static var all: [String] {
        UserDefaults.standard.stringArray(forKey: key) ?? []
    }

    static func add(_ query: String) {
        let trimmed = query.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty else { return }
        var queries = all.filter { $0.compare(trimmed, options: [.caseInsensitive, .diacriticInsensitive]) != .orderedSame }
        queries.insert(trimmed, at: 0)
        UserDefaults.standard.set(Array(queries.prefix(limit)), forKey: key)
    }

    static func remove(_ query: String) {
        UserDefaults.standard.set(all.filter { $0 != query }, forKey: key)
    }

    static func clear() {
        UserDefaults.standard.removeObject(forKey: key)
    }
}
