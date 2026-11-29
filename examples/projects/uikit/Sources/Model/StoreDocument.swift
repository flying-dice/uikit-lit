import Foundation

/// The whole data set: one JSON document (§2.7, D19).
/// `{ schemaVersion: 1, projects: [], issues: [], pages: [], people: [], labels: [], seededAt }`
struct StoreDocument: Codable, Equatable {
    static let currentSchemaVersion = 1

    var schemaVersion: Int = StoreDocument.currentSchemaVersion
    var projects: [Project] = []
    var issues: [Issue] = []
    var pages: [Page] = []
    var people: [Person] = []
    var labels: [Label] = []
    var seededAt: Date?

    /// The IDs that differ between two documents: inserted, removed or changed.
    static func changes(from old: StoreDocument, to new: StoreDocument) -> StoreChange {
        StoreChange(
            projectIDs: changedIDs(old.projects, new.projects),
            issueIDs: changedIDs(old.issues, new.issues),
            pageIDs: changedIDs(old.pages, new.pages),
            personIDs: changedIDs(old.people, new.people),
            labelIDs: changedIDs(old.labels, new.labels)
        )
    }

    /// Copies the entities named in `change` from `source` into this document:
    /// replaced if both have them, re-inserted if only `source` has them, removed otherwise.
    mutating func restore(_ change: StoreChange, from source: StoreDocument) {
        Self.restore(&projects, ids: change.projectIDs, from: source.projects)
        Self.restore(&issues, ids: change.issueIDs, from: source.issues)
        Self.restore(&pages, ids: change.pageIDs, from: source.pages)
        Self.restore(&people, ids: change.personIDs, from: source.people)
        Self.restore(&labels, ids: change.labelIDs, from: source.labels)
    }

    private static func changedIDs<T: Identifiable & Equatable>(_ old: [T], _ new: [T]) -> Set<UUID> where T.ID == UUID {
        let oldByID = Dictionary(old.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        let newByID = Dictionary(new.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        var ids = Set<UUID>()
        for (id, value) in newByID where oldByID[id] != value { ids.insert(id) }
        for id in oldByID.keys where newByID[id] == nil { ids.insert(id) }
        return ids
    }

    private static func restore<T: Identifiable>(_ items: inout [T], ids: Set<UUID>, from source: [T]) where T.ID == UUID {
        guard !ids.isEmpty else { return }
        items.removeAll { ids.contains($0.id) }
        items.append(contentsOf: source.filter { ids.contains($0.id) })
    }
}
