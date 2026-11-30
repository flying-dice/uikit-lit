import XCTest

/// Drives the app through the parity screenshot states (`examples/projects/parity/uikit/manifest.json`), one
/// launch per state, and holds each one on screen while the host captures it with `xcrun simctl io screenshot`.
///
/// Runs only from `examples/projects/parity/uikit/capture.py`, which passes (through `TEST_RUNNER_` variables):
/// - `PARITY_STATES`: a JSON file with the states for this device, each `{id, route, sidebar, wait, actions}`.
/// - `PARITY_ARGUMENTS`: launch arguments every state gets (a JSON array): the pinned clock, time zone and locale.
/// - `PARITY_SYNC_DIR`: the test writes `<id>.ready` (its content is a capture delay in seconds) and waits for
///   `<id>.done`; when a state can't be reached it writes `<id>.failed` with the reason instead. Before `.ready`
///   it writes `<id>.json`: the frames of the visible elements, for the 1 pt anchor comparison with the web build.
///
/// Actions are a small vocabulary over XCUITest: `tap`, `press` (long press), `swipe`, `type`, `wait`, and
/// `dragHold` (lift, drag, and hold over the target while the host captures).
final class ParityCaptureUITests: XCTestCase {
    struct State: Decodable {
        let id: String
        let route: String?
        let sidebar: Bool?
        let wait: Double?
        let actions: [Action]?
    }

    struct Action: Decodable {
        let kind: String
        let element: Locator?
        let target: Locator?
        let duration: Double?
        let direction: String?
        let text: String?
        let seconds: Double?
        let offset: [Double]?
    }

    struct Locator: Decodable {
        let type: String?
        let label: String
        let match: String?
        let bar: Bool?
        let index: Int?
    }

    struct Failure: Error {
        let reason: String
    }

    private var syncDirectory: URL!

    func testCaptureStates() throws {
        let environment = ProcessInfo.processInfo.environment
        guard let statesPath = environment["PARITY_STATES"], let syncPath = environment["PARITY_SYNC_DIR"] else {
            throw XCTSkip("parity states run only from examples/projects/parity/uikit/capture.py")
        }
        syncDirectory = URL(fileURLWithPath: syncPath)
        let states = try JSONDecoder().decode([State].self, from: Data(contentsOf: URL(fileURLWithPath: statesPath)))
        let fixedArguments = try environment["PARITY_ARGUMENTS"].map { try JSONDecoder().decode([String].self, from: Data($0.utf8)) } ?? []
        for state in states {
            let app = XCUIApplication()
            app.launchArguments = ["-resetStore", "YES", "-sidebarHidden", state.sidebar == true ? "NO" : "YES"] + fixedArguments
            if let route = state.route, !route.isEmpty {
                app.launchArguments += ["-route", route]
            }
            app.launch()
            // Route steps run 0.6 s apart, after 0.8 s.
            let steps = Double(state.route?.split(separator: ",").count ?? 0)
            settle(state.wait ?? (1.6 + steps * 0.6))
            do {
                var captureDelay = 0.0
                for action in state.actions ?? [] {
                    captureDelay = try perform(action, in: app, stateID: state.id)
                }
                if captureDelay == 0 {
                    settle(1.2)
                    exportFrames(of: app, stateID: state.id)
                    signal(state.id, "ready", contents: "0")
                }
                waitForHost(state.id)
            } catch let failure as Failure {
                signal(state.id, "failed", contents: failure.reason)
            }
            app.terminate()
        }
    }

    // MARK: - Frames

    /// The element types the anchor comparison uses, by the names the JSON gives them.
    private static let exportedTypes: [XCUIElement.ElementType: String] = [
        .staticText: "staticText", .button: "button", .textField: "textField", .secureTextField: "secureTextField",
        .textView: "textView", .image: "image", .switch: "switch", .slider: "slider",
        .segmentedControl: "segmentedControl", .cell: "cell", .navigationBar: "navigationBar", .tabBar: "tabBar",
        .searchField: "searchField",
    ]

