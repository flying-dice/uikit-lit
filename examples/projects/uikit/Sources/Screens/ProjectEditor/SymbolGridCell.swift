import UIKit

/// One item in the Project Editor's colour and icon grids (§4.4): a symbol centred over an
/// optional backing symbol. Swatches are `circle.fill` in the colour, ringed by `circle` in
/// `label` when selected. Icons sit on a `tertiarySystemFill` circle when selected.
/// Built only from `UIImageView`s (§1.6 #2 / §7.4).
final class SymbolGridCell: UICollectionViewCell {
    static let backingSize: CGFloat = 44

    let imageView = UIImageView()
    let backingView = UIImageView()

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundConfiguration = .clear()
        for view in [backingView, imageView] {
            view.contentMode = .center
            view.translatesAutoresizingMaskIntoConstraints = false
            contentView.addSubview(view)
            NSLayoutConstraint.activate([
                view.centerXAnchor.constraint(equalTo: contentView.centerXAnchor),
                view.centerYAnchor.constraint(equalTo: contentView.centerYAnchor),
            ])
        }
        isAccessibilityElement = true
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    func configure(symbolName: String, symbolConfiguration: UIImage.SymbolConfiguration, tintColor: UIColor,
                   backingSymbolName: String?, backingTintColor: UIColor?, accessibilityLabel: String, isSelected: Bool) {
        imageView.image = UIImage(systemName: symbolName, withConfiguration: symbolConfiguration)
        imageView.tintColor = tintColor
        if let backingSymbolName {
            backingView.image = UIImage(systemName: backingSymbolName,
                                        withConfiguration: UIImage.SymbolConfiguration(pointSize: Self.backingSize, weight: .light))
            backingView.tintColor = backingTintColor
            backingView.isHidden = false
        } else {
            backingView.isHidden = true
        }
        self.accessibilityLabel = accessibilityLabel
        accessibilityTraits = isSelected ? [.button, .selected] : [.button]
    }
}
