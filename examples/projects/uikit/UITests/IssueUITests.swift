import XCTest

/// M2 acceptance through the UI: create, edit, rank, change status and delete, each undone and
/// redone with ⌘Z / ⇧⌘Z, on iPhone and iPad.
final class IssueUITests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() {
        continueAfterFailure = false
        app = XCUIApplication()
        app.launchArguments = ["-resetStore", "YES", "-sidebarHidden", "YES"]
        app.launch()
    }

    private func waitFor(_ element: XCUIElement, timeout: TimeInterval = 5, file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(element.waitForExistence(timeout: timeout), "missing \(element)", file: file, line: line)
    }

    /// The row for an issue key ("MOB-4"): IssueRow's accessibility label starts with the key.
    private func row(_ key: String) -> XCUIElement {
        app.cells.matching(NSPredicate(format: "label BEGINSWITH %@", "\(key),")).firstMatch
    }

    /// Backlog keys in display order.
    private var backlogKeys: [String] {
        app.collectionViews.firstMatch.cells.allElementsBoundByIndex.compactMap { cell in
            let label = cell.label
            guard let comma = label.firstIndex(of: ",") else { return nil }
            return String(label[..<comma])
        }
    }

    /// XCUITest's `typeKey` loses the ⌘ modifier on the iPad simulator (the press arrives with
    /// empty modifier flags), so ⌘Z / ⇧⌘Z checks run on iPhone only. iPad undo goes through the
    /// same root `undo:` action; `-route "…,undo"` exercises it there (NOTES.md).
    private var commandKeysReachApp: Bool { UIDevice.current.userInterfaceIdiom == .phone }

    /// ⌘Z, once swipe and menu animations have settled.
    private func undo() {
        RunLoop.current.run(until: Date().addingTimeInterval(0.8))
        app.typeKey("z", modifierFlags: .command)
    }
    private func redo() {
        RunLoop.current.run(until: Date().addingTimeInterval(0.8))
        app.typeKey("z", modifierFlags: [.shift, .command])
    }

    private func openBacklog() {
        waitFor(app.navigationBars["Projects"])
        app.staticTexts["Mobile App"].firstMatch.tap()
        waitFor(app.navigationBars["Mobile App"])
        app.staticTexts["Backlog"].firstMatch.tap()
        waitFor(app.navigationBars["Backlog"])
        waitFor(row("MOB-4"))
    }

    /// Create: quick add makes a To Do Task at the bottom; undo removes it, redo brings it back.
    func testQuickAddCreatesAnIssue() {
        openBacklog()
        app.navigationBars["Backlog"].buttons["New Issue"].tap()
        let field = app.textFields["New Issue"]
        waitFor(field)
        field.typeText("Pin trails to Home Screen\n")
        waitFor(row("MOB-10"))
        field.typeText("\n")
        XCTAssertEqual(backlogKeys.last, "MOB-10")
        guard commandKeysReachApp else { return }
        undo()
        XCTAssertTrue(row("MOB-10").waitForNonExistence(timeout: 3))
        redo()
        waitFor(row("MOB-10"))
    }

    /// Edit: the Issue Editor saves every change as one step.
    func testEditorSavesAndUndoes() {
        openBacklog()
        row("MOB-6").tap()
        waitFor(app.navigationBars["MOB-6"])
        app.navigationBars["MOB-6"].buttons["Edit"].tap()
        waitFor(app.navigationBars["Edit MOB-6"])
        let title = app.textFields["Title"]
        title.tap()
        title.buttons["Clear text"].tap()
        title.typeText("Ask for location on first map open")
        app.buttons["Bug"].tap()
        app.navigationBars["Edit MOB-6"].buttons["Done"].tap()
        waitFor(app.staticTexts["Ask for location on first map open"])
        XCTAssertTrue(app.staticTexts["Bug · Mobile App"].exists)
        guard commandKeysReachApp else { return }
        undo()
        waitFor(app.staticTexts["Onboarding: ask for location only when the map opens"])
        XCTAssertTrue(app.staticTexts["Story · Mobile App"].exists, "one undo restores every field")
    }

    /// Change status: the Status pop-up applies at once; undo restores it.
    func testStatusPopUpChangesAtOnce() {
        openBacklog()
        row("MOB-6").tap()
        waitFor(app.navigationBars["MOB-6"])
        let statusRow = app.cells.containing(.staticText, identifier: "Status").firstMatch
        waitFor(statusRow.staticTexts["To Do"])
        statusRow.tap()
        menuItem("In Progress").tap()
        waitFor(statusRow.staticTexts["In Progress"])
        guard commandKeysReachApp else { return }
        undo()
        waitFor(statusRow.staticTexts["To Do"])
        redo()
        waitFor(statusRow.staticTexts["In Progress"])
    }

    /// Rank: swipe **Top** and the context menu's **Move to Bottom**; undo puts rows back.
    func testRankBySwipeAndContextMenu() {
        openBacklog()
        row("MOB-8").swipeLeft()
        app.buttons["Top"].tap()
        XCTAssertTrue(waitForOrder { $0.first == "MOB-8" })
        if commandKeysReachApp {
            undo()
            XCTAssertTrue(waitForOrder { $0 == ["MOB-4", "MOB-5", "MOB-6", "MOB-7", "MOB-8", "MOB-9"] }, "order after undo: \(backlogKeys)")
        }

        row("MOB-4").press(forDuration: 1.2)
        menuItem("Move to Bottom").tap()
        XCTAssertTrue(waitForOrder { $0.last == "MOB-4" })
        guard commandKeysReachApp else { return }
        undo()
        XCTAssertTrue(waitForOrder { $0.last != "MOB-4" })
    }

    /// Delete: a full swipe deletes; undo restores the same issue.
    func testSwipeDeleteAndUndo() {
        openBacklog()
        row("MOB-9").swipeLeft()
        app.buttons["Delete"].tap()
        XCTAssertTrue(row("MOB-9").waitForNonExistence(timeout: 3))
        guard commandKeysReachApp else { return }
        undo()
        waitFor(row("MOB-9"))
        XCTAssertEqual(backlogKeys.last, "MOB-9", "same rank")
    }

    /// Multi-select: the toolbar's Move ▸ Done finishes two issues in one step; in compact the
    /// tab bar hides while editing.
    func testSelectModeBatchStatus() {
        openBacklog()
        app.navigationBars["Backlog"].buttons["Select"].tap()
        waitFor(app.navigationBars["Select Issues"])
        if UIDevice.current.userInterfaceIdiom == .phone {
            XCTAssertFalse(app.tabBars.firstMatch.isHittable, "the tab bar hides in edit mode")
        }
        row("MOB-6").tap()
        row("MOB-7").tap()
        waitFor(app.navigationBars["2 Selected"])
        app.toolbars.buttons["Move"].tap()
        menuItem("Done").tap()
        XCTAssertTrue(row("MOB-6").waitForNonExistence(timeout: 3))
        XCTAssertFalse(row("MOB-7").exists)
        app.navigationBars.buttons["Done"].firstMatch.tap()
        waitFor(app.navigationBars["Backlog"])
        guard commandKeysReachApp else { return }
        undo()
        waitFor(row("MOB-6"))
        XCTAssertTrue(row("MOB-7").exists, "one undo restores both")
    }

    /// A menu item, not a bar button with the same title.
    private func menuItem(_ title: String) -> XCUIElement {
        let item = app.collectionViews.buttons[title].firstMatch
        return item.waitForExistence(timeout: 2) ? item : app.buttons[title].firstMatch
    }

    private func waitForOrder(timeout: TimeInterval = 3, _ condition: ([String]) -> Bool) -> Bool {
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            if condition(backlogKeys) { return true }
            RunLoop.current.run(until: Date().addingTimeInterval(0.2))
        }
        return condition(backlogKeys)
    }
}
