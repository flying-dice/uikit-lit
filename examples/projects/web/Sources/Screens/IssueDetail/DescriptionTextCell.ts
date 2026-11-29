import { NSLayoutConstraint, UICollectionViewListCell, UIColor, UIEdgeInsetsZero, UIFont, UITextView, define } from 'uikit-lit';

/**
 * Issue Detail's description (§4.10): one cell hosting a read-only, selectable `UITextView`
 * with scrolling off, no insets and a clear background, showing rendered markdown (§4.14.4).
 */
export class DescriptionTextCell extends UICollectionViewListCell {
  readonly textView = new UITextView();

  constructor() {
    super();
    this.textView.isEditable = false;
    this.textView.isSelectable = true;
    this.textView.isScrollEnabled = false;
    this.textView.backgroundColor = UIColor.clear;
    this.textView.textContainerInset = UIEdgeInsetsZero;
    this.textView.textContainer.lineFragmentPadding = 0;
    this.textView.font = UIFont.preferredFont('body');
    this.textView.adjustsFontForContentSizeCategory = true;
    this.textView.textColor = UIColor.label;
    this.textView.translatesAutoresizingMaskIntoConstraints = false;
    this.contentView.addSubview(this.textView);
    const margins = this.contentView.layoutMarginsGuide;
    NSLayoutConstraint.activate([
      this.textView.leadingAnchor.constraint({ equalTo: margins.leadingAnchor }),
      this.textView.trailingAnchor.constraint({ equalTo: margins.trailingAnchor }),
      this.textView.topAnchor.constraint({ equalTo: margins.topAnchor }),
      this.textView.bottomAnchor.constraint({ equalTo: margins.bottomAnchor }),
    ]);
  }
}
define('projects-description-text-cell', DescriptionTextCell);
