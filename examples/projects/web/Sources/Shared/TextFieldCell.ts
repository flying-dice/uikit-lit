import { NSLayoutConstraint, UICollectionViewListCell, UIFont, UITextField, define } from 'uikit-lit';

/** A list cell hosting one `UITextField`: Project Editor Name, Key and Summary (§4.4), Issue Editor Title (§4.11). */
export class TextFieldCell extends UICollectionViewListCell {
  readonly textField = new UITextField();

  constructor() {
    super();
    this.textField.font = UIFont.preferredFont('body');
    this.textField.adjustsFontForContentSizeCategory = true;
    this.textField.clearButtonMode = 'whileEditing';
    this.textField.translatesAutoresizingMaskIntoConstraints = false;
    this.contentView.addSubview(this.textField);
    const margins = this.contentView.layoutMarginsGuide;
    NSLayoutConstraint.activate([
      this.textField.leadingAnchor.constraint({ equalTo: margins.leadingAnchor }),
      this.textField.trailingAnchor.constraint({ equalTo: margins.trailingAnchor }),
      this.textField.topAnchor.constraint({ equalTo: margins.topAnchor }),
      this.textField.bottomAnchor.constraint({ equalTo: margins.bottomAnchor }),
      this.textField.heightAnchor.constraint({ greaterThanOrEqualToConstant: 28 }),
    ]);
  }
}
define('projects-text-field-cell', TextFieldCell);
