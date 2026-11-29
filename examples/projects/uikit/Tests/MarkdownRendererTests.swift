import XCTest
@testable import Projects

/// The §4.14.4 table, row by row.
final class MarkdownRendererTests: XCTestCase {
    private let traits = UITraitCollection(preferredContentSizeCategory: .large)

    private func render(_ markdown: String, issues: Set<String> = []) -> NSAttributedString {
        MarkdownRenderer.render(markdown, traitCollection: traits) { issues.contains($0) }
    }

    private func attribute<T>(_ key: NSAttributedString.Key, of text: String, in string: NSAttributedString) -> T? {
        let range = (string.string as NSString).range(of: text)
        guard range.location != NSNotFound else { return nil }
        return string.attribute(key, at: range.location, effectiveRange: nil) as? T
    }

    private func font(of text: String, in string: NSAttributedString) -> UIFont? {
        attribute(.font, of: text, in: string)
    }

    private func paragraph(of text: String, in string: NSAttributedString) -> NSParagraphStyle? {
        attribute(.paragraphStyle, of: text, in: string)
    }

    private func hasTrait(_ trait: UIFontDescriptor.SymbolicTraits, _ text: String, in string: NSAttributedString) -> Bool {
        font(of: text, in: string)?.fontDescriptor.symbolicTraits.contains(trait) ?? false
    }

    // MARK: - Headings

    func testHeadingsUseTitleStylesAndHeadingLevels() {
        let result = render("# One\n## Two\n### Three\n#### Four")
        let title1 = UIFont.preferredFont(forTextStyle: .title1, compatibleWith: traits)
        let title3 = UIFont.preferredFont(forTextStyle: .title3, compatibleWith: traits)
        XCTAssertEqual(font(of: "One", in: result)?.pointSize, title1.pointSize)
        XCTAssertTrue(hasTrait(.traitBold, "One", in: result))
        XCTAssertTrue(hasTrait(.traitBold, "Two", in: result))
        XCTAssertEqual(font(of: "Three", in: result)?.pointSize, title3.pointSize)
        XCTAssertEqual(attribute(.accessibilityTextHeadingLevel, of: "One", in: result), 1)
        XCTAssertEqual(attribute(.accessibilityTextHeadingLevel, of: "Two", in: result), 2)
        XCTAssertEqual(attribute(.accessibilityTextHeadingLevel, of: "Four", in: result), 3, "deeper levels render as ###")
        XCTAssertEqual(paragraph(of: "Two", in: result)?.paragraphSpacingBefore, 14)
        XCTAssertEqual(paragraph(of: "Three", in: result)?.paragraphSpacingBefore, 10)
        XCTAssertFalse(result.string.contains("#"))
    }

    // MARK: - Paragraphs

    func testSingleNewlineIsALineBreakAndBlankLineAParagraph() {
        let result = render("First line\nsecond line\n\nNew paragraph")
        XCTAssertEqual(result.string, "First line\u{2028}second line\nNew paragraph")
        XCTAssertEqual(font(of: "First", in: result)?.pointSize, UIFont.preferredFont(forTextStyle: .body, compatibleWith: traits).pointSize)
    }

    // MARK: - Inline styles

    func testBoldItalicAndStrikethrough() {
        let result = render("A **bold** and *star* and _under_ and ~~gone~~ word, snake_case_name stays")
        XCTAssertTrue(hasTrait(.traitBold, "bold", in: result))
        XCTAssertTrue(hasTrait(.traitItalic, "star", in: result))
        XCTAssertTrue(hasTrait(.traitItalic, "under", in: result))
        XCTAssertEqual(attribute(.strikethroughStyle, of: "gone", in: result), NSUnderlineStyle.single.rawValue)
        XCTAssertTrue(result.string.contains("snake_case_name"), "underscores inside words aren't emphasis")
        XCTAssertFalse(result.string.contains("**"))
    }

    func testCodeSpanIsMonospacedOnAFill() {
        let result = render("Use `MeasurementFormatter` here")
        let codeFont = font(of: "MeasurementFormatter", in: result)
        XCTAssertTrue(codeFont?.fontDescriptor.symbolicTraits.contains(.traitMonoSpace) ?? false)
        XCTAssertEqual(attribute(.backgroundColor, of: "MeasurementFormatter", in: result), UIColor.tertiarySystemFill)
    }

    func testFencedCodeBlock() {
        let result = render("Before\n```\nlet a = 1\nlet b = 2\n```\nAfter")
        XCTAssertTrue(result.string.contains("let a = 1\u{2028}let b = 2"))
        XCTAssertEqual(attribute(.backgroundColor, of: "let b", in: result), UIColor.tertiarySystemFill)
        XCTAssertEqual(paragraph(of: "let a", in: result)?.headIndent, 12)
        XCTAssertEqual(paragraph(of: "let a", in: result)?.lineBreakMode, .byCharWrapping)
        XCTAssertTrue(font(of: "let a", in: result)?.fontDescriptor.symbolicTraits.contains(.traitMonoSpace) ?? false)
    }

    // MARK: - Lists

