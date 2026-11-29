import UIKit

/// The Backlog's quick-add row (§4.8): a leading `checkmark.square` in `tertiaryLabel` and a
/// `UITextField` ("New Issue", Return = Next). The trailing `.detail()` accessory is set by the
/// Backlog, so it can open the Issue Editor with the typed title.
final class QuickAddCell: UICollectionViewListCell {
    let textField = UITextField()
    private let iconView = UIImageView()

    override init(frame: CGRect) {
        super.init(frame: frame)
        iconView.image = UIImage(systemName: "checkmark.square", withConfiguration: UIImage.SymbolConfiguration(textStyle: .body))
        iconView.tintColor = .tertiaryLabel
        iconView.setContentHuggingPriority(.required, for: .horizontal)
        textField.placeholder = "New Issue"
        textField.accessibilityLabel = "New Issue"
        textField.font = .preferredFont(forTextStyle: .body)
        textField.adjustsFontForContentSizeCategory = true
        textField.returnKeyType = .next
        textField.autocapitalizationType = .sentences
        let stack = UIStackView(arrangedSubviews: [iconView, textField])
        stack.spacing = 12
        stack.alignment = .center
        stack.translatesAutoresizingMaskIntoConstraints = false
        contentView.addSubview(stack)
        let margins = contentView.layoutMarginsGuide
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: margins.leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: margins.trailingAnchor),
            stack.topAnchor.constraint(equalTo: margins.topAnchor),
            stack.bottomAnchor.constraint(equalTo: margins.bottomAnchor),
            textField.heightAnchor.constraint(greaterThanOrEqualToConstant: 32),
        ])
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }
}
