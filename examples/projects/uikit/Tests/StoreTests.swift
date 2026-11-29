import XCTest
@testable import Projects

@MainActor
final class StoreTests: XCTestCase {
    /// Sunday 29 Nov 2026, 10:00 local: the date the §5 wireframes assume.
    private var now: Date {
        Calendar.current.date(from: DateComponents(year: 2026, month: 11, day: 29, hour: 10))!
    }

    private func makeStore() -> Store {
        Store(document: SeedData.document(now: now))
    }

    private func makeUndoManager() -> UndoManager {
        let undoManager = UndoManager()
        undoManager.groupsByEvent = false
        return undoManager
    }

    private func step(_ undoManager: UndoManager, _ body: () -> Void) {
        undoManager.beginUndoGrouping()
        body()
        undoManager.endUndoGrouping()
    }

    private func project(_ store: Store, key: String) -> Project {
        store.document.projects.first { $0.key == key }!
    }

    private func issue(_ store: Store, key: String) -> Issue {
        store.document.issues.first { store.key(for: $0) == key }!
    }

    // MARK: - Seed (§9)

    func testSeedCounts() {
        let store = makeStore()
        XCTAssertEqual(store.document.projects.count, 3)
        XCTAssertEqual(store.document.issues.count, 18)
        XCTAssertEqual(store.document.pages.count, 12)
        XCTAssertEqual(store.document.people.count, 4)
        XCTAssertEqual(store.document.labels.count, 11)
        XCTAssertEqual(store.document.issues.filter { $0.status == .todo }.count, 9)
        XCTAssertEqual(store.document.issues.filter { $0.status == .inProgress }.count, 4)
        XCTAssertEqual(store.document.issues.filter { $0.status == .done }.count, 5)
        XCTAssertEqual(store.document.seededAt, now)
    }

    func testSeedResultingState() {
        let store = makeStore()
        XCTAssertEqual(store.activeProjects.map(\.key), ["MOB", "WEB", "HOME"])
        XCTAssertEqual(store.activeProjects.map(\.nextIssueNumber), [10, 6, 5])
        XCTAssertEqual(store.activeProjects.map { store.openIssueCount(inProject: $0.id) }, [6, 4, 3])
        XCTAssertEqual(store.activeProjects.map { store.overdueCount(inProject: $0.id, today: now) }, [0, 0, 1])
        let mobile = project(store, key: "MOB")
        XCTAssertEqual(store.pages(inProject: mobile.id).count, 8)
        XCTAssertEqual(store.issues(inProject: mobile.id).filter { $0.status == .done }.count, 3)
    }

    func testSeedRelativeDates() {
        let store = makeStore()
        XCTAssertEqual(issue(store, key: "MOB-4").dueDate, "2026-12-12")
        XCTAssertEqual(issue(store, key: "HOME-3").dueDate, "2026-11-27")
        XCTAssertEqual(issue(store, key: "MOB-4").lastViewedAt, now.addingTimeInterval(-30 * 60))
        XCTAssertTrue(issue(store, key: "HOME-3").isOverdue(today: now))
        XCTAssertEqual(store.person(issue(store, key: "MOB-4").assigneeId!)?.initials, "AS")
        XCTAssertEqual(issue(store, key: "MOB-8").labelIds.compactMap { store.label($0)?.name }.sorted(), ["accessibility", "ipad"])
    }

    func testRecentOrder() {
        let store = makeStore()
        let titles = store.recentItems().map { item -> String in
            switch item.kind {
            case .issue: return store.key(for: store.issue(item.id)!)
            case .page: return store.page(item.id)!.title
            }
        }
        XCTAssertEqual(titles, ["MOB-4", "Offline Maps", "MOB-5", "Release Plan", "WEB-2", "Budget"])
    }

    func testRestoreSampleDataAddsProjectsWithFreshKeys() {
        let store = makeStore()
        store.restoreSampleData(undoManager: nil, now: now)
        XCTAssertEqual(store.activeProjects.count, 6)
        XCTAssertEqual(store.activeProjects.suffix(3).map(\.key), ["MOB2", "WEB2", "HOME2"])
        XCTAssertEqual(store.document.people.count, 4)
        XCTAssertEqual(store.document.labels.count, 11)
        XCTAssertEqual(store.document.issues.count, 36)
    }

    // MARK: - Undo (§4.1.7)

    func testArchiveRoundTripsThroughUndo() {
        let store = makeStore()
        let undoManager = makeUndoManager()
        let web = project(store, key: "WEB")
        step(undoManager) { store.archiveProject(web.id, undoManager: undoManager, now: now) }
        XCTAssertEqual(store.activeProjects.map(\.key), ["MOB", "HOME"])
        XCTAssertEqual(undoManager.undoActionName, "Archive Project")

        undoManager.undo()
        XCTAssertEqual(store.activeProjects.map(\.key), ["MOB", "WEB", "HOME"])
        XCTAssertEqual(store.project(web.id), web, "unarchive restores the old sortIndex")
        XCTAssertEqual(undoManager.redoActionName, "Archive Project")

        undoManager.redo()
        XCTAssertEqual(store.activeProjects.map(\.key), ["MOB", "HOME"])
    }

    func testDeleteIssueRestoresSameIdNumberAndRank() {
        let store = makeStore()
        let undoManager = makeUndoManager()
        let original = issue(store, key: "MOB-4")
        step(undoManager) { store.deleteIssue(original.id, undoManager: undoManager) }
        XCTAssertNil(store.issue(original.id))
        undoManager.undo()
        XCTAssertEqual(store.issue(original.id), original)
    }

