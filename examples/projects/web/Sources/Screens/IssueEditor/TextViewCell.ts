import {
  NSLayoutConstraint, UICollectionViewListCell, UIColor, UIEdgeInsetsZero, UIFont, UILabel, UITextView, define,
} from 'uikit-lit';

/**
 * A list cell hosting a self-sizing `UITextView` (scrolling off, at least six lines) with a
 * placeholder: the Issue Editor's description (§4.11). The text view grows the cell through
 * the collection view's `selfSizingInvalidation`.
 */
export class TextViewCell extends UICollectionViewListCell {
  readonly textView = new UITextView();
  readonly placeholderLabel = new UILabel();
  private minimumHeight: NSLayoutConstraint;

  constructor() {
    super();
    this.textView.font = UIFont.preferredFont('body');
    this.textView.adjustsFontForContentSizeCategory = true;
    this.textView.isScrollEnabled = false;
    this.textView.backgroundColor = UIColor.clear;
    this.textView.textContainerInset = UIEdgeInsetsZero;
    this.textView.textContainer.lineFragmentPadding = 0;
    this.textView.translatesAutoresizingMaskIntoConstraints = false;
    this.placeholderLabel.font = UIFont.preferredFont('body');
    this.placeholderLabel.adjustsFontForContentSizeCategory = true;
    this.placeholderLabel.textColor = UIColor.placeholderText;
    this.placeholderLabel.translatesAutoresizingMaskIntoConstraints = false;
    this.contentView.addSubview(this.textView);
    this.contentView.addSubview(this.placeholderLabel);
    const margins = this.contentView.layoutMarginsGuide;
    this.minimumHeight = this.textView.heightAnchor.constraint({ greaterThanOrEqualToConstant: TextViewCell.minimumHeight(this.textView.font) });
    NSLayoutConstraint.activate([
      this.textView.leadingAnchor.constraint({ equalTo: margins.leadingAnchor }),
      this.textView.trailingAnchor.constraint({ equalTo: margins.trailingAnchor }),
      this.textView.topAnchor.constraint({ equalTo: margins.topAnchor }),
      this.textView.bottomAnchor.constraint({ equalTo: margins.bottomAnchor }),
      this.minimumHeight,
      this.placeholderLabel.leadingAnchor.constraint({ equalTo: this.textView.leadingAnchor }),
      this.placeholderLabel.trailingAnchor.constraint({ equalTo: this.textView.trailingAnchor }),
      this.placeholderLabel.topAnchor.constraint({ equalTo: this.textView.topAnchor }),
    ]);
    this.registerForTraitChanges(['preferredContentSizeCategory'], (self) => {
      self.minimumHeight.constant = TextViewCell.minimumHeight(self.textView.font);
    });
  }

  /** Six lines of the current font. */
  private static minimumHeight(font: UIFont | string | null): number {
    return Math.ceil((font instanceof UIFont ? font : UIFont.preferredFont('body')).lineHeight * 6);
  }

  updatePlaceholder() {
    this.placeholderLabel.isHidden = this.textView.text.length > 0;
  }
}
define('projects-text-view-cell', TextViewCell);
