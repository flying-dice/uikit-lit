import XCTest
@testable import Projects

final class RankTests: XCTestCase {
    func testBetweenNeighboursIsTheMidpoint() {
        XCTAssertEqual(Rank.between(1024, 2048), 1536)
    }

    func testTopBottomAndEmpty() {
        XCTAssertEqual(Rank.between(nil, 256), 256 - 1024)
        XCTAssertEqual(Rank.between(6144, nil), 6144 + 1024)
        XCTAssertEqual(Rank.between(nil, nil), 0)
    }

    func testAfterAndBefore() {
        XCTAssertEqual(Rank.after([256, 6144, 1024]), 7168)
        XCTAssertEqual(Rank.before([256, 6144, 1024]), -768)
        XCTAssertEqual(Rank.after([]), 0)
        XCTAssertEqual(Rank.before([]), 0)
    }

    func testPlaceChangesOnlyTheMovedItem() {
        let a = UUID(), b = UUID(), c = UUID()
        let values = [a: 1024.0, b: 2048.0, c: 3072.0]
        // c moved between a and b.
        XCTAssertEqual(Rank.place(c, in: [a, c, b], values: values), [c: 1536])
        // c moved to the top.
        XCTAssertEqual(Rank.place(c, in: [c, a, b], values: values), [c: 0])
    }

    func testPlaceRebalancesWhenTheGapIsTooSmall() {
        let a = UUID(), b = UUID(), c = UUID()
        let values = [a: 1.0, b: 1.0 + 1e-10, c: 5.0]
        let updates = Rank.place(c, in: [a, c, b], values: values)
        XCTAssertEqual(updates, [a: 0, c: 1024, b: 2048])
    }

    func testRebalancedKeepsOrder() {
        XCTAssertEqual(Rank.rebalanced(count: 3), [0, 1024, 2048])
    }
}
