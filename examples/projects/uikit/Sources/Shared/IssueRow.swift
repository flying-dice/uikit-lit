import UIKit

/// One cell spec for issues, reused by Project Home, Backlog, Recent and Search (§4.1.2).
/// `UICollectionViewListCell` + `UIListContentConfiguration.subtitleCell()`.
@MainActor
enum IssueRow {
    enum Context {
        /// key · status (In Progress only, tinted) · due · labels
        case projectHome
        /// As Project Home, plus `.reorder` and a leading `.multiselect` while editing (§4.8)
        case backlog
        /// Title matches in bold; key · status (always) · due · labels, or a snippet when the
        /// match is in the description (§4.16)
        case search(words: [String], snippet: String?)
        /// key · project · status, plus a `.label` accessory with when it was viewed (§4.6)
        case recent(viewedAt: Date)
    }

    static func configure(_ cell: UICollectionViewListCell, issue: Issue, context: Context, store: Store) {
        let traits = cell.traitCollection
        let isAccessibilitySize = traits.preferredContentSizeCategory.isAccessibilityCategory
        let key = store.key(for: issue)

        var content = UIListContentConfiguration.subtitleCell()
        content.image = UIImage(systemName: issue.type.symbolName)
        content.imageProperties.tintColor = issue.type.color
        content.imageProperties.preferredSymbolConfiguration = UIImage.SymbolConfiguration(textStyle: .body)
        content.text = issue.title
        content.textProperties.font = .preferredFont(forTextStyle: .body)
        if case .search(let words, _) = context {
            content.attributedText = SearchEngine.highlighted(issue.title, words: words, font: .preferredFont(forTextStyle: .body),
                                                              color: issue.status == .done ? .secondaryLabel : .label)
        }
        content.textProperties.color = issue.status == .done ? .secondaryLabel : .label
        content.textProperties.numberOfLines = isAccessibilitySize ? 0 : 2
        // At accessibility sizes in compact width the trailing priority and avatar would leave
        // the title a word per line, so they lead the metadata line instead (§6 row 26).
        let inlinesAccessories = isAccessibilitySize && traits.horizontalSizeClass == .compact
        let secondary = secondaryText(for: issue, key: key, context: context, store: store, traits: traits)
        if inlinesAccessories {
            let combined = NSMutableAttributedString(attributedString: inlineAccessoryPrefix(for: issue, store: store, traits: traits))
            combined.append(secondary)
            content.secondaryAttributedText = combined
        } else {
            content.secondaryAttributedText = secondary
        }
        content.secondaryTextProperties.font = .preferredFont(forTextStyle: .subheadline)
        content.secondaryTextProperties.color = .secondaryLabel
        content.secondaryTextProperties.numberOfLines = isAccessibilitySize ? 2 : 1
        cell.contentConfiguration = content

        var accessories: [UICellAccessory] = []
        if case .recent(let viewedAt) = context {
            accessories.append(.label(text: DateText.viewed(viewedAt)))
        }
        if !inlinesAccessories, let symbol = issue.priority.symbolName {
            let imageView = UIImageView(image: UIImage(systemName: symbol, withConfiguration: UIImage.SymbolConfiguration(textStyle: .body)))
            imageView.tintColor = issue.priority.color
            accessories.append(.customView(configuration: .init(customView: imageView, placement: .trailing(), reservedLayoutWidth: .actual)))
        }
        if !inlinesAccessories, let person = issue.assigneeId.flatMap(store.person) {
            let imageView = UIImageView(image: InitialsAvatar.image(initials: person.initials, size: InitialsAvatar.scaledSize(for: traits)))
            imageView.accessibilityLabel = person.name
            accessories.append(.customView(configuration: .init(customView: imageView, placement: .trailing(), reservedLayoutWidth: .actual)))
        }
        accessories.append(.disclosureIndicator(displayed: .whenNotEditing))
        if case .backlog = context {
            accessories.append(.reorder(displayed: .whenEditing))
            accessories.insert(.multiselect(displayed: .whenEditing), at: 0)
        }
        cell.accessories = accessories

        cell.accessibilityLabel = "\(key), \(issue.type.title), \(issue.title)"
        cell.accessibilityValue = accessibilityValue(for: issue, store: store)
    }

