import XCTest

/// M4 acceptance through the UI: the tree reorganises by menu and by drag, edits persist across
/// launches, links navigate, and the New Page flow lands in edit mode.
final class PageUITests: XCTestCase {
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

    private func openPages() {
        waitFor(app.navigationBars["Projects"])
        app.staticTexts["Mobile App"].firstMatch.tap()
        waitFor(app.navigationBars["Mobile App"])
        app.staticTexts["Pages"].firstMatch.tap()
        waitFor(app.navigationBars["Pages"])
        waitFor(treeRow("Meeting Notes"))
    }

    /// The tree's list: the one with the "All Pages" header (context menus bring their own lists).
    private var tree: XCUIElement {
        app.collectionViews.containing(NSPredicate(format: "label == %@", "All Pages")).firstMatch
    }

    /// An All Pages row (Recent rows read "Title, Updated …").
    private func treeRow(_ title: String) -> XCUIElement {
        tree.cells.matching(NSPredicate(format: "label == %@", title)).firstMatch
    }

    /// All Pages titles in display order.
    private var treeOrder: [String] {
        tree.cells.allElementsBoundByIndex.map(\.label)
            .filter { !$0.contains("Updated") && !$0.isEmpty && $0 != "Recent" && $0 != "All Pages" }
    }