    func testDeletePersonUnassignsAndUndoRestores() {
        let store = makeStore()
        let undoManager = makeUndoManager()
        let before = store.document
        let ana = store.document.people.first { $0.name == "Ana Silva" }!
        XCTAssertEqual(store.assignedIssueCount(for: ana.id), 3)
        step(undoManager) { store.deletePerson(ana.id, undoManager: undoManager, now: now) }
        XCTAssertNil(store.person(ana.id))
        XCTAssertFalse(store.document.issues.contains { $0.assigneeId == ana.id })
        undoManager.undo()
        XCTAssertEqual(store.assignedIssueCount(for: ana.id), 3)
        XCTAssertEqual(StoreDocument.changes(from: before, to: store.document), StoreChange())
    }

    func testStatusChangeKeepsRankAndTracksCompletion() {
        let store = makeStore()
        let undoManager = makeUndoManager()
        let original = issue(store, key: "MOB-6")
        step(undoManager) { store.setStatus(.done, forIssue: original.id, undoManager: undoManager, now: now) }
        XCTAssertEqual(store.issue(original.id)?.status, .done)
        XCTAssertEqual(store.issue(original.id)?.completedAt, now)
        XCTAssertEqual(store.issue(original.id)?.rank, original.rank)
        undoManager.undo()
        XCTAssertEqual(store.issue(original.id), original)
    }

    func testStepsUndoInOrderWithoutTouchingUnrelatedChanges() {
        let store = makeStore()
        let undoManager = makeUndoManager()
        let mobile = project(store, key: "MOB")
        let ids = store.activeProjects.map(\.id)
        step(undoManager) { store.moveProject(mobile.id, in: [ids[1], ids[2], ids[0]], undoManager: undoManager) }
        XCTAssertEqual(store.activeProjects.map(\.key), ["WEB", "HOME", "MOB"])
        // A non-undoable change between steps survives the undo.
        let issueID = issue(store, key: "WEB-3").id
        store.markIssueViewed(issueID, now: now)
        undoManager.undo()
        XCTAssertEqual(store.activeProjects.map(\.key), ["MOB", "WEB", "HOME"])
        XCTAssertEqual(store.issue(issueID)?.lastViewedAt, now)
    }

    func testClearRecentsIsUndoable() {
        let store = makeStore()
        let undoManager = makeUndoManager()
        step(undoManager) { store.clearRecents(undoManager: undoManager) }
        XCTAssertTrue(store.recentItems().isEmpty)
        undoManager.undo()
        XCTAssertEqual(store.recentItems().count, 6)
    }

    func testDeleteProjectPermanentlyCascadesAndClearsUndo() {
        let store = makeStore()
        let undoManager = makeUndoManager()
        let home = project(store, key: "HOME")
        step(undoManager) { store.archiveProject(home.id, undoManager: undoManager, now: now) }
        store.deleteProjectPermanently(home.id, undoManager: undoManager)
        XCTAssertNil(store.project(home.id))
        XCTAssertFalse(store.document.issues.contains { $0.projectId == home.id })
        XCTAssertFalse(store.document.pages.contains { $0.projectId == home.id })
        XCTAssertFalse(undoManager.canUndo)
    }

    // MARK: - Notifications and persistence (§2.7)

    func testOneNotificationCarriesTheChangedIDs() {
        let store = makeStore()
        let ana = store.document.people.first { $0.name == "Ana Silva" }!
        var received: [StoreChange] = []
        let token = NotificationCenter.default.addObserver(forName: Store.didChangeNotification, object: store, queue: nil) { note in
            received.append(note.userInfo?[Store.changeKey] as! StoreChange)
        }
        defer { NotificationCenter.default.removeObserver(token) }
        store.deletePerson(ana.id, undoManager: nil, now: now)
        XCTAssertEqual(received.count, 1)
        XCTAssertEqual(received.first?.personIDs, [ana.id])
        XCTAssertEqual(received.first?.issueIDs.count, 3)
    }

    func testDocumentRoundTripsThroughDisk() throws {
        let url = FileManager.default.temporaryDirectory
            .appendingPathComponent(UUID().uuidString, isDirectory: true)
            .appendingPathComponent("store.json")
        let first = Store(fileURL: url, now: now)
        XCTAssertTrue(FileManager.default.fileExists(atPath: url.path), "first launch seeds and writes")
        first.archiveProject(project(first, key: "WEB").id, undoManager: nil, now: now)
        first.flush()
        let second = Store(fileURL: url)
        XCTAssertEqual(second.document, first.document)
        let json = try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as! [String: Any]
        XCTAssertEqual(json["schemaVersion"] as? Int, 1)
        XCTAssertEqual(Set(json.keys), ["schemaVersion", "projects", "issues", "pages", "people", "labels", "seededAt"])
    }

    // MARK: - Model rules

    func testKeyRulesAndSuggestions() {
        XCTAssertTrue(Project.isValidKey("MOB"))
        XCTAssertTrue(Project.isValidKey("A1"))
        XCTAssertFalse(Project.isValidKey("1A"))
        XCTAssertFalse(Project.isValidKey("M"))
        XCTAssertFalse(Project.isValidKey("TOOLONG"))
        XCTAssertEqual(Project.suggestedKey(for: "Website Relaunch"), "WR")
        XCTAssertEqual(Project.suggestedKey(for: "Mobile"), "MOB")
        XCTAssertEqual(Label.normalizedName("#Offline Maps"), "offline-maps")
        XCTAssertEqual(Person(id: UUID(), name: "Dev", createdAt: now).initials, "D")
    }
}
