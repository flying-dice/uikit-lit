import Foundation

/// A row in Recent: an issue or a page, with when it was last viewed (§4.6).
struct RecentItem: Hashable {
    enum Kind: Hashable {
        case issue
        case page
    }

    var kind: Kind
    var id: UUID
    var viewedAt: Date
}
