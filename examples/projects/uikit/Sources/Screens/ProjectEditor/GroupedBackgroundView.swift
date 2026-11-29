import UIKit

/// The grouped-style rounded background decoration behind the Project Editor grids (§4.4, §7.4
/// `NSCollectionLayoutDecorationItem.background`): `secondarySystemGroupedBackground`, radius 10.
final class GroupedBackgroundView: UICollectionReusableView {
    static let elementKind = "grouped-background"

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .secondarySystemGroupedBackground
        layer.cornerRadius = 10
        layer.cornerCurve = .continuous
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }
}
