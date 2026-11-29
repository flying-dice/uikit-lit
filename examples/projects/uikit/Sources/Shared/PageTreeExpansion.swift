import Foundation

/// The page tree's expansion state per project (§2.9), in `UserDefaults`. Until the user expands
/// or collapses something, the parents of recently viewed pages start expanded.
@MainActor
enum PageTreeExpansion {
    private static func key(_ projectID: UUID) -> String { "pages.expanded.\(projectID.uuidString)" }

    static func expandedIDs(in projectID: UUID, store: Store) -> Set<UUID> {
        if let saved = UserDefaults.standard.stringArray(forKey: key(projectID)) {
            return Set(saved.compactMap(UUID.init(uuidString:)))
        }
        let viewed = store.pages(inProject: projectID).filter { $0.lastViewedAt != nil }
        return Set(viewed.flatMap { store.ancestorPages(of: $0.id).map(\.id) })
    }

    static func setExpanded(_ expanded: Bool, pageID: UUID, in projectID: UUID, store: Store) {
        var ids = expandedIDs(in: projectID, store: store)
        if expanded { ids.insert(pageID) } else { ids.remove(pageID) }
        UserDefaults.standard.set(ids.map(\.uuidString), forKey: key(projectID))
    }
}