    /// The priority symbol and initials avatar as text attachments: "!!! (AS) ".
    private static func inlineAccessoryPrefix(for issue: Issue, store: Store, traits: UITraitCollection) -> NSAttributedString {
        let prefix = NSMutableAttributedString()
        if let symbol = issue.priority.symbolName,
           let image = UIImage(systemName: symbol, withConfiguration: UIImage.SymbolConfiguration(textStyle: .subheadline)) {
            prefix.append(NSAttributedString(attachment: NSTextAttachment(image: image.withTintColor(issue.priority.color, renderingMode: .alwaysOriginal))))
            prefix.append(NSAttributedString(string: " "))
        }
        if let person = issue.assigneeId.flatMap(store.person) {
            let attachment = NSTextAttachment(image: InitialsAvatar.image(initials: person.initials, size: InitialsAvatar.scaledSize(for: traits)))
            let font = UIFont.preferredFont(forTextStyle: .subheadline, compatibleWith: traits)
            let size = attachment.image?.size ?? .zero
            attachment.bounds = CGRect(x: 0, y: (font.capHeight - size.height) / 2, width: size.width, height: size.height)
            prefix.append(NSAttributedString(attachment: attachment))
            prefix.append(NSAttributedString(string: " "))
        }
        return prefix
    }

    private static func secondaryText(for issue: Issue, key: String, context: Context, store: Store, traits: UITraitCollection) -> NSAttributedString {
        let font = UIFont.preferredFont(forTextStyle: .subheadline, compatibleWith: traits)
        let keyFont = UIFont.monospacedDigitSystemFont(ofSize: font.pointSize, weight: .regular)
        var parts: [NSAttributedString] = [NSAttributedString(string: key, attributes: [.font: keyFont])]

        switch context {
        case .recent:
            if let project = store.project(issue.projectId) {
                parts.append(NSAttributedString(string: project.name))
            }
            parts.append(NSAttributedString(string: issue.status.title))
        case .search(let words, let snippet):
            if let snippet {
                return SearchEngine.highlighted(snippet, words: words, font: font, color: .secondaryLabel)
            }
            parts.append(NSAttributedString(string: issue.status.title))
            if let dueDate = issue.dueDate {
                parts.append(dueText(dueDate, isDone: issue.status == .done, font: font))
            }
            let labels = issue.labelIds.compactMap(store.label).map(\.displayName).sorted()
            if !labels.isEmpty {
                parts.append(NSAttributedString(string: labels.joined(separator: " ")))
            }
        case .projectHome, .backlog:
            if issue.status == .inProgress {
                parts.append(NSAttributedString(string: issue.status.title, attributes: [.foregroundColor: UIColor.systemBlue]))
            }
            if let dueDate = issue.dueDate {
                parts.append(dueText(dueDate, isDone: issue.status == .done, font: font))
            }
            let labels = issue.labelIds.compactMap(store.label).map(\.displayName).sorted()
            if !labels.isEmpty {
                parts.append(NSAttributedString(string: labels.joined(separator: " ")))
            }
        }

        let result = NSMutableAttributedString()
        for (index, part) in parts.enumerated() {
            if index > 0 { result.append(NSAttributedString(string: " · ")) }
            result.append(part)
        }
        return result
    }

    /// "Due Fri", in `systemRed` with a `calendar.badge.exclamationmark` attachment when
    /// overdue, `systemOrange` when due today or tomorrow.
    private static func dueText(_ dueDate: String, isDone: Bool, font: UIFont) -> NSAttributedString {
        let text = NSMutableAttributedString()
        let color: UIColor?
        switch DateText.dueUrgency(dueDate, isDone: isDone) {
        case .overdue:
            color = .systemRed
            let symbol = UIImage(systemName: "calendar.badge.exclamationmark", withConfiguration: UIImage.SymbolConfiguration(font: font))?
                .withTintColor(.systemRed, renderingMode: .alwaysOriginal)
            if let symbol {
                let attachment = NSTextAttachment(image: symbol)
                attachment.accessibilityLabel = "Overdue"
                text.append(NSAttributedString(attachment: attachment))
                text.append(NSAttributedString(string: " "))
            }
        case .soon:
            color = .systemOrange
        case .normal:
            color = nil
        }
        text.append(NSAttributedString(string: DateText.due(dueDate)))
        if let color {
            text.addAttribute(.foregroundColor, value: color, range: NSRange(location: 0, length: text.length))
        }
        return text
    }

    /// "In Progress, High priority, assigned to Ana Silva, due 12 December, labels: performance".
    private static func accessibilityValue(for issue: Issue, store: Store) -> String {
        var parts = [issue.status.title]
        if issue.priority != .none { parts.append("\(issue.priority.title) priority") }
        if let person = issue.assigneeId.flatMap(store.person) { parts.append("assigned to \(person.name)") }
        if let due = issue.dueDate.flatMap({ DateOnly.date(from: $0) }) {
            parts.append("due " + due.formatted(.dateTime.day().month(.wide)))
        }
        let labels = issue.labelIds.compactMap(store.label).map(\.name).sorted()
        if !labels.isEmpty { parts.append("labels: " + labels.joined(separator: ", ")) }
        return parts.joined(separator: ", ")
    }
}
