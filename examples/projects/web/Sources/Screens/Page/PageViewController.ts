import { UIColor, UIContentUnavailableConfiguration, UIViewController, define, type UIContentUnavailableConfigurationState } from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { Store } from '../../Store/Store.js';

/**
 * Read a page, and edit it in place (§4.14).
 * Placeholder until M4: navigation works, the screen itself comes later.
 */
export class PageViewController extends UIViewController {
  private readonly store = Store.shared;

  constructor(readonly pageID: UUID) {
    super();
  }

  override viewDidLoad() {
    super.viewDidLoad();
    this.title = this.store.page(this.pageID)?.title ?? '';
    this.navigationItem.largeTitleDisplayMode = 'never';
    this.view.backgroundColor = UIColor.systemBackground;
  }

  /** `lastViewedAt` is set when the page appears in read mode (§4.14.2); it drives Recent. */
  /**
   * The screen takes first responder when it appears, so its key commands and the root's
   * ⌘Z / shake to undo (§4.1.7) have a responder chain to travel.
   */
  override get canBecomeFirstResponder(): boolean { return true; }

  override viewDidAppear(animated: boolean) {
    super.viewDidAppear(animated);
    this.becomeFirstResponder();
    this.store.markPageViewed(this.pageID);
  }

  override updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState) {
    const configuration = UIContentUnavailableConfiguration.empty();
    configuration.image = 'doc.text';
    configuration.text = this.store.page(this.pageID)?.title ?? null;
    configuration.secondaryText = 'Arrives in milestone M4.';
    this.contentUnavailableConfiguration = configuration;
  }
}
define('projects-page-view-controller', PageViewController);
