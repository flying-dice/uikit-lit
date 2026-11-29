import { UIBackgroundConfiguration, UICollectionViewCell, UIColor, define, type UICellConfigurationState } from 'uikit-lit';

/**
 * A board card (§4.9): `IssueCardContentConfiguration` on a list-cell background in
 * `secondarySystemGroupedBackground` with a 10 pt corner radius, so it lifts off the board in
 * both appearances without shadows. System highlight and selection come with the background.
 */
export class IssueCardCell extends UICollectionViewCell {
  constructor() {
    super();
    const background = UIBackgroundConfiguration.listCell();
    background.backgroundColor = UIColor.secondarySystemGroupedBackground;
    background.cornerRadius = 10;
    this.backgroundConfiguration = background;
    this.isAccessibilityElement = true;
  }

  override updateConfiguration(state: UICellConfigurationState) {
    super.updateConfiguration(state);
    const background = UIBackgroundConfiguration.listCell().updated(state);
    background.backgroundColor = state.isHighlighted || state.isSelected ? UIColor.systemGray4 : UIColor.secondarySystemGroupedBackground;
    background.cornerRadius = 10;
    this.backgroundConfiguration = background;
  }
}
define('projects-issue-card-cell', IssueCardCell);
