import Foundation

/// The payload of `Store.didChangeNotification`: the IDs a mutation touched (§2.7).
struct StoreChange: Equatable {
    var projectIDs: Set<UUID> = []
    var issueIDs: Set<UUID> = []
    var pageIDs: Set<UUID> = []
    var personIDs: Set<UUID> = []
    var labelIDs: Set<UUID> = []

    var allIDs: Set<UUID> {
        projectIDs.union(issueIDs).union(pageIDs).union(personIDs).union(labelIDs)
    }

    var isEmpty: Bool { allIDs.isEmpty }
}
