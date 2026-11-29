import XCTest

/// States only a gesture can reach (context menus, bar button menus), held on screen so the
/// host can capture them with `xcrun simctl io screenshot`. Runs only when the host passes
/// `TEST_RUNNER_SHOT_SYNC_DIR`: the test writes `<name>.ready` there and waits for `<name>.done`.
final class ScreenshotStatesUITests: XCTestCase {
    private var app: XCUIApplication!
    private var syncDirectory: URL?

    override func setUpWithError() throws {
        continueAfterFailure = false
        guard let path = ProcessInfo.processInfo.environment["SHOT_SYNC_DIR"], !path.isEmpty else {
            throw XCTSkip("screenshot states run only from the capture script")
        }
        syncDirectory = URL(fileURLWithPath: path)
        app = XCUIApplication()
        let sidebarHidden = ProcessInfo.processInfo.environment["SHOT_SIDEBAR_HIDDEN"] ?? "YES"
        app.launchArguments = ["-resetStore", "YES", "-sidebarHidden", sidebarHidden]
        app.launch()
    }

    /// Signals the host and waits until it has taken the screenshot.
    private func hold(_ name: String) {
        guard let syncDirectory else { return }
        RunLoop.current.run(until: Date().addingTimeInterval(1.5))
        FileManager.default.createFile(atPath: syncDirectory.appendingPathComponent("\(name).ready").path, contents: nil)
        let done = syncDirectory.appendingPathComponent("\(name).done").path
        let deadline = Date().addingTimeInterval(30)
        while !FileManager.default.fileExists(atPath: done) && Date() < deadline {
            RunLoop.current.run(until: Date().addingTimeInterval(0.25))
        }
    }

    private func row(_ key: String) -> XCUIElement {
        app.cells.matching(NSPredicate(format: "label BEGINSWITH %@", "\(key),")).firstMatch
    }

    private func open(_ destination: String) {
        XCTAssertTrue(app.navigationBars["Projects"].waitForExistence(timeout: 5))
        app.staticTexts["Mobile App"].firstMatch.tap()
        XCTAssertTrue(app.navigationBars["Mobile App"].waitForExistence(timeout: 5))
        app.staticTexts[destination].firstMatch.tap()
        XCTAssertTrue(app.navigationBars[destination].waitForExistence(timeout: 5))
    }

    func testBacklogContextMenu() {
        open("Backlog")
        row("MOB-4").press(forDuration: 1.2)
        XCTAssertTrue(app.buttons["Move to Top"].waitForExistence(timeout: 3))
        hold("backlog-context-menu")
    }

    func testBacklogFilterMenu() {
        open("Backlog")
        app.navigationBars["Backlog"].buttons["Filter"].tap()
        XCTAssertTrue(app.buttons["Type"].waitForExistence(timeout: 3))
        hold("backlog-filter-menu")
    }

    func testBacklogSwipeActions() {
        open("Backlog")
        row("MOB-6").swipeRight()
        XCTAssertTrue(app.buttons["Start"].waitForExistence(timeout: 3))
        hold("backlog-swipe-leading")
    }

    func testBoardContextMenu() {
        open("Board")
        let card = app.cells.matching(NSPredicate(format: "label BEGINSWITH %@", "MOB-6,")).firstMatch
        XCTAssertTrue(card.waitForExistence(timeout: 3))
        card.press(forDuration: 1.2)
        XCTAssertTrue(app.buttons["Move to Top"].waitForExistence(timeout: 3))
        hold("board-context-menu")
    }

    func testBoardFilterMenu() {
        open("Board")
        app.navigationBars.buttons["Filter"].firstMatch.tap()
        XCTAssertTrue(app.buttons["Type"].waitForExistence(timeout: 3))
        hold("board-filter-menu")
    }

    func testPagesContextMenu() {
        open("Pages")
        let row = app.collectionViews.cells.matching(NSPredicate(format: "label == %@", "Architecture")).firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 3))
        row.press(forDuration: 1.2)
        XCTAssertTrue(app.buttons["Move…"].waitForExistence(timeout: 3))
        hold("pages-context-menu")
    }
}
