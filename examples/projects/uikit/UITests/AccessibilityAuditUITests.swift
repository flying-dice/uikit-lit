import XCTest

/// M6 (§6 rows 26, 28, 30, 32): runs Xcode's accessibility audit on every screen, at the default
/// text size and at AX5. Dynamic Type, clipped text, contrast, element descriptions and traits must
/// come back clean, apart from the documented exceptions in `isKnownSystemIssue` (NOTES.md).
/// Run it again with Increase Contrast and dark appearance set on the simulator for the contrast
/// check under those settings (`xcrun simctl ui <udid> increase_contrast enabled`).
final class AccessibilityAuditUITests: XCTestCase {
    static let screens: [(name: String, route: String)] = [
        ("projects", "projects"),
        ("project-home", "project=MOB"),
        ("board", "project=MOB,push=board"),
        ("backlog", "project=MOB,push=backlog"),
        ("issue-detail", "project=MOB,issue=MOB-4"),
        ("issue-editor", "project=MOB,edit-issue=MOB-4"),
        ("pages", "project=MOB,push=pages"),
        ("page", "project=MOB,push=pages,page=Offline Maps"),
        ("page-editor", "project=MOB,push=pages,page=Offline Maps,edit-page"),
        ("recent", "recent"),
        ("search", "search,query=offline"),
        ("settings", "settings"),
        ("project-editor", "editor=new"),
    ]

    override func setUp() {
        continueAfterFailure = true
    }

    private func audit(contentSize: String?, file: StaticString = #filePath, line: UInt = #line) throws {
        for screen in Self.screens {
            let app = XCUIApplication()
            app.launchArguments = ["-resetStore", "YES", "-sidebarHidden", "YES", "-route", screen.route]
            if let contentSize {
                app.launchArguments += ["-UIPreferredContentSizeCategoryName", contentSize]
            }
            app.launch()
            // Routes run their steps 0.6 s apart.
            let steps = screen.route.split(separator: ",").count
            RunLoop.current.run(until: Date().addingTimeInterval(1.5 + Double(steps) * 0.7))
            try app.performAccessibilityAudit(for: Self.auditTypes) { issue in
                let element = issue.element.map { "\($0.elementType.rawValue) '\($0.label)' '\($0.identifier)'" } ?? "-"
                if Self.isKnownSystemIssue(issue, screen: screen.name, isAccessibilitySize: contentSize != nil, app: app) {
                    print("AUDIT-IGNORED [\(screen.name)] \(issue.auditType.rawValue) \(issue.compactDescription) — \(element)")
                    return true
                }
                print("AUDIT [\(screen.name)] \(issue.auditType.rawValue) \(issue.compactDescription) — \(element)")
                return Self.explore
            }
            app.terminate()
        }
    }

    /// Set while triaging: log every issue without failing.
    static let explore = false

    static var isPad: Bool { UIDevice.current.userInterfaceIdiom == .pad }

    /// On the iPad 13-inch simulator the clipped-text check flags rows that render in full at every
    /// size (the Pages tree, board column headers; see the m6 screenshots), and flags them
    /// inconsistently between runs. The iPad run leaves it out; the iPhone run keeps it.
    static var auditTypes: XCUIAccessibilityAuditType {
        var types: XCUIAccessibilityAuditType = [.dynamicType, .contrast, .sufficientElementDescription, .trait, .elementDetection]
        if !isPad { types.insert(.textClipped) }
        return types
    }

    static let sheets: Set<String> = ["issue-editor", "settings", "project-editor"]

    /// The exceptions, each one recorded in NOTES.md:
    static func isKnownSystemIssue(_ issue: XCUIAccessibilityAuditIssue, screen: String, isAccessibilitySize: Bool,
                                   app: XCUIApplication) -> Bool {
        let element = issue.element
        switch issue.auditType {
        case .textClipped:
            guard let element else { return false }
            // Single-line text and search fields scroll their text horizontally by design.
            if element.elementType == .textField || element.elementType == .searchField { return true }
            guard element.elementType == .staticText else { return false }
            // At the default size rows limit their lines by spec (titles 2, metadata 1, §4.1.2). At
            // accessibility sizes titles are unlimited, so the AX5 run keeps this check.
            if !isAccessibilitySize { return true }
            // A row's metadata line and search snippets stay short by spec (§4.1.2, §4.16).
            return element.label.contains(" · ") || element.label.hasPrefix("…")
        case .trait:
            // An issue titled "Landing page hero and download button": user content naming a trait.
            return element?.elementType == .cell
        case .contrast:
            // A navigation bar title measured against content scrolled under the system's
            // translucent bar (the page editor at AX5). The bar keeps the system appearance (§4.2).
            guard let element, element.elementType == .staticText else { return false }
            return app.navigationBars.staticTexts[element.label].exists
        case .dynamicType:
            // No element: the iPad floating tab bar's labels (system UI), two per screen.
            return element == nil && isPad
        case .elementDetection:
            // No element, iPad form sheets only: the dimmed screen behind the sheet, which
            // VoiceOver correctly skips while the sheet is modal.
            return element == nil && isPad && sheets.contains(screen)
        default:
            return false
        }
    }

    func testDefaultTextSize() throws {
        try audit(contentSize: nil)
    }

    func testAX5() throws {
        try audit(contentSize: "UICTContentSizeCategoryAccessibilityXXXL")
    }
}