    /// Writes `<id>.json`: every visible element of the exported types, in hierarchy order, with its frame in
    /// points in screen coordinates. One accessibility snapshot of the app, walked in memory. The status bar
    /// belongs to SpringBoard, not the app; any status bar element in the snapshot is skipped with its subtree.
    private func exportFrames(of app: XCUIApplication, stateID: String, note: String? = nil) {
        let started = Date()
        guard let root = try? app.snapshot() else {
            signal(stateID, "json", contents: #"{"error": "snapshot failed"}"#)
            return
        }
        let screen = root.frame
        var elements: [[String: Any]] = []
        func visit(_ node: XCUIElementSnapshot) {
            if node.elementType == .statusBar { return }
            if let type = Self.exportedTypes[node.elementType] {
                let frame = node.frame
                if frame.width > 0, frame.height > 0, frame.intersects(screen) {
                    elements.append([
                        "type": type,
                        "label": node.label,
                        "identifier": node.identifier,
                        "value": Self.text(node.value) as Any,
                        "frame": [Self.round(frame.minX), Self.round(frame.minY), Self.round(frame.width), Self.round(frame.height)],
                    ])
                }
            }
            node.children.forEach(visit)
        }
        visit(root)
        var document: [String: Any] = [
            "id": stateID,
            "screen": ["width": Self.round(screen.width), "height": Self.round(screen.height)],
            "frameFormat": "[x, y, width, height] in points, screen coordinates",
            "snapshotSeconds": Self.round(Date().timeIntervalSince(started)),
            "elements": elements,
        ]
        if let note { document["note"] = note }
        if let data = try? JSONSerialization.data(withJSONObject: document, options: [.prettyPrinted, .sortedKeys]) {
            FileManager.default.createFile(atPath: syncDirectory.appendingPathComponent("\(stateID).json").path, contents: data)
        }
    }

    private static func round(_ value: CGFloat) -> Double {
        (Double(value) * 100).rounded() / 100
    }

    private static func text(_ value: Any?) -> String? {
        switch value {
        case let string as String: return string.isEmpty ? nil : string
        case let number as NSNumber: return number.stringValue
        case nil: return nil
        default: return String(describing: value!)
        }
    }

    private func settle(_ seconds: Double) {
        RunLoop.current.run(until: Date().addingTimeInterval(seconds))
    }

    private func signal(_ id: String, _ suffix: String, contents: String) {
        FileManager.default.createFile(atPath: syncDirectory.appendingPathComponent("\(id).\(suffix)").path,
                                       contents: Data(contents.utf8))
    }

    private func waitForHost(_ id: String) {
        let done = syncDirectory.appendingPathComponent("\(id).done").path
        let deadline = Date().addingTimeInterval(30)
        while !FileManager.default.fileExists(atPath: done) && Date() < deadline {
            settle(0.2)
        }
    }

    /// Returns the capture delay when the action itself signalled the host (`dragHold`), else 0.
    private func perform(_ action: Action, in app: XCUIApplication, stateID: String) throws -> Double {
        switch action.kind {
        case "tap":
            try element(action.element, in: app).tap()
        case "press":
            try element(action.element, in: app).press(forDuration: action.duration ?? 1.2)
        case "swipe":
            let target = try element(action.element, in: app)
            switch action.direction {
            case "left": target.swipeLeft()
            case "right": target.swipeRight()
            case "up": target.swipeUp()
            default: target.swipeDown()
            }
        case "type":
            app.typeText(action.text ?? "")
        case "wait":
            settle(action.seconds ?? 1)
        case "dragHold":
            // The host captures `seconds` after the signal, while the lifted item hovers over the target.
            let source = try element(action.element, in: app)
            let destination = try element(action.target, in: app)
            let offset = action.offset ?? [0.5, 0.5]
            let hold = action.seconds ?? 2.5
            // The test thread is blocked while the gesture holds, so the frames come from just before the lift.
            exportFrames(of: app, stateID: stateID, note: "Frames from before the drag: XCUITest can't take a snapshot "
                + "while a gesture is held, so the lifted item isn't in them.")
            signal(stateID, "ready", contents: String((action.duration ?? 1.2) + 1.0 + hold * 0.5))
            source.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
                .press(forDuration: action.duration ?? 1.2,
                       thenDragTo: destination.coordinate(withNormalizedOffset: CGVector(dx: offset[0], dy: offset[1])),
                       withVelocity: .slow, thenHoldForDuration: hold)
            return 1
        default:
            throw Failure(reason: "unknown action \(action.kind)")
        }
        return 0
    }

    private func element(_ locator: Locator?, in app: XCUIApplication) throws -> XCUIElement {
        guard let locator else { throw Failure(reason: "action without an element") }
        let types: [String: XCUIElement.ElementType] = [
            "button": .button, "cell": .cell, "staticText": .staticText, "textField": .textField,
            "textView": .textView, "switch": .switch, "searchField": .searchField, "link": .link,
            "segment": .button, "datePicker": .datePicker, "any": .any,
        ]
        let type = types[locator.type ?? "any"] ?? .any
        let scope: XCUIElement = locator.bar == true ? app.navigationBars.firstMatch : app
        let format: String
        switch locator.match {
        case "prefix": format = "label BEGINSWITH %@"
        case "contains": format = "label CONTAINS %@"
        default: format = "label == %@ OR identifier == %@"
        }
        let predicate = locator.match == nil || locator.match == "exact"
            ? NSPredicate(format: format, locator.label, locator.label)
            : NSPredicate(format: format, locator.label)
        let query = scope.descendants(matching: type).matching(predicate)
        let found = locator.index.map { query.element(boundBy: $0) } ?? query.firstMatch
        if found.waitForExistence(timeout: 3) && found.isHittable { return found }
        // At accessibility sizes the target can sit below the fold: scroll the screen's list or text and look again.
        for _ in 0..<8 where !(found.exists && found.isHittable) {
            scrollDown(in: app)
        }
        // Acting on an element that isn't on screen fails the whole test, so that's a recorded miss instead.
        guard found.exists && found.isHittable else {
            throw Failure(reason: "no \(locator.type ?? "element") '\(locator.label)' on screen")
        }
        return found
    }

    /// Drags up along the leading edge of the list (the inset margin), so the drag never starts on a row's button
    /// or pop-up menu. The frontmost list wins: a form sheet's, not the screen's behind it.
    private func scrollDown(in app: XCUIApplication) {
        let lists = app.collectionViews.allElementsBoundByIndex.filter { $0.isHittable }
        let scroller = lists.last ?? [app.textViews.firstMatch, app.scrollViews.firstMatch].first { $0.exists } ?? app
        let start = scroller.coordinate(withNormalizedOffset: CGVector(dx: 0.03, dy: 0.7))
        start.press(forDuration: 0.05, thenDragTo: scroller.coordinate(withNormalizedOffset: CGVector(dx: 0.03, dy: 0.35)))
        settle(0.5)
    }
}
