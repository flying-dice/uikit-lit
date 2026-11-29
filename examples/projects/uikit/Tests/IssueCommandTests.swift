import XCTest
@testable import Projects

/// M2 acceptance at the store level: create, edit, rank, change status and delete, each
/// round-tripping through undo and redo.
@MainActor
final class IssueCommandTests: XCTestCase {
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

    private func issue(_ key: String) -> Issue {
        store.document.issues.first { store.key(for: $0) == key }!
    }

    /// The Backlog as displayed: open issues by rank.
    private var backlogKeys: [String] {
        store.issues(inProject: mobile.id).filter { $0.status.isOpen }.map { store.key(for: $0) }
    }

    private func column(_ status: IssueStatus) -> [String] {
        store.issues(inProject: mobile.id).filter { $0.status == status }.map { store.key(for: $0) }
    }

    // MARK: - Create

    func testCreateGoesToTheBottomWithTheNextNumber() {
        var draft = IssueDraft(type: .bug, title: "  Pin trails\nto Home Screen  ")
        draft.priority = .high
        var id: UUID?
        step { id = store.createIssue(in: mobile.id, draft: draft, undoManager: undoManager, now: now) }
        let created = store.issue(id!)!
        XCTAssertEqual(store.key(for: created), "MOB-10")
        XCTAssertEqual(created.title, "Pin trails to Home Screen", "trimmed, single line")
        XCTAssertEqual(created.rank, 6144 + 1024)
        XCTAssertEqual(backlogKeys.last, "MOB-10")
        XCTAssertEqual(undoManager.undoActionName, "New Issue")
    }

    func testUndoingACreateNeverReusesTheNumber() {
        step { store.createIssue(in: mobile.id, draft: IssueDraft(title: "First"), undoManager: undoManager, now: now) }
        undoManager.undo()
        XCTAssertEqual(store.issues(inProject: mobile.id).count, 9)
        XCTAssertEqual(mobile.nextIssueNumber, 11, "numbers are never decremented")
        var id: UUID?
        step { id = store.createIssue(in: mobile.id, draft: IssueDraft(title: "Second"), undoManager: undoManager, now: now) }
        XCTAssertEqual(store.key(for: store.issue(id!)!), "MOB-11")
    }

    // MARK: - Edit

    func testEditSavesEveryFieldAsOneStep() {
        let original = issue("MOB-6")
        let ben = store.document.people.first { $0.name == "Ben Okafor" }!
        var draft = IssueDraft(issue: original)
        draft.title = "Ask for location when the map opens"
        draft.status = .inProgress
        draft.priority = .high
        draft.assigneeId = ben.id
        draft.dueDate = "2026-12-01"
        step { store.updateIssue(original.id, with: draft, undoManager: undoManager, now: now) }
        let edited = store.issue(original.id)!
        XCTAssertEqual(edited.title, draft.title)
        XCTAssertEqual(edited.status, .inProgress)
        XCTAssertEqual(edited.assigneeId, ben.id)
        XCTAssertEqual(edited.rank, original.rank, "editing keeps rank")
        XCTAssertEqual(edited.updatedAt, now)
        XCTAssertEqual(undoManager.undoActionName, "Edit Issue")
        undoManager.undo()
        XCTAssertEqual(store.issue(original.id), original, "one undo restores every field")
        undoManager.redo()
        XCTAssertEqual(store.issue(original.id)?.title, draft.title)
    }

    func testFieldChangesAreSeparateUndoableSteps() {
        let id = issue("MOB-7").id
        step { store.setPriority(.high, forIssue: id, undoManager: undoManager) }
        step { store.setLabels(Array(store.document.labels.prefix(12).map(\.id)), forIssue: id, undoManager: undoManager) }
        XCTAssertEqual(store.issue(id)?.labelIds.count, 10, "at most 10 labels")
        undoManager.undo()
        XCTAssertEqual(store.issue(id)?.labelIds.count, 1)
        XCTAssertEqual(store.issue(id)?.priority, .high)
        undoManager.undo()
        XCTAssertEqual(store.issue(id)?.priority, .medium)
    }

    // MARK: - Rank

    func testReorderTakesTheMidpointOfTheVisibleNeighbours() {
        // Drag MOB-8 between MOB-4 and MOB-5.
        step { store.moveIssues([issue("MOB-8").id], after: issue("MOB-4").id, before: issue("MOB-5").id,
                                actionName: "Reorder", undoManager: undoManager) }
        XCTAssertEqual(issue("MOB-8").rank, 1536)
        XCTAssertEqual(backlogKeys, ["MOB-4", "MOB-8", "MOB-5", "MOB-6", "MOB-7", "MOB-9"])
        undoManager.undo()
        XCTAssertEqual(backlogKeys, ["MOB-4", "MOB-5", "MOB-6", "MOB-7", "MOB-8", "MOB-9"])
    }

