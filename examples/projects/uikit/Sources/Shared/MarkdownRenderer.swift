import UIKit

/// The markdown subset (§4.14.4) rendered to an `NSAttributedString` for `UITextView`: a block
/// parser mapping markdown onto Dynamic Type text styles (custom code allowed by §1.6 #4). It is
/// not a view. Colours are dynamic, so appearance changes need no re-render.
///
/// | Markdown | Rendering |
/// |---|---|
/// | `#` / `##` / `###` (deeper renders as `###`) | `.title1` bold / `.title2` bold / `.title3` semibold, spacing before 20 / 14 / 10, heading level 1–3 |
/// | paragraphs | `.body`; a blank line separates paragraphs, a single newline is a line break |
/// | `**bold**`, `*italic*` / `_italic_`, `~~strike~~` | symbolic traits of the surrounding style, strikethrough |
/// | `` `code` `` | monospaced, scaled with `.body`, on `tertiarySystemFill` |
/// | fenced code | monospaced, `tertiarySystemFill`, 12 pt head indent, character wrapping |
/// | `-` / `*` / `1.` (2 spaces per level, 3 levels) | "•" or "1." markers with a hanging indent |
/// | `- [ ]` / `- [x]` | `square` / `checkmark.square.fill` attachments, "Not done" / "Done" |
/// | `> quote` | `.body` italic, `secondaryLabel`, 16 pt head indent |
/// | `[text](url)`, bare `https://…` | `.link` |
/// | `---` | a centred `· · ·` in `tertiaryLabel` |
/// | issue keys | `projects://issue/KEY-N`, only when `linksIssueKey` says the issue exists |
/// | images, tables, HTML, footnotes | literal text (an image's alt text links to it) |
/// | backslash escapes | before `*` `_` `` ` `` `#` `[` `]` `-` `\` |
enum MarkdownRenderer {
    static let issueLinkScheme = "projects"

    static func render(_ markdown: String, traitCollection: UITraitCollection,
                       linksIssueKey: @escaping (String) -> Bool = { _ in false }) -> NSAttributedString {
        var renderer = BlockRenderer(traits: traitCollection, linksIssueKey: linksIssueKey)
        return renderer.render(markdown)
    }

    /// `projects://issue/MOB-4`.
    static func issueURL(_ key: String) -> URL? { URL(string: "\(issueLinkScheme)://issue/\(key)") }

    /// `projects://page/<uuid>`.
    static func pageURL(_ id: UUID) -> URL? { URL(string: "\(issueLinkScheme)://page/\(id.uuidString)") }

    // MARK: - Blocks

    private struct BlockRenderer {
        let traits: UITraitCollection
        let linksIssueKey: (String) -> Bool
        private var output = NSMutableAttributedString()

        init(traits: UITraitCollection, linksIssueKey: @escaping (String) -> Bool) {
            self.traits = traits
            self.linksIssueKey = linksIssueKey
        }

        private var body: UIFont { .preferredFont(forTextStyle: .body, compatibleWith: traits) }

        mutating func render(_ markdown: String) -> NSAttributedString {
            let lines = markdown.replacingOccurrences(of: "\r\n", with: "\n").components(separatedBy: "\n")
            var paragraph: [String] = []
            var quote: [String] = []
            var index = 0

            func flushParagraph(_ renderer: inout BlockRenderer) {
                guard !paragraph.isEmpty else { return }
                renderer.appendParagraph(paragraph)
                paragraph = []
            }
            func flushQuote(_ renderer: inout BlockRenderer) {
                guard !quote.isEmpty else { return }
                renderer.appendQuote(quote)
                quote = []
            }

            while index < lines.count {
                let line = lines[index]
                let trimmed = line.trimmingCharacters(in: .whitespaces)
                if trimmed.hasPrefix("```") {
                    flushParagraph(&self); flushQuote(&self)
                    var code: [String] = []
                    index += 1
                    while index < lines.count, !lines[index].trimmingCharacters(in: .whitespaces).hasPrefix("```") {
                        code.append(lines[index])
                        index += 1
                    }
                    appendCodeBlock(code)
                } else if trimmed.isEmpty {
                    flushParagraph(&self); flushQuote(&self)
                } else if let heading = Self.heading(trimmed) {
                    flushParagraph(&self); flushQuote(&self)
                    appendHeading(level: heading.level, text: heading.text)
                } else if trimmed == "---" || trimmed == "***" || trimmed == "___" {
                    flushParagraph(&self); flushQuote(&self)
                    appendRule()
                } else if trimmed.hasPrefix(">") {
                    flushParagraph(&self)
                    quote.append(String(trimmed.dropFirst()).trimmingCharacters(in: .whitespaces))
                } else if let item = Self.listItem(line) {
                    flushParagraph(&self); flushQuote(&self)
                    appendListItem(item)
                } else {
                    flushQuote(&self)
                    paragraph.append(trimmed)
                }
                index += 1
            }
            flushParagraph(&self)
            flushQuote(&self)
            return output
        }

