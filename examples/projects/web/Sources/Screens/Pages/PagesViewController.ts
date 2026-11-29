import { UIColor, UIContentUnavailableConfiguration, UIViewController, define, type UIContentUnavailableConfigurationState } from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { Store } from '../../Store/Store.js';

/**
 * A project's page hierarchy (§4.13).
 * Placeholder until M4: navigation works, the screen itself comes later.
 */
export class PagesViewController extends UIViewController {
  private readonly store = Store.shared;

  constructor(readonly projectID: UUID) {
    super();
  }

  override viewDidLoad() {
    super.viewDidLoad();
    this.title = 'Pages';
    this.navigationItem.largeTitleDisplayMode = 'automatic';
    this.view.backgroundColor = UIColor.systemGroupedBackground;
  }

  override updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState) {
    const configuration = UIContentUnavailableConfiguration.empty();
    configuration.image = 'doc.on.doc';
    configuration.text = 'Pages';
    configuration.secondaryText = 'Arrives in milestone M4.';
    this.contentUnavailableConfiguration = configuration;
  }
}
define('projects-pages-view-controller', PagesViewController);
