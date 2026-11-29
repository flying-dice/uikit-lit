import XCTest

/// M5 acceptance: every §4.16 state is reachable — "Search Projects", Recent Searches, Go To,
/// Issues / Pages sections with scopes, the "Show All" cap and "No Results".
final class SearchUITests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() {
        continueAfterFailure = false
    }

    private func launch(route: String? = nil) {
        app = XCUIApplication()
        app.launchArguments = ["-resetStore", "YES", "-sidebarHidden", "YES"]
        if let route { app.launchArguments += ["-route", route] }
        app.launch()
    }

    private func waitFor(_ element: XCUIElement, timeout: TimeInterval = 5, file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(element.waitForExistence(timeout: timeout), "missing \(element)", file: file, line: line)
    }

    private var field: XCUIElement { app.searchFields["Issues and Pages"] }

    /// Selecting the tab with an empty query activates the field.
    private func openSearch() {
        waitFor(app.navigationBars["Projects"])
        app.buttons["Search"].firstMatch.tap()
        waitFor(field)
        let deadline = Date().addingTimeInterval(3)
        while !(field.value(forKey: "hasKeyboardFocus") as? Bool ?? false) && Date() < deadline {
            RunLoop.current.run(until: Date().addingTimeInterval(0.2))
        }
    }

    private func type(_ text: String) {
        if !(field.value(forKey: "hasKeyboardFocus") as? Bool ?? false) { field.tap() }
        field.typeText(text)
    }

    private func clearField() {
        let clear = field.buttons["Clear text"]
        if clear.exists { clear.tap() }
    }

    func testEmptyStateWithNoQueryAndNoRecents() {
        launch()
        openSearch()
        waitFor(app.staticTexts["Search Projects"])
        XCTAssertTrue(app.staticTexts["Find issues and pages across all your projects."].exists)
    }

    func testResultsSectionsAndScopes() {
        launch()
        openSearch()
        type("offline")
        waitFor(app.staticTexts["Issues (2)"])
        XCTAssertTrue(app.staticTexts["Pages (2)"].exists)
        // A description match shows a snippet with context.
        let snippetRow = app.cells.matching(NSPredicate(format: "label BEGINSWITH %@", "MOB-8,")).firstMatch
        waitFor(snippetRow)
        app.buttons["Issues"].firstMatch.tap()
        waitFor(app.staticTexts["Issues (2)"])
        XCTAssertTrue(app.staticTexts["Pages (2)"].waitForNonExistence(timeout: 2), "the Issues scope shows one section")
        app.buttons["Pages"].firstMatch.tap()
        waitFor(app.staticTexts["Pages (2)"])
        XCTAssertFalse(app.staticTexts["Issues (2)"].exists)
    }

    func testGoToOpensWithReturn() {
        launch()
        openSearch()
        type("mob-4")
        waitFor(app.staticTexts["Go To"])
        type("\n")
        waitFor(app.navigationBars["MOB-4"])
    }

    func testNoResults() {
        launch()
        openSearch()
        type("zzzz")
        waitFor(app.staticTexts["No Results for “zzzz”"])
    }

    func testRecentSearchesRunAgainAndClear() {
        launch()
        openSearch()
        type("offline\n")
        waitFor(app.staticTexts["Issues (2)"])
        clearField()
        waitFor(app.staticTexts["Recent Searches"])
        let recent = app.cells.matching(NSPredicate(format: "label == %@", "offline")).firstMatch
        waitFor(recent)
        recent.tap()
        waitFor(app.staticTexts["Issues (2)"])
        clearField()
        waitFor(app.staticTexts["Recent Searches"])
        app.staticTexts["Clear Recent Searches"].tap()
        waitFor(app.staticTexts["Search Projects"])
    }

    /// With the sample data restored twice there are 36 issues: All caps at 20 with a Show All row.
    func testShowAllSwitchesScope() {
        launch(route: "restore")
        openSearch()
        type("a")
        // The issues row: with the sample data twice, Pages (22) has a Show All row of its own.
        let showAll = app.cells.matching(NSPredicate(format: "label BEGINSWITH %@ AND label CONTAINS %@", "Show All", "Issues")).firstMatch
        waitFor(app.staticTexts["Issues (36)"])
        // It follows the first 20 issues. Scroll gently: a fast swipe can carry it under the sticky Pages header.
        for _ in 0..<12 where !showAll.isHittable {
            app.collectionViews.firstMatch.swipeUp(velocity: .slow)
        }
        for _ in 0..<4 where !showAll.isHittable {
            app.collectionViews.firstMatch.swipeDown(velocity: .slow)
        }
        waitFor(showAll)
        showAll.tap()
        XCTAssertTrue(app.buttons["Issues"].firstMatch.isSelected, "Show All switches to the Issues scope")
        XCTAssertFalse(app.cells.matching(NSPredicate(format: "label BEGINSWITH %@", "Show All")).firstMatch.exists)
    }
}