        private static func heading(_ line: String) -> (level: Int, text: String)? {
            let hashes = line.prefix { $0 == "#" }.count
            guard hashes > 0, line.dropFirst(hashes).first == " " else { return nil }
            return (min(hashes, 3), String(line.dropFirst(hashes)).trimmingCharacters(in: .whitespaces))
        }

        struct ListItem {
            var level: Int
            var marker: String
            var checked: Bool?
            var text: String
        }

        /// `- `, `* ` or `1. `, nested by two spaces per level (three levels).
        private static func listItem(_ line: String) -> ListItem? {
            let spaces = line.prefix { $0 == " " }.count
            let rest = line.dropFirst(spaces)
            var marker: String
            var text: Substring
            if rest.hasPrefix("- ") || rest.hasPrefix("* ") {
                marker = "•"
                text = rest.dropFirst(2)
            } else if let dot = rest.firstIndex(of: "."), rest[rest.startIndex..<dot].allSatisfy(\.isNumber),
                      rest.startIndex < dot, rest[rest.index(after: dot)...].hasPrefix(" ") {
                marker = String(rest[...dot])
                text = rest[rest.index(dot, offsetBy: 2)...]
            } else {
                return nil
            }
            var checked: Bool?
            if marker == "•" {
                if text.hasPrefix("[ ] ") { checked = false; text = text.dropFirst(4) }
                else if text.hasPrefix("[x] ") || text.hasPrefix("[X] ") { checked = true; text = text.dropFirst(4) }
            }
            if checked != nil { marker = "" }
            return ListItem(level: min(spaces / 2, 2), marker: marker, checked: checked, text: String(text))
        }

        // MARK: Appending

        private mutating func appendBlock(_ block: NSAttributedString) {
            if output.length > 0 { output.append(NSAttributedString(string: "\n")) }
            output.append(block)
        }

        private func style(spacingBefore: CGFloat = 0, spacing: CGFloat = 8) -> NSMutableParagraphStyle {
            let style = NSMutableParagraphStyle()
            style.paragraphSpacingBefore = spacingBefore
            style.paragraphSpacing = spacing
            return style
        }

        /// Lines of one paragraph keep a line break (U+2028) between them, so paragraph spacing
        /// applies only between paragraphs.
        private mutating func appendParagraph(_ lines: [String]) {
            let text = inline(lines.joined(separator: "\u{2028}"), font: body, color: .label)
            text.addAttribute(.paragraphStyle, value: style(), range: NSRange(location: 0, length: text.length))
            appendBlock(text)
        }

        private mutating func appendHeading(level: Int, text: String) {
            let font: UIFont
            let spacingBefore: CGFloat
            switch level {
            case 1:
                font = Self.font(.preferredFont(forTextStyle: .title1, compatibleWith: traits), adding: .traitBold)
                spacingBefore = 20
            case 2:
                font = Self.font(.preferredFont(forTextStyle: .title2, compatibleWith: traits), adding: .traitBold)
                spacingBefore = 14
            default:
                let base = UIFont.preferredFont(forTextStyle: .title3, compatibleWith: traits)
                font = .systemFont(ofSize: base.pointSize, weight: .semibold)
                spacingBefore = 10
            }
            let heading = inline(text, font: font, color: .label)
            let range = NSRange(location: 0, length: heading.length)
            heading.addAttribute(.paragraphStyle, value: style(spacingBefore: output.length > 0 ? spacingBefore : 0, spacing: 4), range: range)
            heading.addAttribute(.accessibilityTextHeadingLevel, value: level, range: range)
            appendBlock(heading)
        }

        private mutating func appendRule() {
            let paragraph = style()
            paragraph.alignment = .center
            appendBlock(NSAttributedString(string: "· · ·", attributes: [
                .font: body, .foregroundColor: UIColor.tertiaryLabel, .paragraphStyle: paragraph,
            ]))
        }

