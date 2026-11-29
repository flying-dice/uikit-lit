import { UIColor, UIContentUnavailableConfiguration, UIViewController, define, type UIContentUnavailableConfigurationState } from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { Store } from '../../Store/Store.js';

/**
 * A project's work by status in three columns (§4.9).
 * Placeholder until M3: navigation works, the screen itself comes later.
 */
export class BoardViewController extends UIViewController {
  private readonly store = Store.shared;

  constructor(readonly projectID: UUID) {
    super();
  }

  override viewDidLoad() {
    super.viewDidLoad();
    this.title = 'Board';
    this.navigationItem.largeTitleDisplayMode = 'never';
    this.view.backgroundColor = UIColor.systemGroupedBackground;
  }

  override updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState) {
    const configuration = UIContentUnavailableConfiguration.empty();
    configuration.image = 'rectangle.split.3x1';
    configuration.text = 'Board';
    configuration.secondaryText = 'Arrives in milestone M3.';
    this.contentUnavailableConfiguration = configuration;
  }
}
define('projects-board-view-controller', BoardViewController);
