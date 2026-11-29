import UIKit

/// A list cell hosting one `UITextField`: Project Editor Name, Key and Summary (§4.4), Issue Editor Title (§4.11).
final class TextFieldCell: UICollectionViewListCell {
    let textField = UITextField()

    override init(frame: CGRect) {
        super.init(frame: frame)
        textField.font = .preferredFont(forTextStyle: .body)
        textField.adjustsFontForContentSizeCategory = true
        textField.clearButtonMode = .whileEditing
        textField.translatesAutoresizingMaskIntoConstraints = false
        contentView.addSubview(textField)
        let margins = contentView.layoutMarginsGuide
        NSLayoutConstraint.activate([
            textField.leadingAnchor.constraint(equalTo: margins.leadingAnchor),
            textField.trailingAnchor.constraint(equalTo: margins.trailingAnchor),
            textField.topAnchor.constraint(equalTo: margins.topAnchor),
            textField.bottomAnchor.constraint(equalTo: margins.bottomAnchor),
            textField.heightAnchor.constraint(greaterThanOrEqualToConstant: 28),
        ])
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }
}
