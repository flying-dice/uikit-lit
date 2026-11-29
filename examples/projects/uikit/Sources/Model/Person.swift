import Foundation

/// A name in the local People list, used for assignees (§2.5).
struct Person: Codable, Equatable, Identifiable {
    var id: UUID
    var name: String
    var createdAt: Date

    static let nameLimit = 60

    /// The first letter of the first two words, uppercased ("Ana Silva" → AS, "Dev" → D).
    var initials: String {
        name.split(separator: " ").prefix(2).compactMap(\.first).map { String($0).uppercased() }.joined()
    }
}