        private mutating func appendQuote(_ lines: [String]) {
            let text = inline(lines.joined(separator: "\u{2028}"), font: Self.font(body, adding: .traitItalic), color: .secondaryLabel)
            let paragraph = style()
            paragraph.firstLineHeadIndent = 16
            paragraph.headIndent = 16
            text.addAttribute(.paragraphStyle, value: paragraph, range: NSRange(location: 0, length: text.length))
            appendBlock(text)
        }

        private mutating func appendCodeBlock(_ lines: [String]) {
            let font = UIFontMetrics(forTextStyle: .body).scaledFont(for: .monospacedSystemFont(ofSize: 15, weight: .regular), compatibleWith: traits)
            let paragraph = style()
            paragraph.firstLineHeadIndent = 12
            paragraph.headIndent = 12
            paragraph.lineBreakMode = .byCharWrapping
            appendBlock(NSAttributedString(string: lines.joined(separator: "\u{2028}"), attributes: [
                .font: font, .foregroundColor: UIColor.label, .backgroundColor: UIColor.tertiarySystemFill, .paragraphStyle: paragraph,
            ]))
        }

        /// A hanging indent: the marker sits at the level's indent, wrapped lines align with the text.
        private mutating func appendListItem(_ item: ListItem) {
            let indent = CGFloat(item.level) * 20
            let markerWidth: CGFloat = 24
            let line = NSMutableAttributedString()
            if let checked = item.checked {
                let symbol = UIImage(systemName: checked ? "checkmark.square.fill" : "square",
                                     withConfiguration: UIImage.SymbolConfiguration(font: body))?
                    .withTintColor(checked ? .systemGreen : .secondaryLabel, renderingMode: .alwaysOriginal)
                let attachment = NSTextAttachment()
                attachment.image = symbol
                attachment.accessibilityLabel = checked ? "Done" : "Not done"
                line.append(NSAttributedString(attachment: attachment))
            } else {
                line.append(NSAttributedString(string: item.marker, attributes: [.font: body, .foregroundColor: UIColor.label]))
            }
            line.append(NSAttributedString(string: "\t", attributes: [.font: body]))
            line.append(inline(item.text, font: body, color: .label))
            let paragraph = style(spacing: 4)
            paragraph.firstLineHeadIndent = indent
            paragraph.headIndent = indent + markerWidth
            paragraph.tabStops = [NSTextTab(textAlignment: .natural, location: indent + markerWidth)]
            line.addAttribute(.paragraphStyle, value: paragraph, range: NSRange(location: 0, length: line.length))
            appendBlock(line)
        }

        // MARK: Inline

        private static func font(_ font: UIFont, adding traits: UIFontDescriptor.SymbolicTraits) -> UIFont {
            guard let descriptor = font.fontDescriptor.withSymbolicTraits(font.fontDescriptor.symbolicTraits.union(traits)) else { return font }
            return UIFont(descriptor: descriptor, size: font.pointSize)
        }

        private static let escapable: Set<Character> = ["*", "_", "`", "#", "[", "]", "-", "\\"]

        /// Inline spans: escapes, code, bold, italic, strikethrough, links, images, bare URLs and issue keys.
        private func inline(_ text: String, font: UIFont, color: UIColor, strikethrough: Bool = false) -> NSMutableAttributedString {
            let result = NSMutableAttributedString()
            var plain = ""
            let chars = Array(text)
            var i = 0

            func attributes(_ font: UIFont) -> [NSAttributedString.Key: Any] {
                var attributes: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: color]
                if strikethrough { attributes[.strikethroughStyle] = NSUnderlineStyle.single.rawValue }
                return attributes
            }
            func flush() {
                guard !plain.isEmpty else { return }
                result.append(linkingIssueKeys(in: plain, attributes: attributes(font)))
                plain = ""
            }
            func find(_ token: String, from start: Int) -> Int? {
                let tokenChars = Array(token)
                var j = start
                while j + tokenChars.count <= chars.count {
                    if chars[j] == "\\" { j += 2; continue }
                    if Array(chars[j..<(j + tokenChars.count)]) == tokenChars { return j }
                    j += 1
                }
                return nil
            }
            func isWordCharacter(_ index: Int) -> Bool {
                index >= 0 && index < chars.count && (chars[index].isLetter || chars[index].isNumber)
            }

