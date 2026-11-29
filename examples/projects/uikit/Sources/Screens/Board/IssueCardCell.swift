import UIKit

/// A board card (§4.9): `IssueCardContentConfiguration` on a list-cell background in
/// `secondarySystemGroupedBackground` with a 10 pt corner radius, so it lifts off the board in
/// both appearances without shadows. System highlight and selection come with the background.
final class IssueCardCell: UICollectionViewCell {
    override init(frame: CGRect) {
        super.init(frame: frame)
        var background = UIBackgroundConfiguration.listCell()
        background.backgroundColor = .secondarySystemGroupedBackground
        background.cornerRadius = 10
        backgroundConfiguration = background
        isAccessibilityElement = true
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    override func updateConfiguration(using state: UICellConfigurationState) {
        super.updateConfiguration(using: state)
        var background = UIBackgroundConfiguration.listCell().updated(for: state)
        background.backgroundColor = state.isHighlighted || state.isSelected ? .systemGray4 : .secondarySystemGroupedBackground
        background.cornerRadius = 10
        backgroundConfiguration = background
    }
}
