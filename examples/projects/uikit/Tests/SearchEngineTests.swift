import XCTest
@testable import Projects

/// §4.16 matching and ranking against the seed data.
@MainActor
final class SearchEngineTests: XCTestCase {
    private var now: Date {
        Calendar.current.date(from: DateComponents(year: 2026, month: 11, day: 29, hour: 10))!
    }

    private var store: Store!

    override func setUp() {
        store = Store(document: SeedData.document(now: now))
    }

    private func issueKeys(_ results: SearchEngine.Results) -> [String] {
        results.issues.compactMap { store.issue($0.id) }.map { store.key(for: $0) }
    }

    private func pageTitles(_ results: SearchEngine.Results) -> [String] {
        results.pages.compactMap { store.page($0.id)?.title }
    }

    func testOfflineFindsTitlesFirstThenBodies() {
        let results = SearchEngine.search("offline", in: store)
        XCTAssertEqual(issueKeys(results), ["MOB-4", "MOB-8"])
        XCTAssertEqual(results.issues.map(\.tier), [.titlePrefix, .body])
        XCTAssertEqual(pageTitles(results), ["Offline Maps", "Release Plan"])
        XCTAssertNil(results.issues[0].snippet, "title matches show the normal secondary text")
        let snippet = try? XCTUnwrap(results.issues[1].snippet)
        XCTAssertTrue(snippet?.contains("offline") ?? false)
        XCTAssertTrue(snippet?.hasPrefix("…") ?? false)
        XCTAssertLessThan(snippet?.count ?? 100, 60, "about 40 characters of context")
    }

    func testEveryWordMustAppear() {
        XCTAssertEqual(issueKeys(SearchEngine.search("offline elevation", in: store)), ["MOB-8"])
        XCTAssertTrue(SearchEngine.search("offline nonsense", in: store).isEmpty)
        XCTAssertEqual(issueKeys(SearchEngine.search("voiceover KM", in: store)), ["MOB-5"])
    }

    func testMatchingIgnoresCaseAndDiacritics() {
        store.createPage(in: store.activeProjects[0].id, parentID: nil, title: "Café Stops", undoManager: nil, now: now)
        XCTAssertEqual(pageTitles(SearchEngine.search("cafe", in: store)), ["Café Stops"])
        XCTAssertEqual(pageTitles(SearchEngine.search("CAFÉ stops", in: store)), ["Café Stops"])
    }

    func testExactKeyIsGoToAndRanksFirst() {
        let results = SearchEngine.search("mob-4", in: store)
        XCTAssertEqual(results.goTo.flatMap(store.issue).map { store.key(for: $0) }, "MOB-4")
        XCTAssertEqual(issueKeys(results).first, "MOB-4")
        XCTAssertEqual(results.issues.first?.tier, .exactKey)
        XCTAssertEqual(Set(pageTitles(results)), ["Offline Maps", "Release Plan"], "pages mentioning MOB-4 in their body")
        XCTAssertNil(SearchEngine.search("mob-99", in: store).goTo)
    }

    func testLabelMatchesRankAboveBodiesAndTiesGoToTheMostRecent() {
        let results = SearchEngine.search("accessibility", in: store)
        XCTAssertEqual(issueKeys(results), ["MOB-5", "MOB-8", "MOB-7"], "label tier, then updatedAt descending")
        XCTAssertTrue(results.issues.allSatisfy { $0.tier == .label })
        XCTAssertEqual(Set(pageTitles(results)), ["Release Plan", "Weekly Sync"])
    }

    func testTitleContainsRanksBelowTitlePrefix() {
        let results = SearchEngine.search("trail", in: store)
        let tiers = Dictionary(uniqueKeysWithValues: results.issues.compactMap { hit in
            store.issue(hit.id).map { (store.key(for: $0), hit.tier) }
        })
        XCTAssertEqual(tiers["MOB-1"], .titlePrefix)
        XCTAssertEqual(tiers["MOB-7"], .titleContains)
        XCTAssertEqual(issueKeys(results).first, "MOB-1")
    }

    func testArchivedProjectsAreLeftOut() {
        store.archiveProject(store.activeProjects[0].id, undoManager: nil)
        let results = SearchEngine.search("offline", in: store)
        XCTAssertTrue(results.issues.isEmpty)
        XCTAssertTrue(results.pages.isEmpty)
    }

    func testHighlightBoldsEveryOccurrence() {
        let font = UIFont.preferredFont(forTextStyle: .body)
        let text = SearchEngine.highlighted("Offline maps work offline", words: ["offline"], font: font)
        var boldRuns = 0
        text.enumerateAttribute(.font, in: NSRange(location: 0, length: text.length)) { value, _, _ in
            if (value as? UIFont)?.fontDescriptor.symbolicTraits.contains(.traitBold) == true { boldRuns += 1 }
        }
        XCTAssertEqual(boldRuns, 2)
    }

    func testRecentSearchesDeduplicateAndCapAtEight() {
        RecentSearches.clear()
        for query in ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "TWO"] {
            RecentSearches.add(query)
        }
        XCTAssertEqual(RecentSearches.all.count, 8)
        XCTAssertEqual(RecentSearches.all.first, "TWO")
        XCTAssertEqual(RecentSearches.all.filter { $0.lowercased() == "two" }.count, 1)
        RecentSearches.clear()
    }
}
