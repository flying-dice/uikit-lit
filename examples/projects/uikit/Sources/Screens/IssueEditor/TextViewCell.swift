import UIKit

/// A list cell hosting a self-sizing `UITextView` (scrolling off, at least six lines) with a
/// placeholder: the Issue Editor's description (§4.11). The text view grows the cell through
/// the collection view's `selfSizingInvalidation`.
final class TextViewCell: UICollectionViewListCell {
    let textView = UITextView()
    let placeholderLabel = UILabel()
    private var minimumHeight: NSLayoutConstraint!

    override init(frame: CGRect) {
        super.init(frame: frame)
        textView.font = .preferredFont(forTextStyle: .body)
        textView.adjustsFontForContentSizeCategory = true
        textView.isScrollEnabled = false
        textView.backgroundColor = .clear
        textView.textContainerInset = .zero
        textView.textContainer.lineFragmentPadding = 0
        textView.translatesAutoresizingMaskIntoConstraints = false
        placeholderLabel.font = .preferredFont(forTextStyle: .body)
        placeholderLabel.adjustsFontForContentSizeCategory = true
        placeholderLabel.textColor = .placeholderText
        placeholderLabel.translatesAutoresizingMaskIntoConstraints = false
        contentView.addSubview(textView)
        contentView.addSubview(placeholderLabel)
        let margins = contentView.layoutMarginsGuide
        minimumHeight = textView.heightAnchor.constraint(greaterThanOrEqualToConstant: Self.minimumHeight(for: textView.font))
        NSLayoutConstraint.activate([
            textView.leadingAnchor.constraint(equalTo: margins.leadingAnchor),
            textView.trailingAnchor.constraint(equalTo: margins.trailingAnchor),
            textView.topAnchor.constraint(equalTo: margins.topAnchor),
            textView.bottomAnchor.constraint(equalTo: margins.bottomAnchor),
            minimumHeight,
            placeholderLabel.leadingAnchor.constraint(equalTo: textView.leadingAnchor),
            placeholderLabel.trailingAnchor.constraint(equalTo: textView.trailingAnchor),
            placeholderLabel.topAnchor.constraint(equalTo: textView.topAnchor),
        ])
        registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (self: Self, _: UITraitCollection) in
            self.minimumHeight.constant = Self.minimumHeight(for: self.textView.font)
        }
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    /// Six lines of the current font.
    private static func minimumHeight(for font: UIFont?) -> CGFloat {
        ceil((font ?? .preferredFont(forTextStyle: .body)).lineHeight * 6)
    }

    func updatePlaceholder() {
        placeholderLabel.isHidden = !textView.text.isEmpty
    }
}