    func testListsUseMarkersWithAHangingIndent() {
        let result = render("- One\n  - Nested\n    - Deeper\n1. First\n2. Second")
        XCTAssertTrue(result.string.contains("•\tOne"))
        XCTAssertTrue(result.string.contains("1.\tFirst"))
        let top = paragraph(of: "One", in: result)!
        let nested = paragraph(of: "Nested", in: result)!
        let deeper = paragraph(of: "Deeper", in: result)!
        XCTAssertGreaterThan(top.headIndent, top.firstLineHeadIndent, "hanging indent")
        XCTAssertGreaterThan(nested.firstLineHeadIndent, top.firstLineHeadIndent)
        XCTAssertGreaterThan(deeper.firstLineHeadIndent, nested.firstLineHeadIndent)
        XCTAssertEqual(top.tabStops.first?.location, top.headIndent)
    }

    func testChecklistsUseSymbolAttachmentsWithLabels() {
        let result = render("- [ ] Reproduce on iPhone SE\n- [x] Use a background URLSession")
        var labels: [String] = []
        result.enumerateAttribute(.attachment, in: NSRange(location: 0, length: result.length)) { value, _, _ in
            if let attachment = value as? NSTextAttachment, let label = attachment.accessibilityLabel { labels.append(label) }
        }
        XCTAssertEqual(labels, ["Not done", "Done"])
        XCTAssertFalse(result.string.contains("[ ]"))
        XCTAssertFalse(result.string.contains("[x]"))
    }

    // MARK: - Quotes, links, rules

    func testQuoteIsItalicSecondaryAndIndented() {
        let result = render("> Keep the download UI out of onboarding.")
        XCTAssertTrue(hasTrait(.traitItalic, "Keep", in: result))
        XCTAssertEqual(attribute(.foregroundColor, of: "Keep", in: result), UIColor.secondaryLabel)
        XCTAssertEqual(paragraph(of: "Keep", in: result)?.headIndent, 16)
        XCTAssertFalse(result.string.hasPrefix(">"))
    }

    func testLinksAndBareURLs() {
        let result = render("See [the docs](https://example.com/docs) or https://apple.com.")
        XCTAssertEqual(attribute(.link, of: "the docs", in: result), URL(string: "https://example.com/docs"))
        XCTAssertEqual(attribute(.link, of: "https://apple.com", in: result), URL(string: "https://apple.com"))
        XCTAssertTrue(result.string.hasSuffix("https://apple.com."), "trailing punctuation stays text")
    }

    func testRuleIsACentredDotRow() {
        let result = render("Above\n\n---\n\nBelow")
        XCTAssertTrue(result.string.contains("· · ·"))
        XCTAssertEqual(paragraph(of: "· · ·", in: result)?.alignment, .center)
        XCTAssertEqual(attribute(.foregroundColor, of: "· · ·", in: result), UIColor.tertiaryLabel)
    }

    // MARK: - Issue keys

    func testIssueKeysLinkOnlyWhenTheIssueExists() {
        let result = render("Blocked by MOB-3, not by XYZ-9.", issues: ["MOB-3"])
        XCTAssertEqual(attribute(.link, of: "MOB-3", in: result), URL(string: "projects://issue/MOB-3"))
        XCTAssertNil(attribute(.link, of: "XYZ-9", in: result) as URL?)
    }

    func testIssueKeysInsideCodeAreNotLinks() {
        let result = render("`MOB-3` stays code", issues: ["MOB-3"])
        XCTAssertNil(attribute(.link, of: "MOB-3", in: result) as URL?)
    }

    // MARK: - Literal fallbacks and escapes

    func testImagesShowAltTextAsALinkAndTablesStayLiteral() {
        let result = render("![Trail map](https://example.com/map.png)\n\n| a | b |\n|---|---|")
        XCTAssertEqual(attribute(.link, of: "Trail map", in: result), URL(string: "https://example.com/map.png"))
        XCTAssertTrue(result.string.contains("| a | b |"))
    }

    func testBackslashEscapes() {
        let result = render("\\*not italic\\* and \\# and \\[x\\] and \\\\ and \\_ and \\-")
        XCTAssertEqual(result.string, "*not italic* and # and [x] and \\ and _ and -")
        XCTAssertFalse(hasTrait(.traitItalic, "not italic", in: result))
    }

    func testSeedPageRendersWithoutMarkup() {
        let body = """
        ## Goal
        Hikers can open a saved trail's map with no signal, so they can keep
        navigating when coverage drops.

        ## Approach
        - Download tiles per trail from the bundled style; MOB-4 tracks the work.
        - Cap storage at 500 MB; oldest trails are evicted first.

        ### Open questions
        - [ ] Pre-fetch neighbouring trails?
        - [x] Use a background URLSession

        > Keep the download UI out of onboarding.
        """
        let result = render(body, issues: ["MOB-4"])
        XCTAssertFalse(result.string.contains("##"))
        XCTAssertFalse(result.string.contains("- "))
        XCTAssertEqual(attribute(.link, of: "MOB-4", in: result), URL(string: "projects://issue/MOB-4"))
    }
}
