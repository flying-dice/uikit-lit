import UIKit

/// Project Home's summary row (§4.5): a list cell whose `contentView` hosts a standalone
/// `UIListContentView` (`subtitleCell`: tile, summary, "3 of 9 done · 2 due soon") above a
/// `UIProgressView` tinted with the project colour. Not selectable.
final class ProjectSummaryCell: UICollectionViewListCell {
    let listContentView = UIListContentView(configuration: .subtitleCell())
    let progressView = UIProgressView(progressViewStyle: .default)

    override init(frame: CGRect) {
        super.init(frame: frame)
        listContentView.translatesAutoresizingMaskIntoConstraints = false
        progressView.translatesAutoresizingMaskIntoConstraints = false
        contentView.addSubview(listContentView)
        contentView.addSubview(progressView)
        let margins = contentView.layoutMarginsGuide
        NSLayoutConstraint.activate([
            listContentView.topAnchor.constraint(equalTo: contentView.topAnchor),
            listContentView.leadingAnchor.constraint(equalTo: contentView.leadingAnchor),
            listContentView.trailingAnchor.constraint(equalTo: contentView.trailingAnchor),
            progressView.topAnchor.constraint(equalTo: listContentView.bottomAnchor),
            progressView.leadingAnchor.constraint(equalTo: margins.leadingAnchor),
            progressView.trailingAnchor.constraint(equalTo: margins.trailingAnchor),
            progressView.bottomAnchor.constraint(equalTo: margins.bottomAnchor),
        ])
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }
}
