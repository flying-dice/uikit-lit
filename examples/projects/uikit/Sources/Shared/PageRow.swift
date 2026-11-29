import UIKit

/// The page cell spec (§4.1.2): `doc.text` tinted with the project colour.
/// `.cell()` in Project Home and the tree; `.subtitleCell()` with secondary text in Recent and Search.
@MainActor
enum PageRow {
    enum Context {
        /// `.cell()`: icon and title only
        case projectHome
        /// "Page · Mobile App", plus a `.label` accessory with when it was viewed (§4.6)
        case recent(viewedAt: Date)
        /// Title matches in bold; "Mobile App › Architecture · Updated 2 days ago", or a snippet
        /// when the match is in the body (§4.16)
        case search(words: [String], snippet: String?)
    }

    static func configure(_ cell: UICollectionViewListCell, page: Page, context: Context, store: Store) {
        let project = store.project(page.projectId)
        var content: UIListContentConfiguration
        var accessories: [UICellAccessory] = []
        switch context {
        case .projectHome:
            content = .cell()
        case .recent(let viewedAt):
            content = .subtitleCell()
            content.secondaryText = ["Page", project?.name].compactMap { $0 }.joined(separator: " · ")
            content.secondaryTextProperties.font = .preferredFont(forTextStyle: .subheadline)
            content.secondaryTextProperties.color = .secondaryLabel
            accessories.append(.label(text: DateText.viewed(viewedAt)))
        case .search(let words, let snippet):
            content = .subtitleCell()
            let subheadline = UIFont.preferredFont(forTextStyle: .subheadline)
            if let snippet {
                content.secondaryAttributedText = SearchEngine.highlighted(snippet, words: words, font: subheadline, color: .secondaryLabel)
            } else {
                let path = ([project?.name] + store.ancestorPages(of: page.id).map(\.title)).compactMap { $0 }.joined(separator: " › ")
                content.secondaryText = path + " · " + DateText.updated(page.updatedAt)
            }
            content.secondaryTextProperties.font = subheadline
            content.secondaryTextProperties.color = .secondaryLabel
        }
        content.image = UIImage(systemName: "doc.text")
        content.imageProperties.tintColor = project?.color.uiColor
        content.imageProperties.preferredSymbolConfiguration = UIImage.SymbolConfiguration(textStyle: .body)
        content.text = page.title
        content.textProperties.font = .preferredFont(forTextStyle: .body)
        if case .search(let words, _) = context {
            content.attributedText = SearchEngine.highlighted(page.title, words: words, font: .preferredFont(forTextStyle: .body))
        }
        accessories.append(.disclosureIndicator(displayed: .whenNotEditing))
        cell.contentConfiguration = content
        cell.accessories = accessories
    }
}
