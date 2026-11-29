import XCTest

/// M3 acceptance through the UI: a real drag between columns (iPad, side by side), the Status
/// menu route (iPhone, paging), the segmented title and opening a card.
final class BoardUITests: XCTestCase {
    private var app: XCUIApplication!
    private var isPad: Bool { UIDevice.current.userInterfaceIdiom == .pad }

    override func setUp() {
        continueAfterFailure = false
        app = XCUIApplication()
        app.launchArguments = ["-resetStore", "YES", "-sidebarHidden", "YES"]
        app.launch()
    }

    private func waitFor(_ element: XCUIElement, timeout: TimeInterval = 5, file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(element.waitForExistence(timeout: timeout), "missing \(element)", file: file, line: line)
    }

    private func card(_ key: String) -> XCUIElement {
        app.cells.matching(NSPredicate(format: "label BEGINSWITH %@", "\(key),")).firstMatch
    }

    private func openBoard() {
        waitFor(app.navigationBars["Projects"])
        app.staticTexts["Mobile App"].firstMatch.tap()
        waitFor(app.navigationBars["Mobile App"])
        app.staticTexts["Board"].firstMatch.tap()
        waitFor(card("MOB-6"))
    }

    private func waitForValue(of element: XCUIElement, toContain text: String, timeout: TimeInterval = 4) -> Bool {
        let deadline = Date().addingTimeInterval(timeout)
        while Date() < deadline {
            if (element.value as? String)?.contains(text) == true { return true }
            RunLoop.current.run(until: Date().addingTimeInterval(0.2))
        }
        return false
    }

    /// iPad: drag MOB-6 from To Do into the In Progress column, near the gap between MOB-4 and
    /// MOB-5. The card takes the column's status and a rank from where it lands, and the Backlog
    /// shows the same order as the column.
    func testDragBetweenColumns() throws {
        try XCTSkipUnless(isPad, "columns are side by side on iPad; iPhone pages (edge auto-paging is a cut line)")
        openBoard()
        let mob4 = card("MOB-4")
        let mob5 = card("MOB-5")
        waitFor(mob4)
        let start = card("MOB-6").coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        let gapY = (mob4.frame.maxY + mob5.frame.minY) / 2
        let target = app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: mob4.frame.midX, dy: gapY))
        start.press(forDuration: 1.0, thenDragTo: target, withVelocity: .slow, thenHoldForDuration: 0.8)
        XCTAssertTrue(waitForValue(of: card("MOB-6"), toContain: "In Progress"), "MOB-6 took the column's status")
        RunLoop.current.run(until: Date().addingTimeInterval(0.8))
        let columnOrder = ["MOB-4", "MOB-5", "MOB-6"].sorted { card($0).frame.minY < card($1).frame.minY }

        app.navigationBars.buttons["Mobile App"].firstMatch.tap()
        app.staticTexts["Backlog"].firstMatch.tap()
        waitFor(app.navigationBars["Backlog"])
        let backlogOrder = app.collectionViews.firstMatch.cells.allElementsBoundByIndex
            .map { $0.label.components(separatedBy: ",").first ?? "" }
            .filter { ["MOB-4", "MOB-5", "MOB-6"].contains($0) }
        XCTAssertEqual(backlogOrder, columnOrder, "the Backlog order reflects the board drop")
    }

    /// The menu route: Status ▸ In Progress keeps rank; in compact the board pages to the column.
    func testStatusMenuMovesTheCard() {
        openBoard()
        card("MOB-6").press(forDuration: 1.2)
        let status = app.collectionViews.buttons["Status"].firstMatch
        waitFor(status)
        status.tap()
        let inProgress = app.collectionViews.buttons["In Progress"].firstMatch
        waitFor(inProgress)
        inProgress.tap()
        XCTAssertTrue(waitForValue(of: card("MOB-6"), toContain: "In Progress"))
        if !isPad {
            XCTAssertEqual(app.segmentedControls.buttons["In Progress"].isSelected, true, "the board pages to the card's column")
        }
    }

    /// Compact: the segmented title pages to a column; tapping a card opens Issue Detail.
    func testSegmentsPageAndCardsOpen() throws {
        try XCTSkipIf(isPad, "the segmented title is compact only")
        openBoard()
        let segments = app.segmentedControls.firstMatch
        waitFor(segments)
        XCTAssertTrue(segments.buttons["To Do"].isSelected)
        segments.buttons["Done"].tap()
        let done = card("MOB-1")
        let deadline = Date().addingTimeInterval(3)
        while !done.isHittable && Date() < deadline { RunLoop.current.run(until: Date().addingTimeInterval(0.2)) }
        XCTAssertTrue(done.isHittable, "Done paged into view")
        done.tap()
        waitFor(app.navigationBars["MOB-1"])
    }
}
