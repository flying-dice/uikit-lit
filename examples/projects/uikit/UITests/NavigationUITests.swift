import XCTest

/// Taps through the §3 navigation paths that M1 delivers, on iPhone (tab bar) and iPad
/// (sidebar and floating tab bar). Each test starts from fresh sample data (`-resetStore YES`).
final class NavigationUITests: XCTestCase {
    private var app: XCUIApplication!
    private var isPad: Bool { UIDevice.current.userInterfaceIdiom == .pad }

    override func setUp() {
        continueAfterFailure = false
    }

    private func launch(sidebarHidden: Bool = true) {
        app = XCUIApplication()
        app.launchArguments = ["-resetStore", "YES", "-sidebarHidden", sidebarHidden ? "YES" : "NO"]
        app.launch()
    }

    private func waitFor(_ element: XCUIElement, timeout: TimeInterval = 5, file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(element.waitForExistence(timeout: timeout), "missing \(element)", file: file, line: line)
    }

    /// Swipes a row left until its trailing action shows (a swipe can land mid-animation).
    private func swipeOpen(_ row: XCUIElement, revealing action: String) {
        for _ in 0..<3 {
            row.swipeLeft()
            if app.buttons[action].firstMatch.waitForExistence(timeout: 1.5) { return }
        }
    }

    private func back(to title: String) {
        app.navigationBars.buttons[title].firstMatch.tap()
        waitFor(app.navigationBars[title])
    }

    /// Projects list → Project Home (back reads "Projects") → Board / Backlog / Pages and back.
    func testProjectHomeAndWorkRows() {
        launch()
        waitFor(app.navigationBars["Projects"])
        app.staticTexts["Mobile App"].firstMatch.tap()
        waitFor(app.navigationBars["Mobile App"])
        XCTAssertTrue(app.navigationBars["Mobile App"].buttons["Projects"].exists, "back button reads Projects")
        XCTAssertTrue(app.staticTexts["3 of 9 done · 1 due soon"].exists)

        for row in ["Board", "Backlog", "Pages"] {
            app.staticTexts[row].firstMatch.tap()
            waitFor(app.navigationBars[row])
            back(to: "Mobile App")
        }

        app.staticTexts["Offline Maps"].firstMatch.tap()
        waitFor(app.navigationBars["Offline Maps"])
        back(to: "Mobile App")
        back(to: "Projects")
    }

    /// Recent pushes issues and pages onto its own stack; opening an item moves it to the top.
    func testRecentPushesItems() {
        launch()
        app.buttons["Recent"].firstMatch.tap()
        waitFor(app.navigationBars["Recent"])
        XCTAssertTrue(app.staticTexts["TODAY"].exists || app.staticTexts["Today"].exists)
        app.staticTexts["Release Plan"].firstMatch.tap()
        waitFor(app.navigationBars["Release Plan"])
        back(to: "Recent")
        // Release Plan was viewed just now, so it joins Today.
        let releasePlan = app.staticTexts["Release Plan"].firstMatch
        let yesterday = app.staticTexts["YESTERDAY"]
        XCTAssertTrue(releasePlan.exists)
        XCTAssertFalse(yesterday.exists, "Release Plan left Yesterday")
    }

    /// Settings (sheet in compact and floating-bar modes) → People, Labels, Archived Projects.
    func testSettingsSheetAndPushedScreens() {
        launch()
        waitFor(app.navigationBars["Projects"])
        app.navigationBars["Projects"].buttons["More"].tap()
        let settings = app.buttons["Settings…"].firstMatch
        waitFor(settings)
        settings.tap()
        waitFor(app.navigationBars["Settings"])
        for (row, title) in [("People", "People"), ("Labels", "Labels"), ("Archived Projects", "Archived Projects")] {
            app.staticTexts[row].firstMatch.tap()
            waitFor(app.navigationBars[title])
            back(to: "Settings")
        }
        app.navigationBars["Settings"].buttons["Done"].tap()
        waitFor(app.navigationBars["Projects"])
    }

    /// Project Editor: the key follows the name, Add creates the project, Archive hides it,
    /// and Archived Projects deletes it permanently after a confirmation.
    func testCreateArchiveAndDeleteProject() {
        launch()
        waitFor(app.navigationBars["Projects"])
        app.navigationBars["Projects"].buttons["New Project"].tap()
        waitFor(app.navigationBars["New Project"])
        let add = app.navigationBars["New Project"].buttons["Add"]
        XCTAssertFalse(add.isEnabled, "Add is disabled until name and key are valid")
        let name = app.textFields["Name"]
        waitFor(name)
        name.tap()
        name.typeText("Garden Shed")
        XCTAssertEqual(app.textFields["KEY"].value as? String, "GS", "key is suggested from the name")
        XCTAssertTrue(add.isEnabled)
        add.tap()

        let row = app.staticTexts["Garden Shed"].firstMatch
        waitFor(row)
        swipeOpen(row, revealing: "Archive")
        app.buttons["Archive"].firstMatch.tap()
        XCTAssertTrue(row.waitForNonExistence(timeout: 3))

        app.navigationBars["Projects"].buttons["More"].tap()
        let archivedItem = app.buttons["Archived Projects"].firstMatch
        waitFor(archivedItem)
        archivedItem.tap()
        waitFor(app.navigationBars["Archived Projects"])
        let archived = app.staticTexts["Garden Shed"].firstMatch
        waitFor(archived)
        swipeOpen(archived, revealing: "Delete")
        app.buttons["Delete"].firstMatch.tap()
        let alert = app.alerts["Delete Garden Shed Permanently?"]
        waitFor(alert)
        alert.buttons["Delete"].tap()
        waitFor(app.staticTexts["No Archived Projects"])
    }

    /// iPad: choosing a project in the sidebar shows its Project Home. With the sidebar still
    /// showing, Project Home is the root (§3.3 A); in portrait the overlay sidebar closes after a
    /// selection, leaving the floating tab bar, and the Projects list is the root again (§3.3 B).
    func testSidebarSelectionKeepsTheStackConsistent() throws {
        try XCTSkipUnless(isPad, "iPad only")
        launch(sidebarHidden: false)
        app.staticTexts["Website Relaunch"].firstMatch.tap()
        let home = app.navigationBars["Website Relaunch"]
        waitFor(home)
        let sidebarShowing = app.staticTexts["New Project"].firstMatch.isHittable
        XCTAssertEqual(home.buttons["Projects"].exists, !sidebarShowing, "back button only without the sidebar")
        if !sidebarShowing {
            back(to: "Projects")
        }
    }

    /// iPad: Settings is a sidebar tab, shown without Done.
    func testSettingsIsASidebarTab() throws {
        try XCTSkipUnless(isPad, "iPad only")
        launch(sidebarHidden: false)
        app.staticTexts["Settings"].firstMatch.tap()
        waitFor(app.navigationBars["Settings"])
        XCTAssertFalse(app.navigationBars["Settings"].buttons["Done"].exists, "no Done in the sidebar tab")
    }
}
