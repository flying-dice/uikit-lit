import XCTest
@testable import Projects

/// The edit menu's Insert Issue Link ▸ (§4.11, §6 row 41).
@MainActor
final class InsertIssueLinkMenuTests: XCTestCase {
    func testListsRecentlyViewedIssuesFirstThenRecentlyUpdated() {
        let store = Store(document: SeedData.document(now: Date()))
        let textView = UITextView()
        let menu = InsertIssueLinkMenu.menu(for: textView, range: NSRange(location: 0, length: 0), store: store)
        XCTAssertEqual(menu.title, "Insert Issue Link")
        let titles = menu.children.compactMap { ($0 as? UIAction)?.title }
        XCTAssertEqual(titles.count, 8, "at most eight issues")
        XCTAssertEqual(Set(titles).count, titles.count, "no duplicates")

        let recent = store.recentItems().filter { $0.kind == .issue }.compactMap { store.issue($0.id) }.map { store.key(for: $0) }
        XCTAssertFalse(recent.isEmpty, "the seed has viewed issues")
        XCTAssertEqual(Array(titles.prefix(recent.count)), Array(recent.prefix(8)))
        XCTAssertTrue(titles.allSatisfy { $0.range(of: #"^[A-Z0-9]+-\d+$"#, options: .regularExpression) != nil })
    }

    func testSubtitleIsTheIssueTitle() {
        let store = Store(document: SeedData.document(now: Date()))
        let menu = InsertIssueLinkMenu.menu(for: UITextView(), range: NSRange(location: 0, length: 0), store: store)
        guard let first = menu.children.first as? UIAction,
              let issue = store.document.issues.first(where: { store.key(for: $0) == first.title }) else {
            return XCTFail("no issue for the first entry")
        }
        XCTAssertEqual(first.subtitle, issue.title)
    }
}
