import { UICollectionReusableView, UIColor, define } from 'uikit-lit';

/**
 * The grouped-style rounded background decoration behind the Project Editor grids (§4.4, §7.4
 * `NSCollectionLayoutDecorationItem.background`): `secondarySystemGroupedBackground`, radius 10.
 */
export class GroupedBackgroundView extends UICollectionReusableView {
  static readonly elementKind = 'grouped-background';

  constructor() {
    super();
    this.backgroundColor = UIColor.secondarySystemGroupedBackground;
    this.layer.cornerRadius = 10;
    this.layer.cornerCurve = 'continuous';
  }
}
define('projects-grouped-background-view', GroupedBackgroundView);
