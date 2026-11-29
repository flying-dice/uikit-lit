import {
  NSLayoutConstraint, UIBackgroundConfiguration, UICollectionViewCell, UIImage, UIImageSymbolConfiguration, UIImageView, define,
  type UIColor,
} from 'uikit-lit';

/**
 * One item in the Project Editor's colour and icon grids (§4.4): a symbol centred over an
 * optional backing symbol. Swatches are `circle.fill` in the colour, ringed by `circle` in
 * `label` when selected. Icons sit on a `tertiarySystemFill` circle when selected.
 * Built only from `UIImageView`s (§1.6 #2 / §7.4).
 */
export class SymbolGridCell extends UICollectionViewCell {
  static readonly backingSize = 44;

  readonly imageView = new UIImageView();
  readonly backingView = new UIImageView();

  constructor() {
    super();
    this.backgroundConfiguration = UIBackgroundConfiguration.clear();
    for (const view of [this.backingView, this.imageView]) {
      view.contentMode = 'center';
      view.translatesAutoresizingMaskIntoConstraints = false;
      this.contentView.addSubview(view);
      NSLayoutConstraint.activate([
        view.centerXAnchor.constraint({ equalTo: this.contentView.centerXAnchor }),
        view.centerYAnchor.constraint({ equalTo: this.contentView.centerYAnchor }),
      ]);
    }
    this.isAccessibilityElement = true;
  }

  configure(symbolName: string, options: {
    symbolConfiguration: UIImageSymbolConfiguration;
    tintColor: UIColor;
    backingSymbolName: string | null;
    backingTintColor: UIColor | null;
    accessibilityLabel: string;
    isSelected: boolean;
  }) {
    const { symbolConfiguration, tintColor, backingSymbolName, backingTintColor, accessibilityLabel, isSelected } = options;
    this.imageView.image = UIImage.systemImage(symbolName, symbolConfiguration);
    this.imageView.tintColor = tintColor;
    if (backingSymbolName) {
      this.backingView.image = UIImage.systemImage(backingSymbolName, UIImageSymbolConfiguration.withPointSize(SymbolGridCell.backingSize, 'light'));
      this.backingView.tintColor = backingTintColor;
      this.backingView.isHidden = false;
    } else {
      this.backingView.isHidden = true;
    }
    this.accessibilityLabel = accessibilityLabel;
    this.accessibilityTraits = isSelected ? ['button', 'selected'] : ['button'];
  }
}
define('projects-symbol-grid-cell', SymbolGridCell);
