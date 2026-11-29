import Foundation

/// A container for issues and pages (§2.2).
struct Project: Codable, Equatable, Identifiable {
    var id: UUID
    var name: String
    var key: String
    var summary: String
    var symbolName: String
    var color: ProjectColor
    var sortIndex: Double
    var nextIssueNumber: Int
    var isArchived: Bool
    var archivedAt: Date?
    var createdAt: Date
    var updatedAt: Date

    static let nameLimit = 50
    static let summaryLimit = 200

    /// `^[A-Z][A-Z0-9]{1,4}$`: 2–5 characters, starting with a letter.
    static func isValidKey(_ key: String) -> Bool {
        key.range(of: "^[A-Z][A-Z0-9]{1,4}$", options: .regularExpression) != nil
    }

    /// Suggests a key from a name: initials for several words ("Website Relaunch" → WR),
    /// the first three letters for one word ("Mobile" → MOB).
    static func suggestedKey(for name: String) -> String {
        let words = name.uppercased()
            .components(separatedBy: CharacterSet.alphanumerics.inverted)
            .filter { !$0.isEmpty }
            .map { String($0.unicodeScalars.filter { ("A"..."Z").contains($0) || ("0"..."9").contains($0) }) }
            .filter { !$0.isEmpty }
        guard let first = words.first else { return "" }
        let raw: String
        if words.count == 1 {
            raw = String(first.prefix(3))
        } else {
            raw = String(words.compactMap(\.first).prefix(5))
        }
        // A key must start with a letter.
        let trimmed = raw.drop { !("A"..."Z").contains($0) }
        return String(trimmed)
    }
}
