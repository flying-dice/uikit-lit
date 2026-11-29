import UIKit

/// A list cell holding one full-width `UISegmentedControl`: the Issue Editor's Type
/// (Task · Bug · Story) and Status (To Do · In Progress · Done) rows (§4.11).
final class SegmentedControlCell: UICollectionViewListCell {
    let segmentedControl = UISegmentedControl()

    override init(frame: CGRect) {
        super.init(frame: frame)
        segmentedControl.translatesAutoresizingMaskIntoConstraints = false
        contentView.addSubview(segmentedControl)
        let margins = contentView.layoutMarginsGuide
        NSLayoutConstraint.activate([
            segmentedControl.leadingAnchor.constraint(equalTo: margins.leadingAnchor),
            segmentedControl.trailingAnchor.constraint(equalTo: margins.trailingAnchor),
            segmentedControl.topAnchor.constraint(equalTo: margins.topAnchor),
            segmentedControl.bottomAnchor.constraint(equalTo: margins.bottomAnchor),
        ])
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    /// Replaces the segments with one `UIAction` each and selects `selectedIndex`.
    func configure(actions: [UIAction], selectedIndex: Int) {
        segmentedControl.removeAllSegments()
        for (index, action) in actions.enumerated() {
            segmentedControl.insertSegment(action: action, at: index, animated: false)
        }
        segmentedControl.selectedSegmentIndex = selectedIndex
    }
}
