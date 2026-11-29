import XCTest

/// M6 (§6 row 23): the app-wide shortcuts of §4.2, enabled and disabled per screen. The HUD itself
/// needs a held ⌘ on a hardware keyboard, which these simulators can't provide; each command the
/// HUD would list is exercised here instead. iPhone only: XCUITest drops ⌘ on the iPad simulator.
/// Esc and ⌘↩ (row 25) can't be sent at all: XCUITest's presses never reach the app (NOTES.md).
final class KeyCommandUITests: XCTestCase {
    private var app: XCUIApplication!

    override func setUpWithError() throws {
        continueAfterFailure = false
        try XCTSkipIf(UIDevice.current.userInterfaceIdiom == .pad, "XCUITest drops ⌘ on the iPad simulator; see NOTES.md")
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

    private func press(_ key: String, _ modifiers: XCUIElement.KeyModifierFlags = .command) {
        app.typeKey(key, modifierFlags: modifiers)
    }


    func testSettingsRecentAndNewProject() {
        launch()
        waitFor(app.navigationBars["Projects"])
        press(",")
        waitFor(app.navigationBars["Settings"])
        app.navigationBars["Settings"].buttons["Done"].tap()
        XCTAssertTrue(app.navigationBars["Settings"].waitForNonExistence(timeout: 3))
        press("r", [.shift, .command])
        waitFor(app.navigationBars["Recent"])
        press("n", [.control, .command])
        waitFor(app.navigationBars["New Project"])
    }

    /// ⌘0–⌘3 pop to Project Home, then push; ⌘[ goes back.
    func testProjectSectionsAndBack() {
        launch(route: "project=MOB")
        waitFor(app.navigationBars["Mobile App"])
        press("1")
        waitFor(app.navigationBars["Board"])
        press("2")
        waitFor(app.navigationBars["Backlog"])
        press("[")
        waitFor(app.navigationBars["Mobile App"])
        press("3")
        waitFor(app.navigationBars["Pages"])
        press("0")
        waitFor(app.navigationBars["Mobile App"])
        XCTAssertFalse(app.navigationBars["Pages"].exists)
    }

    /// Outside a project, ⌘N asks for one (§4.11) and remembers it for next time.
    func testNewIssueOutsideAProjectAsksForAProject() {
        launch(route: "recent")
        waitFor(app.navigationBars["Recent"])
        press("n")
        waitFor(app.navigationBars["New Issue"])
        let projectRow = app.cells.containing(.staticText, identifier: "Project").firstMatch
        waitFor(projectRow)
        XCTAssertTrue(projectRow.staticTexts["Mobile App"].exists, "defaults to the first project")
        projectRow.tap()
        app.buttons["Website Relaunch"].firstMatch.tap()
        waitFor(projectRow.staticTexts["Website Relaunch"])
        app.textFields["Title"].tap()
        app.textFields["Title"].typeText("Keyboard shortcut issue")
        app.navigationBars["New Issue"].buttons["Add"].tap()
        XCTAssertTrue(app.navigationBars["New Issue"].waitForNonExistence(timeout: 3))

        press("f")
        let field = app.searchFields["Issues and Pages"]
        waitFor(field)
        field.typeText("Keyboard shortcut issue")
        waitFor(app.cells.matching(NSPredicate(format: "label BEGINSWITH %@", "WEB-")).firstMatch)

        app.buttons["Recent"].firstMatch.tap()
        press("n")
        waitFor(app.navigationBars["New Issue"])
        XCTAssertTrue(app.cells.containing(.staticText, identifier: "Project").firstMatch.staticTexts["Website Relaunch"].exists,
                      "the last project used is the default")
    }

    /// In a project ⌘N needs no Project row; in page edit mode Back and ⌘0–⌘3 are off.
    func testCommandsFollowTheScreen() {
        launch(route: "project=MOB,push=pages,page=Offline Maps,edit-page")
        waitFor(app.navigationBars["Offline Maps"].buttons["Done"])
        press("[")
        press("0")
        RunLoop.current.run(until: Date().addingTimeInterval(1))
        XCTAssertTrue(app.navigationBars["Offline Maps"].buttons["Done"].exists, "still editing the page")
        app.navigationBars["Offline Maps"].buttons["Cancel"].tap()
        waitFor(app.navigationBars["Offline Maps"].buttons["Edit"])
        press("[")
        waitFor(app.navigationBars["Pages"])
        press("n")
        waitFor(app.navigationBars["New Issue"])
        XCTAssertFalse(app.cells.containing(.staticText, identifier: "Project").firstMatch.exists)
    }
}
