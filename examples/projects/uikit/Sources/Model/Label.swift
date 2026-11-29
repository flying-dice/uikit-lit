import Foundation

/// A global tag, displayed as `#name` (§2.6, D9).
struct Label: Codable, Equatable, Identifiable {
    var id: UUID
    var name: String
    var createdAt: Date

    static let nameLimit = 30

    var displayName: String { "#" + name }

    /// Lowercased, spaces become `-`, a leading `#` is stripped, at most 30 characters.
    static func normalizedName(_ raw: String) -> String {
        var name = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        while name.hasPrefix("#") { name.removeFirst() }
        name = name.lowercased()
            .components(separatedBy: .whitespaces)
            .filter { !$0.isEmpty }
            .joined(separator: "-")
        return String(name.prefix(nameLimit))
    }
}
