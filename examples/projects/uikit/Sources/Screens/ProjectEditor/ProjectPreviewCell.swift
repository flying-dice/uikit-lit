import UIKit

/// The Project Editor preview (§4.4): a 72 pt project tile above the live name
/// (`.title2`, semibold, centred), on a clear background. `UIStackView` + `UIImageView` + `UILabel`.
final class ProjectPreviewCell: UICollectionViewCell {
    let tileView = UIImageView()
    let nameLabel = UILabel()

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundConfiguration = .clear()
        tileView.contentMode = .center
        nameLabel.font = UIFontMetrics(forTextStyle: .title2).scaledFont(for: .systemFont(ofSize: 22, weight: .semibold))
        nameLabel.adjustsFontForContentSizeCategory = true
        nameLabel.textAlignment = .center
        nameLabel.numberOfLines = 0
        nameLabel.textColor = .label
        let stack = UIStackView(arrangedSubviews: [tileView, nameLabel])
        stack.axis = .vertical
        stack.alignment = .center
        stack.spacing = 12
        stack.translatesAutoresizingMaskIntoConstraints = false
        contentView.addSubview(stack)
        let margins = contentView.layoutMarginsGuide
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: margins.leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: margins.trailingAnchor),
            stack.topAnchor.constraint(equalTo: margins.topAnchor),
            stack.bottomAnchor.constraint(equalTo: margins.bottomAnchor),
            tileView.widthAnchor.constraint(equalToConstant: ProjectTile.editorSize),
            tileView.heightAnchor.constraint(equalToConstant: ProjectTile.editorSize),
        ])
        isAccessibilityElement = false
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }
}
