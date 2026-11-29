import UIKit

/// Search across issues and pages in active projects (§4.16): an in-memory scan, no index (§2.7).
///
/// - Every query word must appear (AND), compared case- and diacritic-insensitively with
///   `localizedStandardRange(of:)`.
/// - Issues search key, title, description and label names; pages search title and body.
/// - Relevance tiers: exact key › title prefix › title contains › label › description or body.
///   Ties go to the most recent `updatedAt`.
/// - A typed issue key (`mob-4`) that exists is offered as **Go To**.
@MainActor
enum SearchEngine {
    enum Scope: Int, CaseIterable {
        case all, issues, pages

        var title: String {
            switch self {
            case .all: return "All"
            case .issues: return "Issues"
            case .pages: return "Pages"
            }
        }
    }

    enum Tier: Int, Comparable {
        case exactKey, titlePrefix, titleContains, label, body

        static func < (lhs: Tier, rhs: Tier) -> Bool { lhs.rawValue < rhs.rawValue }
    }

    struct Hit: Hashable {
        var id: UUID
        var tier: Tier
        /// About 40 characters of context around the first match, when the match is in the
        /// description or body.
        var snippet: String?
    }

    struct Results {
        var words: [String] = []
        var goTo: UUID?
        var issues: [Hit] = []
        var pages: [Hit] = []

        var isEmpty: Bool { goTo == nil && issues.isEmpty && pages.isEmpty }
    }

    static func words(in query: String) -> [String] {
        query.split(whereSeparator: \.isWhitespace).map(String.init)
    }

    static func search(_ query: String, in store: Store) -> Results {
        let words = words(in: query)
        var results = Results(words: words)
        guard !words.isEmpty else { return results }
        let trimmed = query.trimmingCharacters(in: .whitespaces)
        if trimmed.range(of: "^[A-Za-z][A-Za-z0-9]{1,4}-[0-9]+$", options: .regularExpression) != nil {
            results.goTo = store.issue(withKey: trimmed)?.id
        }
        let active = Set(store.activeProjects.map(\.id))

        for issue in store.document.issues where active.contains(issue.projectId) {
            let key = store.key(for: issue)
            let labels = issue.labelIds.compactMap(store.label).map(\.name)
            let fields = [key, issue.title, issue.descriptionMarkdown] + labels
            guard words.allSatisfy({ word in fields.contains { $0.localizedStandardRange(of: word) != nil } }) else { continue }
            let tier: Tier
            if key.compare(trimmed, options: [.caseInsensitive]) == .orderedSame {
                tier = .exactKey
            } else if hasPrefix(issue.title, trimmed) {
                tier = .titlePrefix
            } else if words.allSatisfy({ issue.title.localizedStandardRange(of: $0) != nil }) {
                tier = .titleContains
            } else if words.contains(where: { word in labels.contains { $0.localizedStandardRange(of: word) != nil } }) {
                tier = .label
            } else {
                tier = .body
            }
            let snippet = tier == .body ? self.snippet(in: issue.descriptionMarkdown, matching: words) : nil
            results.issues.append(Hit(id: issue.id, tier: tier, snippet: snippet))
        }

        for page in store.document.pages where active.contains(page.projectId) {
            let fields = [page.title, page.bodyMarkdown]
            guard words.allSatisfy({ word in fields.contains { $0.localizedStandardRange(of: word) != nil } }) else { continue }
            let tier: Tier
            if hasPrefix(page.title, trimmed) {
                tier = .titlePrefix
            } else if words.allSatisfy({ page.title.localizedStandardRange(of: $0) != nil }) {
                tier = .titleContains
            } else {
                tier = .body
            }
            let snippet = tier == .body ? self.snippet(in: page.bodyMarkdown, matching: words) : nil
            results.pages.append(Hit(id: page.id, tier: tier, snippet: snippet))
        }

        results.issues.sort { a, b in
            a.tier != b.tier ? a.tier < b.tier : (store.issue(a.id)?.updatedAt ?? .distantPast) > (store.issue(b.id)?.updatedAt ?? .distantPast)
        }
        results.pages.sort { a, b in
            a.tier != b.tier ? a.tier < b.tier : (store.page(a.id)?.updatedAt ?? .distantPast) > (store.page(b.id)?.updatedAt ?? .distantPast)
        }
        return results
    }

    private static func hasPrefix(_ text: String, _ query: String) -> Bool {
        text.range(of: query, options: [.anchored, .caseInsensitive, .diacriticInsensitive]) != nil
    }

    /// "…download offline maps for…": about 40 characters around the first matching word, on one line.
    static func snippet(in text: String, matching words: [String], context: Int = 40) -> String? {
        let flat = text.components(separatedBy: .newlines).joined(separator: " ")
        guard let range = words.lazy.compactMap({ flat.localizedStandardRange(of: $0) }).first else { return nil }
        let half = max(0, (context - flat.distance(from: range.lowerBound, to: range.upperBound)) / 2)
        let start = flat.index(range.lowerBound, offsetBy: -half, limitedBy: flat.startIndex) ?? flat.startIndex
        let end = flat.index(range.upperBound, offsetBy: half, limitedBy: flat.endIndex) ?? flat.endIndex
        var snippet = String(flat[start..<end]).trimmingCharacters(in: .whitespaces)
        if start > flat.startIndex { snippet = "…" + snippet }
        if end < flat.endIndex { snippet += "…" }
        return snippet
    }

    /// `text` with every occurrence of the query words in bold (a font trait, not a colour, so it
    /// works with Increase Contrast).
    static func highlighted(_ text: String, words: [String], font: UIFont, color: UIColor = .label) -> NSAttributedString {
        let result = NSMutableAttributedString(string: text, attributes: [.font: font, .foregroundColor: color])
        let bold = UIFont(descriptor: font.fontDescriptor.withSymbolicTraits(.traitBold) ?? font.fontDescriptor, size: font.pointSize)
        for word in words where !word.isEmpty {
            var searchRange = text.startIndex..<text.endIndex
            while let range = text.range(of: word, options: [.caseInsensitive, .diacriticInsensitive], range: searchRange) {
                result.addAttribute(.font, value: bold, range: NSRange(range, in: text))
                searchRange = range.upperBound..<text.endIndex
            }
        }
        return result
    }
}