            while i < chars.count {
                let c = chars[i]
                let rest = String(chars[i...])
                if c == "\\", i + 1 < chars.count, Self.escapable.contains(chars[i + 1]) {
                    plain.append(chars[i + 1])
                    i += 2
                } else if c == "`", let end = find("`", from: i + 1), end > i + 1 {
                    flush()
                    let code = String(chars[(i + 1)..<end])
                    let codeFont = UIFontMetrics(forTextStyle: .body).scaledFont(
                        for: .monospacedSystemFont(ofSize: 15 * font.pointSize / body.pointSize, weight: .regular), compatibleWith: traits)
                    var codeAttributes = attributes(codeFont)
                    codeAttributes[.backgroundColor] = UIColor.tertiarySystemFill
                    result.append(NSAttributedString(string: code, attributes: codeAttributes))
                    i = end + 1
                } else if rest.hasPrefix("**"), let end = find("**", from: i + 2), end > i + 2 {
                    flush()
                    result.append(inline(String(chars[(i + 2)..<end]), font: Self.font(font, adding: .traitBold), color: color, strikethrough: strikethrough))
                    i = end + 2
                } else if rest.hasPrefix("~~"), let end = find("~~", from: i + 2), end > i + 2 {
                    flush()
                    result.append(inline(String(chars[(i + 2)..<end]), font: font, color: color, strikethrough: true))
                    i = end + 2
                } else if c == "*", let end = find("*", from: i + 1), end > i + 1 {
                    flush()
                    result.append(inline(String(chars[(i + 1)..<end]), font: Self.font(font, adding: .traitItalic), color: color, strikethrough: strikethrough))
                    i = end + 1
                } else if c == "_", !isWordCharacter(i - 1), let end = find("_", from: i + 1), end > i + 1, !isWordCharacter(end + 1) {
                    flush()
                    result.append(inline(String(chars[(i + 1)..<end]), font: Self.font(font, adding: .traitItalic), color: color, strikethrough: strikethrough))
                    i = end + 1
                } else if let link = Self.link(in: chars, at: i) {
                    flush()
                    var linkAttributes = attributes(font)
                    linkAttributes[.link] = link.url
                    let label = link.isImage ? link.text : link.text
                    result.append(NSAttributedString(string: label, attributes: linkAttributes))
                    i = link.end
                } else if (rest.hasPrefix("https://") || rest.hasPrefix("http://")) && !isWordCharacter(i - 1) {
                    flush()
                    var end = i
                    while end < chars.count, !chars[end].isWhitespace { end += 1 }
                    // Trailing punctuation isn't part of the URL.
                    while end > i, ".,;:!?)".contains(chars[end - 1]) { end -= 1 }
                    let urlString = String(chars[i..<end])
                    var linkAttributes = attributes(font)
                    linkAttributes[.link] = URL(string: urlString)
                    result.append(NSAttributedString(string: urlString, attributes: linkAttributes))
                    i = end
                } else {
                    plain.append(c)
                    i += 1
                }
            }
            flush()
            return result
        }

        /// `[text](url)` or `![alt](url)` starting at `index`.
        private static func link(in chars: [Character], at index: Int) -> (text: String, url: URL?, isImage: Bool, end: Int)? {
            var start = index
            let isImage = chars[index] == "!"
            if isImage { start += 1 }
            guard start < chars.count, chars[start] == "[" else { return nil }
            guard let close = chars[(start + 1)...].firstIndex(of: "]"), close + 1 < chars.count, chars[close + 1] == "(",
                  let paren = chars[(close + 2)...].firstIndex(of: ")") else { return nil }
            let text = String(chars[(start + 1)..<close])
            let url = URL(string: String(chars[(close + 2)..<paren]).trimmingCharacters(in: .whitespaces))
            return (text, url, isImage, paren + 1)
        }

        private static let issueKeyPattern = try! NSRegularExpression(pattern: "\\b[A-Z][A-Z0-9]{1,4}-\\d+\\b")

        /// Issue keys become `projects://issue/KEY-N` links, only for issues that exist in active projects.
        private func linkingIssueKeys(in text: String, attributes: [NSAttributedString.Key: Any]) -> NSAttributedString {
            let result = NSMutableAttributedString(string: text, attributes: attributes)
            let range = NSRange(text.startIndex..., in: text)
            for match in Self.issueKeyPattern.matches(in: text, range: range) {
                guard let swiftRange = Range(match.range, in: text) else { continue }
                let key = String(text[swiftRange])
                if linksIssueKey(key), let url = MarkdownRenderer.issueURL(key) {
                    result.addAttribute(.link, value: url, range: match.range)
                }
            }
            return result
        }
    }
}
