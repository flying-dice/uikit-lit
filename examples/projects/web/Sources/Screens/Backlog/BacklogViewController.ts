import { UIColor, UIContentUnavailableConfiguration, UIViewController, define, type UIContentUnavailableConfigurationState } from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { Store } from '../../Store/Store.js';

/**
 * The ranked list of open issues (§4.8).
 * Placeholder until M2: navigation works, the screen itself comes later.
 */
export class BacklogViewController extends UIViewController {
  private readonly store = Store.shared;

  constructor(readonly projectID: UUID) {
    super();
  }

  override viewDidLoad() {
    super.viewDidLoad();
    this.title = 'Backlog';
    this.navigationItem.largeTitleDisplayMode = 'automatic';
    this.view.backgroundColor = UIColor.systemBackground;
  }

  override updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState) {
    const configuration = UIContentUnavailableConfiguration.empty();
    configuration.image = 'list.number';
    configuration.text = 'Backlog';
    configuration.secondaryText = 'Arrives in milestone M2.';
    this.contentUnavailableConfiguration = configuration;
  }
}
define('projects-backlog-view-controller', BacklogViewController);
