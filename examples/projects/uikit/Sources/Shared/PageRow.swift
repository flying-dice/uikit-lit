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
        }
        content.image = UIImage(systemName: "doc.text")
        content.imageProperties.tintColor = project?.color.uiColor
        content.imageProperties.preferredSymbolConfiguration = UIImage.SymbolConfiguration(textStyle: .body)
        content.text = page.title
        content.textProperties.font = .preferredFont(forTextStyle: .body)
        accessories.append(.disclosureIndicator(displayed: .whenNotEditing))
        cell.contentConfiguration = content
        cell.accessories = accessories
    }
}
