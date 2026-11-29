import Foundation

/// A markdown wiki page (§2.4). `parentId` forms a tree per project.
struct Page: Codable, Equatable, Identifiable {
    var id: UUID
    var projectId: UUID
    var parentId: UUID?
    var title: String
    var bodyMarkdown: String
    var sortIndex: Double
    var createdAt: Date
    var updatedAt: Date
    var lastViewedAt: Date?
}
