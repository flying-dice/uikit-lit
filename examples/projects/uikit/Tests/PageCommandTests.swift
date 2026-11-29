import XCTest
@testable import Projects

/// M4 acceptance at the store level: the tree reorganises by drag (sibling placement and
/// nesting) and by menu (Move…, Move Up, Move Down) with undo, and edits persist.
@MainActor
final class PageCommandTests: XCTestCase {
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

    private func page(_ title: String) -> Page {
        store.document.pages.first { $0.title == title && $0.projectId == mobile.id }!
    }

    private func children(of title: String?) -> [String] {
        store.childPages(of: title.map { page($0).id }, inProject: mobile.id).map(\.title)
    }

    // MARK: - Create, rename, edit

    func testNewPagesGoLastAmongSiblings() {
        var id: UUID!
        step { id = store.createPage(in: mobile.id, parentID: page("Architecture").id, title: "  Caching  ", undoManager: undoManager, now: now) }
        XCTAssertEqual(children(of: "Architecture"), ["Data Model", "Offline Maps", "Caching"])
        XCTAssertEqual(store.page(id)?.title, "Caching", "trimmed")
        step { store.createPage(in: mobile.id, parentID: nil, title: "   ", undoManager: undoManager, now: now) }
        XCTAssertEqual(children(of: nil).last, "Untitled", "an empty title becomes Untitled")
        undoManager.undo()
        undoManager.undo()
        XCTAssertEqual(children(of: "Architecture"), ["Data Model", "Offline Maps"])
    }

    func testRenameAndEditBumpUpdatedAtButMovesDoNot() {
        let original = page("Personas")
        step { store.renamePage(original.id, to: "Personae", undoManager: undoManager, now: now) }
        XCTAssertEqual(store.page(original.id)?.updatedAt, now)
        XCTAssertEqual(undoManager.undoActionName, "Rename Page")
        step { store.updatePageBody(original.id, to: "## Hiker\nNew body", undoManager: undoManager, now: now) }
        XCTAssertEqual(store.page(original.id)?.bodyMarkdown, "## Hiker\nNew body")
        XCTAssertEqual(undoManager.undoActionName, "Edit Page")
        let edited = store.page(original.id)!
        step { store.movePage(original.id, toParent: nil, undoManager: undoManager) }
        XCTAssertEqual(store.page(original.id)?.updatedAt, edited.updatedAt, "moving doesn't bump updatedAt")
        undoManager.undo()
        undoManager.undo()
        undoManager.undo()
        XCTAssertEqual(store.page(original.id), original)
    }

    // MARK: - Reorganise

    func testDropBetweenRowsPlacesASiblingBeforeTheRowBelow() {
        // Drag Offline Maps into the gap above Release Plan: a child of Product Brief, before Release Plan.
        step { store.movePage(page("Offline Maps").id, toParent: page("Release Plan").parentId, before: page("Release Plan").id,
                              undoManager: undoManager) }
        XCTAssertEqual(children(of: "Product Brief"), ["Personas", "Offline Maps", "Release Plan"])
        XCTAssertEqual(children(of: "Architecture"), ["Data Model"])
        XCTAssertEqual(undoManager.undoActionName, "Move Page")
        undoManager.undo()
        XCTAssertEqual(children(of: "Architecture"), ["Data Model", "Offline Maps"])
    }

    func testDropOntoARowNestsAsTheLastChild() {
        step { store.movePage(page("Personas").id, toParent: page("Meeting Notes").id, undoManager: undoManager) }
        XCTAssertEqual(children(of: "Meeting Notes"), ["Weekly Sync", "Personas"])
        // At the very end: the last top-level page.
        step { store.movePage(page("Data Model").id, toParent: nil, undoManager: undoManager) }
        XCTAssertEqual(children(of: nil), ["Product Brief", "Architecture", "Meeting Notes", "Data Model"])
    }

    func testAPageCantMoveIntoItselfOrItsDescendants() {
        let architecture = page("Architecture").id
        XCTAssertFalse(store.canMovePage(architecture, toParent: architecture))
        XCTAssertFalse(store.canMovePage(architecture, toParent: page("Offline Maps").id))
        XCTAssertTrue(store.canMovePage(architecture, toParent: page("Product Brief").id))
        store.movePage(architecture, toParent: page("Data Model").id, undoManager: undoManager)
        XCTAssertNil(page("Architecture").parentId, "a cycle is refused")
    }

    func testMoveUpAndDownSwapWithSiblings() {
        step { store.movePage(page("Release Plan").id, bySiblings: -1, undoManager: undoManager) }
        XCTAssertEqual(children(of: "Product Brief"), ["Release Plan", "Personas"])
        step { store.movePage(page("Product Brief").id, bySiblings: 1, undoManager: undoManager) }
        XCTAssertEqual(children(of: nil), ["Architecture", "Product Brief", "Meeting Notes"])
        store.movePage(page("Meeting Notes").id, bySiblings: 1, undoManager: nil)
        XCTAssertEqual(children(of: nil).last, "Meeting Notes", "the last sibling can't move down")
        undoManager.undo()
        undoManager.undo()
        XCTAssertEqual(children(of: nil), ["Product Brief", "Architecture", "Meeting Notes"])
        XCTAssertEqual(children(of: "Product Brief"), ["Personas", "Release Plan"])
    }

    func testDeletingAPageDeletesItsSubtreeAndUndoRestoresIt() {
        let before = store.document
        step { store.deletePage(page("Architecture").id, undoManager: undoManager) }
        XCTAssertEqual(store.pages(inProject: mobile.id).count, 5)
        XCTAssertEqual(undoManager.undoActionName, "Delete Pages")
        undoManager.undo()
        XCTAssertEqual(StoreDocument.changes(from: before, to: store.document), StoreChange())
    }

    func testBreadcrumbAncestors() {
        XCTAssertEqual(store.ancestorPages(of: page("Offline Maps").id).map(\.title), ["Architecture"])
        XCTAssertEqual(store.descendantPages(of: page("Architecture").id).map(\.title), ["Data Model", "Offline Maps"])
    }

    func testIssueKeysResolveOnlyInActiveProjects() {
        XCTAssertNotNil(store.issue(withKey: "MOB-4"))
        XCTAssertNotNil(store.issue(withKey: "mob-4"))
        XCTAssertNil(store.issue(withKey: "MOB-99"))
        store.archiveProject(mobile.id, undoManager: nil)
        XCTAssertNil(store.issue(withKey: "MOB-4"), "archived projects don't link")
    }

    // MARK: - Persistence

    func testPageEditsPersistAcrossLaunches() {
        let url = FileManager.default.temporaryDirectory
            .appendingPathComponent(UUID().uuidString, isDirectory: true)
            .appendingPathComponent("store.json")
        let first = Store(fileURL: url, now: now)
        let personas = first.document.pages.first { $0.title == "Personas" }!.id
        first.updatePageBody(personas, to: "Edited on device", undoManager: nil)
        first.movePage(personas, toParent: nil, undoManager: nil)
        first.flush()
        let second = Store(fileURL: url)
        XCTAssertEqual(second.page(personas)?.bodyMarkdown, "Edited on device")
        XCTAssertNil(second.page(personas)?.parentId)
    }
}
