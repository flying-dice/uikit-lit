import XCTest
@testable import Projects

/// M3 acceptance at the store level: every §4.9 move route gives the same data result, and the
/// Backlog order reflects board drops (one rank shared by the Backlog and every column, D7).
@MainActor
final class BoardMoveTests: XCTestCase {
    private var now: Date {
        Calendar.current.date(from: DateComponents(year: 2026, month: 11, day: 29, hour: 10))!
    }

    private var store: Store!
    private var undoManager: UndoManager!

    override func setUp() {
        store = Store(document: SeedData.document(now: now))
        undoManager = UndoManager()
        undoManager.groupsByEvent = false
    }

    private func step(_ body: () -> Void) {
        undoManager.beginUndoGrouping()
        body()
        undoManager.endUndoGrouping()
    }

    private var mobile: Project { store.document.projects.first { $0.key == "MOB" }! }

    private func id(_ key: String) -> UUID {
        store.document.issues.first { store.key(for: $0) == key }!.id
    }

    private func column(_ status: IssueStatus) -> [String] {
        store.issues(inProject: mobile.id).filter { $0.status == status }.map { store.key(for: $0) }
    }

    private var backlog: [String] {
        store.issues(inProject: mobile.id).filter { $0.status.isOpen }.map { store.key(for: $0) }
    }

    /// The board's drop: status from the column, rank from the destination neighbours.
    private func drop(_ keys: [String], into status: IssueStatus, at index: Int, store: Store) {
        let ids = keys.map(id)
        let order = store.issues(inProject: mobile.id).filter { $0.status == status && !ids.contains($0.id) }.map(\.id)
        store.moveIssues(ids, after: index > 0 ? order[index - 1] : nil, before: index < order.count ? order[index] : nil,
                         status: status, actionName: "Move Issue", undoManager: undoManager, now: now)
    }

    func testDropBetweenCardsSetsStatusAndRank() {
        step { drop(["MOB-6"], into: .inProgress, at: 1, store: store) }
        XCTAssertEqual(column(.inProgress), ["MOB-4", "MOB-6", "MOB-5"])
        XCTAssertEqual(store.issue(id("MOB-6"))?.rank, 1536)
        XCTAssertEqual(column(.todo), ["MOB-7", "MOB-8", "MOB-9"])
        XCTAssertEqual(backlog, ["MOB-4", "MOB-6", "MOB-5", "MOB-7", "MOB-8", "MOB-9"], "the Backlog reflects the drop")
        XCTAssertEqual(undoManager.undoActionName, "Move Issue")
        undoManager.undo()
        XCTAssertEqual(column(.todo), ["MOB-6", "MOB-7", "MOB-8", "MOB-9"])
        XCTAssertEqual(column(.inProgress), ["MOB-4", "MOB-5"])
    }

    /// Menu, VoiceOver ("Move to In Progress") and keyboard (⌥⌘→) all change status keeping rank.
    /// A drop at the position that rank implies gives the same issue.
    func testEveryRouteToTheSamePlaceGivesTheSameIssue() {
        let menuStore = Store(document: store.document)
        menuStore.setStatus(.inProgress, forIssue: id("MOB-6"), undoManager: nil, now: now)

        let dropStore = Store(document: store.document)
        step { drop(["MOB-6"], into: .inProgress, at: 2, store: dropStore) }

        var menuIssue = menuStore.issue(id("MOB-6"))!
        let dropIssue = dropStore.issue(id("MOB-6"))!
        XCTAssertEqual(menuIssue.status, .inProgress)
        XCTAssertEqual(menuIssue.rank, 3072, "menu routes keep rank (D8)")
        XCTAssertEqual(dropIssue.rank, 3072, "the drop after MOB-5 lands on the same rank")
        menuIssue.updatedAt = dropIssue.updatedAt
        XCTAssertEqual(menuIssue, dropIssue)
        XCTAssertEqual(menuStore.document.issues.sorted { $0.id.uuidString < $1.id.uuidString }.map(\.rank),
                       dropStore.document.issues.sorted { $0.id.uuidString < $1.id.uuidString }.map(\.rank))
    }

    func testDroppingIntoDoneCompletesAndLeavingDoneReopens() {
        step { drop(["MOB-4"], into: .done, at: 0, store: store) }
        XCTAssertEqual(store.issue(id("MOB-4"))?.completedAt, now)
        XCTAssertEqual(column(.done).first, "MOB-4")
        XCTAssertFalse(backlog.contains("MOB-4"))
        step { drop(["MOB-1"], into: .todo, at: 0, store: store) }
        XCTAssertNil(store.issue(id("MOB-1"))?.completedAt)
        XCTAssertEqual(column(.todo).first, "MOB-1")
    }

    func testMovingWithinAColumnKeepsStatus() {
        // Move Up: MOB-5 swaps with MOB-4 in In Progress.
        step { drop(["MOB-5"], into: .inProgress, at: 0, store: store) }
        XCTAssertEqual(column(.inProgress), ["MOB-5", "MOB-4"])
        XCTAssertEqual(store.issue(id("MOB-5"))?.status, .inProgress)
        XCTAssertEqual(backlog.prefix(2), ["MOB-5", "MOB-4"])
    }

    func testSeveralCardsLandTogetherInOrder() {
        step { drop(["MOB-8", "MOB-6"], into: .inProgress, at: 1, store: store) }
        XCTAssertEqual(column(.inProgress), ["MOB-4", "MOB-8", "MOB-6", "MOB-5"])
        undoManager.undo()
        XCTAssertEqual(column(.inProgress), ["MOB-4", "MOB-5"])
        XCTAssertEqual(column(.todo), ["MOB-6", "MOB-7", "MOB-8", "MOB-9"])
    }

    func testMoveToTopAndBottomActWithinTheColumn() {
        step { store.moveIssueToTop(id("MOB-9"), undoManager: undoManager) }
        XCTAssertEqual(column(.todo).first, "MOB-9")
        step { store.moveIssueToBottom(id("MOB-4"), undoManager: undoManager) }
        XCTAssertEqual(column(.inProgress), ["MOB-5", "MOB-4"])
    }
}
