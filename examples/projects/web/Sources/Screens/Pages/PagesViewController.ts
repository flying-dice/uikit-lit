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

  /**
   * The screen takes first responder when it appears, so its key commands and the root's
   * ⌘Z / shake to undo (§4.1.7) have a responder chain to travel.
   */
  override get canBecomeFirstResponder(): boolean { return true; }

  override viewDidAppear(animated: boolean) {
    super.viewDidAppear(animated);
    this.becomeFirstResponder();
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
