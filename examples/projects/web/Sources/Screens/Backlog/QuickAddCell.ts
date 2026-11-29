import {
  NSLayoutConstraint, UICollectionViewListCell, UIColor, UIFont, UIImage, UIImageSymbolConfiguration, UIImageView, UILayoutPriority,
  UIStackView, UITextField, define,
} from 'uikit-lit';

/**
 * The Backlog's quick-add row (§4.8): a leading `checkmark.square` in `tertiaryLabel` and a
 * `UITextField` ("New Issue", Return = Next). The trailing `.detail()` accessory is set by the
 * Backlog, so it can open the Issue Editor with the typed title.
 */
export class QuickAddCell extends UICollectionViewListCell {
  readonly textField = new UITextField();
  private readonly iconView = new UIImageView();

  constructor() {
    super();
    this.iconView.image = UIImage.systemImage('checkmark.square', UIImageSymbolConfiguration.withTextStyle('body'));
    this.iconView.tintColor = UIColor.tertiaryLabel;
    this.iconView.setContentHuggingPriority(UILayoutPriority.required, 'horizontal');
    this.textField.placeholder = 'New Issue';
    this.textField.accessibilityLabel = 'New Issue';
    this.textField.font = UIFont.preferredFont('body');
    this.textField.adjustsFontForContentSizeCategory = true;
    this.textField.returnKeyType = 'next';
    this.textField.autocapitalizationType = 'sentences';
    const stack = new UIStackView([this.iconView, this.textField]);
    stack.spacing = 12;
    stack.alignment = 'center';
    stack.translatesAutoresizingMaskIntoConstraints = false;
    this.contentView.addSubview(stack);
    const margins = this.contentView.layoutMarginsGuide;
    NSLayoutConstraint.activate([
      stack.leadingAnchor.constraint({ equalTo: margins.leadingAnchor }),
      stack.trailingAnchor.constraint({ equalTo: margins.trailingAnchor }),
      stack.topAnchor.constraint({ equalTo: margins.topAnchor }),
      stack.bottomAnchor.constraint({ equalTo: margins.bottomAnchor }),
      this.textField.heightAnchor.constraint({ greaterThanOrEqualToConstant: 32 }),
    ]);
  }
}
define('projects-quick-add-cell', QuickAddCell);