    func testMoveToTopAndBottomUseTheProjectWideExtremes() {
        step { store.moveIssueToTop(issue("MOB-9").id, undoManager: undoManager) }
        XCTAssertEqual(issue("MOB-9").rank, 256 - 1024, "min over the whole project, done issues included")
        XCTAssertEqual(backlogKeys.first, "MOB-9")
        step { store.moveIssueToBottom(issue("MOB-4").id, undoManager: undoManager) }
        XCTAssertEqual(issue("MOB-4").rank, 5120 + 1024, "MOB-9 left the top, so MOB-8 is the highest")
        XCTAssertEqual(backlogKeys.last, "MOB-4")
        undoManager.undo()
        undoManager.undo()
        XCTAssertEqual(backlogKeys, ["MOB-4", "MOB-5", "MOB-6", "MOB-7", "MOB-8", "MOB-9"])
    }

    func testTinyGapsRenumberTheWholeProjectInOneStep() {
        // Squeeze two issues 1e-10 apart, then drop a third between them.
        let a = issue("MOB-6").id, b = issue("MOB-7").id, moved = issue("MOB-9").id
        store.updateIssues([b], actionName: "Setup", undoManager: nil) { $0.rank = 3072 + 1e-10 }
        let before = store.document
        step { store.moveIssues([moved], after: a, before: b, actionName: "Reorder", undoManager: undoManager) }
        let ranks = store.issues(inProject: mobile.id).map(\.rank)
        XCTAssertEqual(ranks, Rank.rebalanced(count: 9), "every issue in the project renumbered to index × 1024")
        XCTAssertEqual(backlogKeys, ["MOB-4", "MOB-5", "MOB-6", "MOB-9", "MOB-7", "MOB-8"])
        undoManager.undo()
        XCTAssertEqual(StoreDocument.changes(from: before, to: store.document), StoreChange(), "the rebalance undoes with the move")
    }

    func testSeveralIssuesMoveTogetherKeepingTheirOrder() {
        step { store.moveIssues([issue("MOB-8").id, issue("MOB-9").id], after: nil, before: issue("MOB-4").id,
                                actionName: "Reorder", undoManager: undoManager) }
        XCTAssertEqual(backlogKeys, ["MOB-8", "MOB-9", "MOB-4", "MOB-5", "MOB-6", "MOB-7"])
    }

    // MARK: - Status

    func testStatusChangeTracksCompletionAndKeepsRank() {
        let id = issue("MOB-5").id
        step { store.setStatus(.done, forIssue: id, undoManager: undoManager, now: now) }
        XCTAssertEqual(store.issue(id)?.completedAt, now)
        XCTAssertEqual(store.issue(id)?.rank, 2048)
        XCTAssertFalse(backlogKeys.contains("MOB-5"))
        step { store.setStatus(.todo, forIssue: id, undoManager: undoManager, now: now) }
        XCTAssertNil(store.issue(id)?.completedAt, "cleared when it leaves Done")
        undoManager.undo()
        undoManager.undo()
        XCTAssertEqual(store.issue(id)?.status, .inProgress)
        XCTAssertNil(store.issue(id)?.completedAt)
    }

    func testBatchStatusChangeIsOneStep() {
        let ids = ["MOB-6", "MOB-7", "MOB-8"].map { issue($0).id }
        step { store.updateIssues(ids, actionName: "Change Status", undoManager: undoManager, now: now) { $0.status = .done } }
        XCTAssertEqual(column(.done).count, 6)
        undoManager.undo()
        XCTAssertEqual(column(.done).count, 3)
    }

    // MARK: - Delete

    func testDeleteSeveralAndUndoRestoresThemAll() {
        let ids = ["MOB-6", "MOB-7"].map { issue($0).id }
        let originals = ids.map { store.issue($0)! }
        step { store.deleteIssues(ids, undoManager: undoManager) }
        XCTAssertEqual(undoManager.undoActionName, "Delete Issues")
        XCTAssertNil(store.issue(ids[0]))
        undoManager.undo()
        XCTAssertEqual(ids.map { store.issue($0)! }, originals)
    }

    // MARK: - Filter

    func testFilterMatchesTypeAndAssignee() {
        let dev = store.document.people.first { $0.name == "Dev Patel" }!
        var filter = IssueFilter()
        XCTAssertFalse(filter.isActive)
        filter.types = [.bug]
        filter.assignee = .person(dev.id)
        XCTAssertTrue(filter.isActive)
        let matching = store.issues(inProject: mobile.id).filter(filter.matches).map { store.key(for: $0) }
        XCTAssertEqual(matching, ["MOB-5"])
        filter = IssueFilter(types: Set(IssueType.allCases), assignee: .unassigned)
        XCTAssertEqual(store.issues(inProject: mobile.id).filter(filter.matches).map { store.key(for: $0) }, ["MOB-6", "MOB-8"])
    }
}