    private func waitForOrder(timeout: TimeInterval = 4, _ condition: ([String]) -> Bool) -> Bool {
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            if condition(treeOrder) { return true }
            RunLoop.current.run(until: Date().addingTimeInterval(0.25))
        }
        return condition(treeOrder)
    }

    private func menuItem(_ title: String) -> XCUIElement {
        let item = app.collectionViews.buttons[title].firstMatch
        return item.waitForExistence(timeout: 2) ? item : app.buttons[title].firstMatch
    }

    private func index(of title: String, in order: [String]) -> Int { order.firstIndex(of: title) ?? -1 }

    /// The reader's text view value contains `text`.
    private func readerShows(_ text: String, timeout: TimeInterval = 4) -> Bool {
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            if app.textViews.allElementsBoundByIndex.contains(where: { ($0.value as? String)?.contains(text) == true }) { return true }
            RunLoop.current.run(until: Date().addingTimeInterval(0.25))
        }
        return false
    }

    /// Menu: Move… into Product Brief makes Offline Maps its last child and expands it.
    func testMoveSheetReparents() {
        openPages()
        treeRow("Offline Maps").press(forDuration: 1.2)
        menuItem("Move…").tap()
        waitFor(app.navigationBars["Move Page"])
        XCTAssertFalse(app.navigationBars["Move Page"].buttons["Move"].isEnabled, "Move waits for a different destination")
        // The sheet's list is the one with the project's "Top Level" row.
        app.collectionViews.containing(.staticText, identifier: "Top Level").firstMatch.staticTexts["Product Brief"].tap()
        app.navigationBars["Move Page"].buttons["Move"].tap()
        XCTAssertTrue(waitForOrder { order in
            let release = self.index(of: "Release Plan", in: order), maps = self.index(of: "Offline Maps", in: order)
            return maps == release + 1 && self.index(of: "Architecture", in: order) > maps
        }, "Offline Maps is the last child of Product Brief: \(treeOrder)")
    }

    /// Menu: Move Up swaps Release Plan above Personas.
    func testMoveUpFromTheMenu() {
        openPages()
        treeRow("Release Plan").press(forDuration: 1.2)
        menuItem("Move Up").tap()
        XCTAssertTrue(waitForOrder { self.index(of: "Release Plan", in: $0) < self.index(of: "Personas", in: $0) }, "\(treeOrder)")
    }

    /// Drag: dropping Offline Maps onto the middle of Product Brief nests it there as the last
    /// child. (The drag goes upward: from a long press, a downward pull scrolls the context menu
    /// that sits under the preview instead of lifting the row.)
    func testDragOntoARowNests() throws {
        // On the iPad simulator the synthesized drag stays on the source row once the context
        // menu appears, so the drop lands on the page itself (refused). iPhone runs the gesture.
        try XCTSkipIf(UIDevice.current.userInterfaceIdiom == .pad, "XCUITest drag synthesis on iPad; see NOTES.md")
        openPages()
        let start = treeRow("Offline Maps").coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        let target = treeRow("Product Brief").coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        start.press(forDuration: 1.0, thenDragTo: target, withVelocity: .slow, thenHoldForDuration: 0.8)
        XCTAssertTrue(waitForOrder { order in
            let release = self.index(of: "Release Plan", in: order), maps = self.index(of: "Offline Maps", in: order)
            return maps == release + 1 && self.index(of: "Architecture", in: order) > maps
        }, "Offline Maps is Product Brief's last child: \(treeOrder)")
    }

    /// Drag: dropping Data Model near the top edge of Personas places it as Personas' sibling, before it.
    func testDragBetweenRowsPlacesASibling() {
        openPages()
        let source = treeRow("Data Model")
        let personas = treeRow("Personas")
        let target = personas.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.1))
        source.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
            .press(forDuration: 1.0, thenDragTo: target, withVelocity: .slow, thenHoldForDuration: 0.6)
        XCTAssertTrue(waitForOrder { order in
            self.index(of: "Data Model", in: order) == self.index(of: "Personas", in: order) - 1
                && self.index(of: "Data Model", in: order) > self.index(of: "Product Brief", in: order)
        }, "Data Model is a child of Product Brief before Personas: \(treeOrder)")
    }

    /// Edits persist: Edit, type, Done; the reader shows the text, and it survives a relaunch.
    func testEditsPersistAcrossLaunches() {
        openPages()
        treeRow("Personas").tap()
        waitFor(app.navigationBars["Personas"])
        app.navigationBars["Personas"].buttons["Edit"].tap()
        let editor = app.textViews["Page Text"]
        waitFor(editor)
        XCTAssertFalse(app.navigationBars["Personas"].buttons["Pages"].exists, "the back button hides while editing")
        editor.typeText("\nTrail Runner: wants elevation profiles.")
        app.navigationBars["Personas"].buttons["Done"].tap()
        XCTAssertTrue(readerShows("Trail Runner: wants elevation profiles."))

        RunLoop.current.run(until: Date().addingTimeInterval(1.5))
        app.terminate()
        app.launchArguments = ["-sidebarHidden", "YES", "-route", "project=MOB,push=pages,page=Personas"]
        app.launch()
        waitFor(app.navigationBars["Personas"], timeout: 8)
        XCTAssertTrue(readerShows("Trail Runner: wants elevation profiles."), "the edit survived a relaunch")
    }

    /// Links navigate: an issue key opens Issue Detail; the breadcrumb and child pages open pages.
    func testLinksNavigate() {
        openPages()
        treeRow("Offline Maps").tap()
        waitFor(app.navigationBars["Offline Maps"])
        app.textViews.links["MOB-4"].tap()
        waitFor(app.navigationBars["MOB-4"])
        app.navigationBars.buttons["Offline Maps"].firstMatch.tap()
        waitFor(app.navigationBars["Offline Maps"])
        app.textViews.links["Architecture"].tap()
        waitFor(app.navigationBars["Architecture"])
        app.textViews.links["Data Model"].tap()
        waitFor(app.navigationBars["Data Model"])
    }

    /// New Page: the alert creates the page and opens it in edit mode; Done shows the reader.
    func testNewPageOpensInEditMode() {
        openPages()
        app.navigationBars["Pages"].buttons["New Page"].tap()
        let alert = app.alerts["New Page"]
        waitFor(alert)
        XCTAssertFalse(alert.buttons["Create"].isEnabled, "Create waits for a title")
        alert.textFields["Title"].typeText("Glossary")
        alert.buttons["Create"].tap()
        waitFor(app.navigationBars["Glossary"])
        let editor = app.textViews["Page Text"]
        waitFor(editor)
        editor.typeText("Tile: a square of map imagery.")
        app.navigationBars["Glossary"].buttons["Done"].tap()
        XCTAssertTrue(readerShows("Tile: a square of map imagery."))
        app.navigationBars.buttons["Pages"].firstMatch.tap()
        XCTAssertTrue(waitForOrder { $0.last == "Glossary" }, "\(treeOrder)")
    }

    /// Delete: a page with children asks first ("Delete 3 Pages"); undo restores the subtree.
    func testDeleteWithChildrenAsksAndUndoes() {
        openPages()
        let architecture = treeRow("Architecture")
        architecture.swipeLeft()
        app.buttons["Delete"].firstMatch.tap()
        let confirm = app.buttons["Delete 3 Pages"]
        waitFor(confirm)
        confirm.tap()
        XCTAssertTrue(waitForOrder { !$0.contains("Architecture") && !$0.contains("Data Model") })
        guard UIDevice.current.userInterfaceIdiom == .phone else { return }
        RunLoop.current.run(until: Date().addingTimeInterval(0.8))
        app.typeKey("z", modifierFlags: .command)
        XCTAssertTrue(waitForOrder { $0.contains("Architecture") && $0.contains("Data Model") })
    }
}
