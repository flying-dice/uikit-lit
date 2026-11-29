import {
  NSLayoutConstraint, UIBackgroundConfiguration, UICollectionViewCell, UIColor, UIFont, UIFontMetrics, UIImageView, UILabel, UIStackView, define,
} from 'uikit-lit';
import { ProjectTile } from '../../Shared/ProjectTile.js';

/**
 * The Project Editor preview (§4.4): a 72 pt project tile above the live name
 * (`.title2`, semibold, centred), on a clear background. `UIStackView` + `UIImageView` + `UILabel`.
 */
export class ProjectPreviewCell extends UICollectionViewCell {
  readonly tileView = new UIImageView();
  readonly nameLabel = new UILabel();

  constructor() {
    super();
    this.backgroundConfiguration = UIBackgroundConfiguration.clear();
    this.tileView.contentMode = 'center';
    this.nameLabel.font = new UIFontMetrics('title2').scaledFont(UIFont.systemFont(22, 'semibold'));
    this.nameLabel.adjustsFontForContentSizeCategory = true;
    this.nameLabel.textAlignment = 'center';
    this.nameLabel.numberOfLines = 0;
    this.nameLabel.textColor = UIColor.label;
    const stack = new UIStackView([this.tileView, this.nameLabel]);
    stack.axis = 'vertical';
    stack.alignment = 'center';
    stack.spacing = 12;
    stack.translatesAutoresizingMaskIntoConstraints = false;
    this.contentView.addSubview(stack);
    const margins = this.contentView.layoutMarginsGuide;
    NSLayoutConstraint.activate([
      stack.leadingAnchor.constraint({ equalTo: margins.leadingAnchor }),
      stack.trailingAnchor.constraint({ equalTo: margins.trailingAnchor }),
      stack.topAnchor.constraint({ equalTo: margins.topAnchor }),
      stack.bottomAnchor.constraint({ equalTo: margins.bottomAnchor }),
      this.tileView.widthAnchor.constraint({ equalToConstant: ProjectTile.editorSize }),
      this.tileView.heightAnchor.constraint({ equalToConstant: ProjectTile.editorSize }),
    ]);
    this.isAccessibilityElement = false;
  }
}
define('projects-project-preview-cell', ProjectPreviewCell);
