import Foundation

/// Rank arithmetic for `Issue.rank`, `Project.sortIndex` and `Page.sortIndex` (§2.8).
enum Rank {
    static let step: Double = 1024
    static let minimumGap: Double = 1e-9

    /// The value for an item inserted between `previous` and `next` in the list as displayed.
    /// Top: `first − 1024`. Bottom: `last + 1024`. Empty list: `0`.
    static func between(_ previous: Double?, _ next: Double?) -> Double {
        switch (previous, next) {
        case (nil, nil): return 0
        case let (previous?, nil): return previous + step
        case let (nil, next?): return next - step
        case let (previous?, next?): return (previous + next) / 2
        }
    }

    /// `max + 1024`, or `0` when there is nothing yet (new issues, Move to Bottom, new projects).
    static func after(_ values: [Double]) -> Double {
        values.max().map { $0 + step } ?? 0
    }

    /// `min − 1024`, or `0` when there is nothing yet (Move to Top).
    static func before(_ values: [Double]) -> Double {
        values.min().map { $0 - step } ?? 0
    }

    /// Values for `count` items inserted together between `previous` and `next`, keeping their
    /// order: evenly spaced in the gap, or 1024 apart above the top or below the bottom.
    /// `nil` when a gap would fall below `1e-9`, so the caller renumbers the list.
    static func values(inserting count: Int, between previous: Double?, and next: Double?) -> [Double]? {
        guard count > 0 else { return [] }
        let values: [Double]
        switch (previous, next) {
        case (nil, nil):
            values = (0..<count).map { Double($0) * step }
        case let (previous?, nil):
            values = (1...count).map { previous + Double($0) * step }
        case let (nil, next?):
            values = (1...count).reversed().map { next - Double($0) * step }
        case let (previous?, next?):
            let gap = (next - previous) / Double(count + 1)
            values = (1...count).map { previous + Double($0) * gap }
        }
        let bounds = [previous] + values.map { Optional($0) } + [next]
        let edges = bounds.compactMap { $0 }
        for (a, b) in zip(edges, edges.dropFirst()) where b - a < minimumGap {
            return nil
        }
        return values
    }

    /// Renumbered values, `index × 1024`, keeping the order.
    static func rebalanced(count: Int) -> [Double] {
        (0..<count).map { Double($0) * step }
    }

    /// Places `movedID` at its index in `orderedIDs` (the destination list as displayed, after
    /// the move) and returns the values to write. Usually only the moved item changes. If the
    /// gap to a neighbour falls below `1e-9`, every item is renumbered in one write.
    static func place(_ movedID: UUID, in orderedIDs: [UUID], values: [UUID: Double]) -> [UUID: Double] {
        guard let index = orderedIDs.firstIndex(of: movedID) else { return [:] }
        let previous = index > 0 ? values[orderedIDs[index - 1]] : nil
        let next = index + 1 < orderedIDs.count ? values[orderedIDs[index + 1]] : nil
        let value = between(previous, next)
        let gapTooSmall = [previous, next].compactMap { $0 }.contains { abs($0 - value) < minimumGap }
        if gapTooSmall {
            return Dictionary(uniqueKeysWithValues: zip(orderedIDs, rebalanced(count: orderedIDs.count)))
        }
        return [movedID: value]
    }
}
