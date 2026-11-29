import { NSLayoutConstraint, UICollectionViewListCell, UISegmentedControl, define, type UIAction } from 'uikit-lit';

/**
 * A list cell holding one full-width `UISegmentedControl`: the Issue Editor's Type
 * (Task · Bug · Story) and Status (To Do · In Progress · Done) rows (§4.11).
 */
export class SegmentedControlCell extends UICollectionViewListCell {
  readonly segmentedControl = new UISegmentedControl();

  constructor() {
    super();
    this.segmentedControl.translatesAutoresizingMaskIntoConstraints = false;
    this.contentView.addSubview(this.segmentedControl);
    const margins = this.contentView.layoutMarginsGuide;
    NSLayoutConstraint.activate([
      this.segmentedControl.leadingAnchor.constraint({ equalTo: margins.leadingAnchor }),
      this.segmentedControl.trailingAnchor.constraint({ equalTo: margins.trailingAnchor }),
      this.segmentedControl.topAnchor.constraint({ equalTo: margins.topAnchor }),
      this.segmentedControl.bottomAnchor.constraint({ equalTo: margins.bottomAnchor }),
    ]);
  }

  /** Replaces the segments with one `UIAction` each and selects `selectedIndex`. */
  configure(actions: UIAction[], options: { selectedIndex: number }) {
    this.segmentedControl.removeAllSegments();
    for (const [index, action] of actions.entries()) {
      this.segmentedControl.insertSegment({ action, at: index, animated: false });
    }
    this.segmentedControl.selectedSegmentIndex = options.selectedIndex;
  }
}
define('projects-segmented-control-cell', SegmentedControlCell);
